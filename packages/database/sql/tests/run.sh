#!/usr/bin/env bash
# =====================================================================
# Запуск усіх тестів бази даних (PostgreSQL 16).
#
#   bash packages/database/sql/tests/run.sh
#
# Змінна PSQL задає команду psql БЕЗ вказання бази. За замовчуванням —
# контейнер із docker-compose.yml:   docker exec -i tgtg_postgres psql -U postgres
# Приклад для будь-якого іншого сервера:
#   PSQL="psql -h localhost -p 5432 -U postgres" bash packages/database/sql/tests/run.sh
#
# SQL завжди подається через stdin (< файл), бо через docker exec
# шляхи до файлів усередині контейнера інші, ніж на комп'ютері.
# Основну базу tgtg_db скрипт не чіпає: усе відбувається в tgtg_test
# (і тимчасових tgtg_test_race_*).
# =====================================================================
set -u

# Скрипт знаходить свої файли відносно власного розташування
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATIONS="$DIR/../../prisma/migrations"
ROLES_SQL="$DIR/../roles.sql"

export PSQL="${PSQL:-docker exec -i tgtg_postgres psql -U postgres}"
export TEST_DB="tgtg_test"

# Міграції у порядку застосування (назви папок починаються з дати)
MIGRATION_FILES=("$MIGRATIONS"/*/migration.sql)
export INIT_SQL="${MIGRATION_FILES[0]}"
export CHECK_SQL="${MIGRATION_FILES[1]:-}"

if [ ! -f "$INIT_SQL" ] || [ ! -f "$CHECK_SQL" ]; then
  echo "Не знайдено міграції в $MIGRATIONS" >&2
  exit 2
fi

# psql без бази (для CREATE/DROP DATABASE)
admin() { $PSQL -X -q -v ON_ERROR_STOP=1 -d postgres "$@"; }
# psql у тестовій базі; помилки не зупиняють файл, щоб побачити всі результати
tdb() { $PSQL -X -q -v VERBOSITY=terse -d "$TEST_DB" "$@"; }

TOTAL_PASS=0
TOTAL_FAIL=0
TOTAL_ERR=0

# Підрахунок PASS/FAIL у виводі тесту. Рядки ERROR, що не є «FAIL:», — непередбачені помилки.
count_output() {
  local out="$1" p f e
  p=$(grep -c 'PASS:' "$out"); f=$(grep -c 'FAIL:' "$out")
  e=$(grep -c 'ERROR:' "$out")
  e=$((e - f))
  TOTAL_PASS=$((TOTAL_PASS + p)); TOTAL_FAIL=$((TOTAL_FAIL + f)); TOTAL_ERR=$((TOTAL_ERR + e))
  echo "--- підсумок файлу: PASS=$p FAIL=$f непередбачених помилок=$e"
}

# Прибирає службовий префікс psql:<stdin>:N: з рядків виводу
clean() { sed -E 's/^psql:[^ ]*:[0-9]+: //'; }

run_sql_file() {
  local file="$1" out
  out="$(mktemp)"
  tdb < "$DIR/$file" > "$out" 2>&1
  clean < "$out"
  count_output "$out"
  rm -f "$out"
}

echo "################ Підготовка: база $TEST_DB ################"
echo "PSQL = $PSQL"
admin -c "DROP DATABASE IF EXISTS $TEST_DB WITH (FORCE)" -c "CREATE DATABASE $TEST_DB" || { echo "Не вдалося створити $TEST_DB" >&2; exit 2; }
for f in "${MIGRATION_FILES[@]}"; do
  echo "Міграція: $(basename "$(dirname "$f")")"
  $PSQL -X -q -v ON_ERROR_STOP=1 -d "$TEST_DB" < "$f" || { echo "Міграція провалилась: $f" >&2; exit 2; }
done
$PSQL -X -Atq -d "$TEST_DB" -c "SELECT 'Версія сервера: ' || version()"

echo
echo "################ 01_constraints.sql: обмеження ################"
run_sql_file 01_constraints.sql

echo
echo "################ 02_race.sh: гонка при бронюванні ################"
out="$(mktemp)"
bash "$DIR/02_race.sh" > "$out" 2>&1
race_rc=$?
cat "$out"
p=$(grep -c 'PASS:' "$out"); f=$(grep -c 'FAIL:' "$out")
TOTAL_PASS=$((TOTAL_PASS + p)); TOTAL_FAIL=$((TOTAL_FAIL + f))
[ "$race_rc" -ne 0 ] && [ "$f" -eq 0 ] && TOTAL_ERR=$((TOTAL_ERR + 1))
rm -f "$out"
echo "--- підсумок файлу: PASS=$p FAIL=$f (код виходу $race_rc)"

echo
echo "################ 03_examples.sql: приклади запитів ################"
# Приклади — це вивід таблиць, а не перевірки; помилки виконання вважаємо збоєм
out="$(mktemp)"
tdb -v ON_ERROR_STOP=1 < "$DIR/03_examples.sql" > "$out" 2>&1
ex_rc=$?
clean < "$out"
rm -f "$out"
if [ "$ex_rc" -eq 0 ]; then
  echo "--- 03_examples.sql: усі запити виконано без помилок"
else
  echo "--- 03_examples.sql: ПОМИЛКА виконання (код $ex_rc)"
  TOTAL_ERR=$((TOTAL_ERR + 1))
fi

echo
echo "################ 04_roles.sql: ролі й права ################"
# Імітуємо службову таблицю Prisma, щоб перевірити REVOKE у roles.sql
$PSQL -X -q -d "$TEST_DB" -c 'CREATE TABLE IF NOT EXISTS public."_prisma_migrations" (id text)'
# roles.sql жорстко прив'язаний до імені tgtg_app і не параметризується іменем ролі.
# Щоб не чіпати реальну роль і сам файл, підставляємо тестове ім'я «на льоту» через sed.
sed 's/tgtg_app/tgtg_app_test/g' "$ROLES_SQL" \
  | $PSQL -X -q -d "$TEST_DB" -v ON_ERROR_STOP=1 -v app_password='test_only_password_123' 2>&1 | clean
run_sql_file 04_roles.sql

echo
echo "################ ПІДСУМОК ################"
echo "PASS: $TOTAL_PASS   FAIL: $TOTAL_FAIL   непередбачених помилок: $TOTAL_ERR"
if [ "$TOTAL_FAIL" -eq 0 ] && [ "$TOTAL_ERR" -eq 0 ] && [ "$TOTAL_PASS" -gt 0 ]; then
  echo "РЕЗУЛЬТАТ: УСПІХ"
  exit 0
fi
echo "РЕЗУЛЬТАТ: ПРОВАЛ"
exit 1
