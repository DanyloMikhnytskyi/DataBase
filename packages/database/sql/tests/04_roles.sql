-- =====================================================================
-- Тест 4. Ролі й права (принцип найменших привілеїв)
-- ---------------------------------------------------------------------
-- run.sh перед цим файлом виконує roles.sql із підстановкою імені ролі
-- tgtg_app -> tgtg_app_test (щоб не чіпати справжню роль застосунку).
-- Тут ми «входимо» під цією роллю командою SET ROLE і перевіряємо:
--   * DML (SELECT / INSERT / UPDATE / DELETE) працює;
--   * DDL (CREATE / DROP / ALTER / TRUNCATE) відхиляється (код 42501).
-- Наприкінці роль прибирається (роль живе на рівні кластера PostgreSQL).
-- Потребує допоміжних функцій з 01_constraints.sql.
-- =====================================================================

\o /dev/null

SELECT t_expect_true('роль tgtg_app_test створена, не суперкористувач, не може створювати бази й ролі',
  EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tgtg_app_test'
          AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND rolcanlogin));

SET ROLE tgtg_app_test;
\o
\echo 'Працюємо під роллю:'
SELECT current_user AS "поточна роль";
\o /dev/null

\echo
\echo '=== Дозволено: операції з рядками ==='
SELECT t_expect_true('SELECT з таблиці працює',
  (SELECT count(*) FROM "User") >= 0);

INSERT INTO "User" (id, email, name, "updatedAt") VALUES ('r_user', 'role@test.local', 'Ролевий', now());
SELECT t_expect_true('INSERT працює', (SELECT count(*) FROM "User" WHERE id = 'r_user') = 1);

UPDATE "User" SET name = 'Змінений' WHERE id = 'r_user';
SELECT t_expect_true('UPDATE працює', (SELECT name FROM "User" WHERE id = 'r_user') = 'Змінений');

DELETE FROM "User" WHERE id = 'r_user';
SELECT t_expect_true('DELETE працює', (SELECT count(*) FROM "User" WHERE id = 'r_user') = 0);

\echo
\echo '=== Заборонено: зміна структури (42501 insufficient_privilege) ==='
SELECT t_expect_error('CREATE TABLE відхилено',
  $q$ CREATE TABLE hacker_table (id int) $q$, '42501');
SELECT t_expect_error('DROP TABLE відхилено',
  $q$ DROP TABLE "Payment" $q$, '42501');
SELECT t_expect_error('ALTER TABLE відхилено',
  $q$ ALTER TABLE "User" ADD COLUMN evil text $q$, '42501');
SELECT t_expect_error('TRUNCATE відхилено',
  $q$ TRUNCATE "Order" CASCADE $q$, '42501');
SELECT t_expect_error('читання службової таблиці _prisma_migrations відхилено',
  $q$ SELECT * FROM public."_prisma_migrations" $q$, '42501');

RESET ROLE;
SELECT t_expect_true('таблиця Payment на місці після спроби DROP',
  to_regclass('public."Payment"') IS NOT NULL);

\echo
\echo '=== Прибирання тестової ролі ==='
DROP OWNED BY tgtg_app_test;
DROP ROLE tgtg_app_test;
SELECT t_expect_true('тестову роль прибрано з кластера',
  NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tgtg_app_test'));
