-- =====================================================================
-- Роль застосунку з мінімальними правами (принцип найменших привілеїв)
-- ---------------------------------------------------------------------
-- Навіщо: API не повинен підключатися до бази як суперкористувач postgres.
-- Роль tgtg_app може лише читати й змінювати рядки в таблицях (DML),
-- але не може створювати, змінювати чи видаляти таблиці (DDL).
-- Якщо API зламають (наприклад, через SQL-ін'єкцію), зловмисник не
-- зможе видалити таблиці чи змінити схему.
--
-- Схему (міграції) і далі застосовує власник — користувач з DATABASE_URL.
--
-- Запуск ПІСЛЯ міграцій (пароль передається змінною, у файлі його немає):
--   psql "$DATABASE_URL" -v app_password='довгий-пароль' -f packages/database/sql/roles.sql
-- або через Docker:
--   docker exec -i tgtg_postgres psql -U postgres -d tgtg_db \
--     -v app_password='довгий-пароль' < packages/database/sql/roles.sql
-- =====================================================================

\set ON_ERROR_STOP on

\if :{?app_password}
\else
  \echo 'Помилка: передайте пароль ролі: -v app_password=...'
  \quit
\endif

-- 1. Створюємо роль, якщо її ще немає (скрипт можна запускати повторно)
SELECT 'CREATE ROLE tgtg_app LOGIN'
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tgtg_app') \gexec

-- Пароль задаємо (або оновлюємо) окремо; роль не суперкористувач і не може створювати бази чи ролі
ALTER ROLE tgtg_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';

-- 2. Ніхто, крім власника, не може створювати об'єкти в схемі public
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- 3. Дозволяємо підключатися до поточної бази й бачити схему public
SELECT format('GRANT CONNECT ON DATABASE %I TO tgtg_app', current_database()) \gexec
GRANT USAGE ON SCHEMA public TO tgtg_app;

-- 4. Лише операції з рядками (DML) на всі наявні таблиці
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO tgtg_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO tgtg_app;

-- 5. Ті самі права автоматично для таблиць, які власник створить у майбутніх міграціях
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO tgtg_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO tgtg_app;

-- 6. Службова таблиця Prisma з історією міграцій застосунку не потрібна
SELECT 'REVOKE ALL ON TABLE public."_prisma_migrations" FROM tgtg_app'
WHERE to_regclass('public."_prisma_migrations"') IS NOT NULL \gexec

\echo 'Роль tgtg_app налаштовано.'
