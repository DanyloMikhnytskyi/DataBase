#!/usr/bin/env bash
# =====================================================================
# Тест 2. Гонка при бронюванні: 10 одночасних сесій, на пакеті 4 штуки.
#
# Сценарії (кожен на свіжій базі зі свіжими даними):
#   A. «Старий» підхід: прочитати залишок -> (пауза 0,5 с) -> UPDATE qty = qty - 1.
#      База лише з init-міграцією (без CHECK). Очікуємо ПЕРЕПРОДАЖ.
#   B. Той самий старий підхід, але з CHECK (quantityAvailable >= 0).
#      Залишок не піде в мінус, але частина сесій отримає помилку.
#   C. Новий підхід (як у apps/web-api/lib/orders.ts): один атомарний
#      UPDATE ... WHERE id = ... AND qty >= 1. Рівно 4 успіхи, без помилок.
#
# Щоб усі 10 сесій стартували справді одночасно, вони спершу зупиняються
# на спільному advisory-локу, а коли всі 10 зібрались — лок знімається.
#
# Змінні PSQL, INIT_SQL, CHECK_SQL передає run.sh; за потреби є значення за замовчуванням.
# =====================================================================
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PSQL="${PSQL:-docker exec -i tgtg_postgres psql -U postgres}"
if [ -z "${INIT_SQL:-}" ] || [ -z "${CHECK_SQL:-}" ]; then
  MIGS=("$DIR"/../../prisma/migrations/*/migration.sql)
  INIT_SQL="${MIGS[0]}"; CHECK_SQL="${MIGS[1]}"
fi

SESSIONS=10
STOCK=4
BAG_ID="race_bag"
LOCK_KEY=4242
FAILURES=0
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

admin() { $PSQL -X -q -v ON_ERROR_STOP=1 -d postgres "$@"; }
query() { local db="$1"; shift; $PSQL -X -At -d "$db" "$@"; }

# Сесія «старого» підходу: SELECT залишку -> пауза -> UPDATE qty = qty - 1.
# Перевірка «залишок > 0» робиться в застосунку (тут — \if), а не в самому UPDATE.
cat > "$WORK/old.sql" <<SQL
SELECT pg_advisory_lock_shared($LOCK_KEY) \\gset
SELECT ("quantityAvailable" > 0) AS ok FROM "SurpriseBag" WHERE id = '$BAG_ID' \\gset
\\if :ok
  SELECT pg_sleep(0.5);
  WITH u AS (
    UPDATE "SurpriseBag" SET "quantityAvailable" = "quantityAvailable" - 1 WHERE id = '$BAG_ID' RETURNING 1
  ) SELECT 'ROWS=' || count(*) FROM u;
\\else
  SELECT 'ROWS=0';
\\endif
SQL

# Сесія нового підходу: одна умовна команда, без окремого читання.
cat > "$WORK/new.sql" <<SQL
SELECT pg_advisory_lock_shared($LOCK_KEY) \\gset
WITH u AS (
  UPDATE "SurpriseBag" SET "quantityAvailable" = "quantityAvailable" - 1
  WHERE id = '$BAG_ID' AND "quantityAvailable" >= 1 RETURNING 1
) SELECT 'ROWS=' || count(*) FROM u;
SQL

# run_scenario <літера> <назва> <файл-сесії> <застосувати CHECK: yes|no>
# Результат у змінних: R_OK, R_ZERO, R_ERR, R_FINAL
run_scenario() {
  local id="$1" title="$2" script="$3" with_check="$4"
  local db="tgtg_test_race_$(echo "$id" | tr 'A-Z' 'a-z')"
  local dir="$WORK/$id"; mkdir -p "$dir"

  echo
  echo "=== Сценарій $id: $title ==="
  admin -c "DROP DATABASE IF EXISTS $db WITH (FORCE)" -c "CREATE DATABASE $db" || exit 2
  $PSQL -X -q -v ON_ERROR_STOP=1 -d "$db" < "$INIT_SQL" || exit 2
  if [ "$with_check" = yes ]; then
    $PSQL -X -q -v ON_ERROR_STOP=1 -d "$db" < "$CHECK_SQL" || exit 2
    echo "Міграції: init + check_constraints (CHECK є)"
  else
    echo "Міграції: лише init (CHECK немає)"
  fi

  # Свіжі дані: 1 власник, 1 заклад, 1 пакет із залишком STOCK
  $PSQL -X -q -v ON_ERROR_STOP=1 -d "$db" <<SQL || exit 2
INSERT INTO "User" (id, email, name, "updatedAt") VALUES ('race_owner', 'race@test.local', 'Власник', now());
INSERT INTO "Store" (id, name, address, latitude, longitude, category, "ownerId", "updatedAt")
  VALUES ('race_store', 'Заклад', 'вул. Гонок, 1', 50.45, 30.52, 'BAKERY', 'race_owner', now());
INSERT INTO "SurpriseBag" (id, "storeId", title, "originalPrice", "discountedPrice", "quantityAvailable",
                           "pickupStartTime", "pickupEndTime", "updatedAt")
  VALUES ('$BAG_ID', 'race_store', 'Пакет', 100, 40, $STOCK, now(), now() + interval '2 hours', now());
SQL

  # Тримач лока: поки він живий, усі сесії стоять на pg_advisory_lock_shared
  $PSQL -X -At -d "$db" -c "SELECT pg_advisory_lock($LOCK_KEY); SELECT pg_sleep(120);" > /dev/null 2>&1 &
  local holder=$!
  local i
  for i in $(seq 1 100); do
    [ "$(query "$db" -c "SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND objid=$LOCK_KEY AND granted")" = 1 ] && break
    sleep 0.2
  done

  # Запускаємо SESSIONS окремих сесій (кожна — окремий виклик psql)
  local pids=()
  for i in $(seq 1 $SESSIONS); do
    $PSQL -X -At -v ON_ERROR_STOP=1 -d "$db" < "$WORK/$script" > "$dir/out_$i" 2> "$dir/err_$i" &
    pids+=($!)
  done

  # Чекаємо, поки всі SESSIONS сесій стануть у чергу на локу
  local waiting=0
  for i in $(seq 1 150); do
    waiting=$(query "$db" -c "SELECT count(*) FROM pg_stat_activity WHERE datname='$db' AND wait_event_type='Lock' AND wait_event='advisory'")
    [ "$waiting" = "$SESSIONS" ] && break
    sleep 0.2
  done
  if [ "$waiting" != "$SESSIONS" ]; then
    echo "УВАГА: у черзі на старті лише $waiting з $SESSIONS сесій"
  fi

  # Старт: зупиняємо тримача лока — всі сесії рушають одночасно
  query "$db" -c "SELECT pg_terminate_backend(pid) FROM pg_locks WHERE locktype='advisory' AND objid=$LOCK_KEY AND granted AND mode='ExclusiveLock'" > /dev/null
  wait "${pids[@]}"
  wait "$holder" 2>/dev/null

  R_OK=0; R_ZERO=0; R_ERR=0
  for i in $(seq 1 $SESSIONS); do
    if grep -q 'ROWS=1' "$dir/out_$i"; then R_OK=$((R_OK + 1))
    elif grep -q 'ROWS=0' "$dir/out_$i"; then R_ZERO=$((R_ZERO + 1))
    else R_ERR=$((R_ERR + 1)); fi
  done
  R_FINAL=$(query "$db" -c "SELECT \"quantityAvailable\" FROM \"SurpriseBag\" WHERE id='$BAG_ID'")
  R_CHECKERR=$(cat "$dir"/err_* 2>/dev/null | grep -c 'SurpriseBag_quantityAvailable_check')
  R_OTHERERR=$(cat "$dir"/err_* 2>/dev/null | grep -c 'ERROR:')
  R_OTHERERR=$((R_OTHERERR - R_CHECKERR))

  echo "Сесій: $SESSIONS, початковий залишок: $STOCK"
  echo "  успішних списань (змінили 1 рядок): $R_OK"
  echo "  сесій, що змінили 0 рядків:         $R_ZERO"
  echo "  сесій з помилкою:                   $R_ERR (з них порушення CHECK: $R_CHECKERR, інших: $R_OTHERERR)"
  echo "  фінальний залишок:                  $R_FINAL"
  admin -c "DROP DATABASE IF EXISTS $db WITH (FORCE)"
}

verdict() { # <літера> <0|1: умова виконана> <текст успіху> <текст провалу>
  if [ "$2" = 1 ]; then echo "РЕЗУЛЬТАТ $1: PASS: $3"
  else echo "РЕЗУЛЬТАТ $1: FAIL: $4"; FAILURES=$((FAILURES + 1)); fi
}

# ---------------------------------------------------------------------
run_scenario A "старий підхід (SELECT -> UPDATE), БЕЗ CHECK" old.sql no
verdict A "$([ "$R_FINAL" -lt 0 ] && [ "$R_OK" -gt "$STOCK" ] && echo 1 || echo 0)" \
  "БАГ ВІДТВОРЕНО (так і очікувалось): продано $R_OK пакетів при залишку $STOCK, залишок $R_FINAL (перепродаж). Це очікувана демонстрація проблеми, а не успіх коду" \
  "перепродаж НЕ відтворився (продано $R_OK, залишок $R_FINAL) — демонстрація не вдалась"

run_scenario B "старий підхід (SELECT -> UPDATE), З CHECK" old.sql yes
verdict B "$([ "$R_FINAL" -eq 0 ] && [ "$R_OK" -eq "$STOCK" ] && [ "$R_ERR" -eq $((SESSIONS - STOCK)) ] && [ "$R_CHECKERR" -eq "$R_ERR" ] && echo 1 || echo 0)" \
  "CHECK не дав піти в мінус (залишок 0, успіхів $STOCK), але $R_ERR сесій отримали помилку check_violation — користувачі бачать збій" \
  "очікували $STOCK успіхів, $((SESSIONS - STOCK)) помилок check_violation і залишок 0; отримали успіхів $R_OK, помилок $R_ERR, залишок $R_FINAL"

run_scenario C "новий підхід: UPDATE ... WHERE qty >= 1 (як у lib/orders.ts), З CHECK" new.sql yes
verdict C "$([ "$R_OK" -eq "$STOCK" ] && [ "$R_ZERO" -eq $((SESSIONS - STOCK)) ] && [ "$R_ERR" -eq 0 ] && [ "$R_FINAL" -eq 0 ] && echo 1 || echo 0)" \
  "рівно $STOCK успіхів, $R_ZERO сесій чесно отримали 0 змінених рядків (SOLD_OUT), помилок немає, залишок 0" \
  "очікували $STOCK успіхів, $((SESSIONS - STOCK)) нульових, 0 помилок, залишок 0; отримали $R_OK / $R_ZERO / $R_ERR, залишок $R_FINAL"

echo
[ "$FAILURES" -eq 0 ] && echo "Усі сценарії гонки відповідають очікуванню" || echo "Сценаріїв, що не відповідають очікуванню: $FAILURES"
exit "$FAILURES"
