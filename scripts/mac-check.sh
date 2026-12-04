#!/bin/bash
# Повна перевірка проєкту на Mac: база в Docker -> міграції -> сід -> SQL-тести -> API-тести.
# Запуск з кореня репо:  bash scripts/mac-check.sh
# Весь вивід пишеться в logs/mac-check.log (його читає Claude).
cd "$(dirname "$0")/.." || exit 1
LOG=logs/mac-check.log
mkdir -p logs
exec > >(tee "$LOG") 2>&1
step() { echo; echo "########## $* ##########"; }
fail() { echo "ЗУПИНКА: $*"; exit 1; }

set -a; [ -f .env ] && . ./.env; set +a
SCHEMA=packages/database/prisma/schema.prisma

step "0. Середовище"
date; uname -sm; node -v; npm -v; docker --version || fail "Docker не знайдено"

step "1. PostgreSQL у Docker"
docker compose up -d || fail "docker compose up"
for i in $(seq 1 30); do
  docker exec tgtg_postgres pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1
done
docker exec tgtg_postgres pg_isready -U postgres || fail "PostgreSQL не відповідає"

step "2. Prisma Client"
npm run db:generate || fail "db:generate"

step "3. Міграції (deploy, без інтерактиву)"
npx prisma migrate deploy --schema $SCHEMA || fail "migrate deploy"

step "4. Чи збігається база зі schema.prisma (очікується: порожній diff, код 0)"
npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel $SCHEMA --script --exit-code
echo "migrate diff exit=$? (0 = збігається, 2 = є розбіжності)"

step "5. Сід"
npm run db:seed || fail "db:seed"

step "6. SQL-тести"
npm run db:test; echo "db:test exit=$?"

step "7. API-тести"
npm run dev:web > logs/dev-web.log 2>&1 &
WEB_PID=$!
for i in $(seq 1 60); do curl -s -o /dev/null http://localhost:3000 && break; sleep 2; done
curl -s -o /dev/null -w "сервер відповів: %{http_code}\n" http://localhost:3000
npm run test:api; echo "test:api exit=$?"
kill $WEB_PID 2>/dev/null; pkill -f "next dev -p 3000" 2>/dev/null
echo; echo "--- останні рядки logs/dev-web.log ---"; tail -40 logs/dev-web.log

step "ГОТОВО"
