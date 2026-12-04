-- =====================================================================
-- Тест 1. Обмеження цілісності: база відхиляє некоректні дані
-- ---------------------------------------------------------------------
-- Для кожного правила (CHECK, UNIQUE, FOREIGN KEY, enum) виконуємо
-- «погану» команду й перевіряємо, що її відхилив саме потрібний код
-- помилки SQLSTATE та саме потрібне обмеження.
--   PASS: ...  — база відхилила некоректні дані, як і має бути
--   FAIL: ...  — помилки не було або спрацювало не те обмеження
-- Основна база не чіпається: усе відбувається в тестовій базі tgtg_test.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Допоміжні функції (існують лише в тестовій базі)
-- ---------------------------------------------------------------------

-- Виконує команду stmt і чекає на помилку з кодом exp_state
-- (і, якщо задано, з назвою обмеження exp_constraint).
CREATE OR REPLACE FUNCTION t_expect_error(
  label text, stmt text, exp_state text, exp_constraint text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql AS $fn$
DECLARE
  got_state text;
  got_constraint text;
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS got_constraint = CONSTRAINT_NAME;
    got_state := SQLSTATE;
    IF got_state = exp_state AND (exp_constraint IS NULL OR got_constraint = exp_constraint) THEN
      RAISE NOTICE 'PASS: % [%, %]', label, got_state, COALESCE(got_constraint, '-');
    ELSE
      RAISE EXCEPTION 'FAIL: % — очікували % / %, отримали % / % (%)',
        label, exp_state, COALESCE(exp_constraint, '-'), got_state, COALESCE(got_constraint, '-'), SQLERRM;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL: % — помилки не було, некоректні дані прийнято', label;
END
$fn$;

-- Позитивна перевірка: умова має бути істинною.
CREATE OR REPLACE FUNCTION t_expect_true(label text, cond boolean)
RETURNS void LANGUAGE plpgsql AS $fn$
BEGIN
  IF cond IS TRUE THEN
    RAISE NOTICE 'PASS: %', label;
  ELSE
    RAISE EXCEPTION 'FAIL: %', label;
  END IF;
END
$fn$;

-- Результати допоміжних SELECT (порожній рядок «void») не показуємо;
-- повідомлення PASS/FAIL ідуть окремим потоком і лишаються видимими.
\o /dev/null

-- ---------------------------------------------------------------------
-- Фікстури: коректні дані
-- ---------------------------------------------------------------------
TRUNCATE "User", "Store", "SurpriseBag", "Order", "Payment", "Favorite" CASCADE;

INSERT INTO "User" (id, email, name, "updatedAt") VALUES
  ('t_owner', 'owner@test.local', 'Власник', now()),
  ('t_cust',  'cust@test.local',  'Клієнт',  now());

INSERT INTO "Store" (id, name, address, latitude, longitude, category, "ownerId", "updatedAt")
VALUES ('t_store', 'Тестова пекарня', 'вул. Тестова, 1', 50.45, 30.52, 'BAKERY', 't_owner', now());

INSERT INTO "SurpriseBag" (id, "storeId", title, "originalPrice", "discountedPrice", "quantityAvailable",
                           "pickupStartTime", "pickupEndTime", "updatedAt")
VALUES ('t_bag', 't_store', 'Пакет', 100.00, 40.00, 5,
        now() + interval '1 hour', now() + interval '3 hours', now());

INSERT INTO "Order" (id, "userId", "bagId", quantity, "totalPrice", status, "pickupCode", "updatedAt") VALUES
  ('t_ord_paid', 't_cust', 't_bag', 1, 40.00, 'PAID',     'TGTG-AAAAAA', now()),
  ('t_ord_new',  't_cust', 't_bag', 1, 40.00, 'RESERVED', 'TGTG-BBBBBB', now());

INSERT INTO "Payment" (id, "orderId", amount, method) VALUES ('t_pay', 't_ord_paid', 40.00, 'CARD');
INSERT INTO "Favorite" (id, "userId", "storeId") VALUES ('t_fav', 't_cust', 't_store');

\echo
\echo '=== Позитивні перевірки: коректні дані приймаються ==='
SELECT t_expect_true('коректні фікстури вставлені (2 користувачі, 1 заклад, 1 пакет, 2 замовлення, 1 оплата, 1 улюблене)',
  (SELECT count(*) FROM "User") = 2 AND (SELECT count(*) FROM "Store") = 1 AND (SELECT count(*) FROM "SurpriseBag") = 1
  AND (SELECT count(*) FROM "Order") = 2 AND (SELECT count(*) FROM "Payment") = 1 AND (SELECT count(*) FROM "Favorite") = 1);

-- Окремий заклад з пакетом без замовлень: видалення закладу прибирає і пакет (ON DELETE CASCADE)
INSERT INTO "Store" (id, name, address, latitude, longitude, category, "ownerId", "updatedAt")
VALUES ('t_store2', 'Заклад для видалення', 'вул. Тимчасова, 2', 50.40, 30.50, 'CAFE', 't_owner', now());
INSERT INTO "SurpriseBag" (id, "storeId", title, "originalPrice", "discountedPrice", "quantityAvailable",
                           "pickupStartTime", "pickupEndTime", "updatedAt")
VALUES ('t_bag2', 't_store2', 'Пакет без замовлень', 80.00, 30.00, 2,
        now() + interval '1 hour', now() + interval '2 hours', now());
DELETE FROM "Store" WHERE id = 't_store2';
SELECT t_expect_true('видалення закладу каскадно видалило його пакети (без замовлень)',
  (SELECT count(*) FROM "SurpriseBag" WHERE id = 't_bag2') = 0);

\echo
\echo '=== CHECK-обмеження (код 23514) ==='
SELECT t_expect_error('від''ємний залишок пакетів',
  $q$ UPDATE "SurpriseBag" SET "quantityAvailable" = -1 WHERE id = 't_bag' $q$,
  '23514', 'SurpriseBag_quantityAvailable_check');

SELECT t_expect_error('ціна зі знижкою більша за звичайну',
  $q$ INSERT INTO "SurpriseBag" (id, "storeId", title, "originalPrice", "discountedPrice", "quantityAvailable", "pickupStartTime", "pickupEndTime", "updatedAt")
     VALUES ('x1', 't_store', 'X', 50.00, 60.00, 1, now(), now() + interval '1 hour', now()) $q$,
  '23514', 'SurpriseBag_price_check');

SELECT t_expect_error('ціна зі знижкою дорівнює звичайній',
  $q$ INSERT INTO "SurpriseBag" (id, "storeId", title, "originalPrice", "discountedPrice", "quantityAvailable", "pickupStartTime", "pickupEndTime", "updatedAt")
     VALUES ('x2', 't_store', 'X', 50.00, 50.00, 1, now(), now() + interval '1 hour', now()) $q$,
  '23514', 'SurpriseBag_price_check');

SELECT t_expect_error('кінець вікна видачі раніше за початок',
  $q$ INSERT INTO "SurpriseBag" (id, "storeId", title, "originalPrice", "discountedPrice", "quantityAvailable", "pickupStartTime", "pickupEndTime", "updatedAt")
     VALUES ('x3', 't_store', 'X', 100.00, 40.00, 1, now() + interval '2 hours', now() + interval '1 hour', now()) $q$,
  '23514', 'SurpriseBag_pickupWindow_check');

SELECT t_expect_error('quantity = 0 у замовленні',
  $q$ INSERT INTO "Order" (id, "userId", "bagId", quantity, "totalPrice", "pickupCode", "updatedAt")
     VALUES ('x4', 't_cust', 't_bag', 0, 0, 'TGTG-CCCCCC', now()) $q$,
  '23514', 'Order_quantity_check');

SELECT t_expect_error('від''ємна сума замовлення',
  $q$ INSERT INTO "Order" (id, "userId", "bagId", quantity, "totalPrice", "pickupCode", "updatedAt")
     VALUES ('x5', 't_cust', 't_bag', 1, -5.00, 'TGTG-DDDDDD', now()) $q$,
  '23514', 'Order_totalPrice_check');

SELECT t_expect_error('оплата на суму 0',
  $q$ INSERT INTO "Payment" (id, "orderId", amount, method) VALUES ('x6', 't_ord_new', 0, 'CARD') $q$,
  '23514', 'Payment_amount_check');

SELECT t_expect_error('рейтинг закладу 6 (шкала 0–5)',
  $q$ UPDATE "Store" SET rating = 6 WHERE id = 't_store' $q$,
  '23514', 'Store_rating_check');

SELECT t_expect_error('широта закладу 91 (поза межами)',
  $q$ UPDATE "Store" SET latitude = 91 WHERE id = 't_store' $q$,
  '23514', 'Store_coordinates_check');

SELECT t_expect_error('довгота користувача 181 (поза межами)',
  $q$ UPDATE "User" SET longitude = 181 WHERE id = 't_cust' $q$,
  '23514', 'User_coordinates_check');

\echo
\echo '=== UNIQUE (код 23505) ==='
SELECT t_expect_error('друга оплата того самого замовлення',
  $q$ INSERT INTO "Payment" (id, "orderId", amount, method) VALUES ('x7', 't_ord_paid', 40.00, 'CARD') $q$,
  '23505', 'Payment_orderId_key');

SELECT t_expect_error('дубль улюбленого закладу (користувач + заклад)',
  $q$ INSERT INTO "Favorite" (id, "userId", "storeId") VALUES ('x8', 't_cust', 't_store') $q$,
  '23505', 'Favorite_userId_storeId_key');

SELECT t_expect_error('дубль email користувача',
  $q$ INSERT INTO "User" (id, email, name, "updatedAt") VALUES ('x9', 'cust@test.local', 'Двійник', now()) $q$,
  '23505', 'User_email_key');

SELECT t_expect_error('дубль коду видачі',
  $q$ INSERT INTO "Order" (id, "userId", "bagId", quantity, "totalPrice", "pickupCode", "updatedAt")
     VALUES ('x10', 't_cust', 't_bag', 1, 40.00, 'TGTG-AAAAAA', now()) $q$,
  '23505', 'Order_pickupCode_key');

\echo
\echo '=== FOREIGN KEY ==='
-- Вставка з неіснуючим посиланням: 23503 foreign_key_violation
SELECT t_expect_error('замовлення на неіснуючий пакет',
  $q$ INSERT INTO "Order" (id, "userId", "bagId", quantity, "totalPrice", "pickupCode", "updatedAt")
     VALUES ('x11', 't_cust', 'no_such_bag', 1, 40.00, 'TGTG-EEEEEE', now()) $q$,
  '23503', 'Order_bagId_fkey');

-- ON DELETE RESTRICT: фактично PostgreSQL повертає той самий код 23503 foreign_key_violation
SELECT t_expect_error('видалення пакета, на який є замовлення (RESTRICT)',
  $q$ DELETE FROM "SurpriseBag" WHERE id = 't_bag' $q$,
  '23503', 'Order_bagId_fkey');

SELECT t_expect_error('видалення замовлення, яке має оплату (RESTRICT)',
  $q$ DELETE FROM "Order" WHERE id = 't_ord_paid' $q$,
  '23503', 'Payment_orderId_fkey');

SELECT t_expect_error('видалення закладу, пакети якого мають замовлення (каскад упирається в RESTRICT)',
  $q$ DELETE FROM "Store" WHERE id = 't_store' $q$,
  '23503', 'Order_bagId_fkey');

\echo
\echo '=== Enum (код 22P02) ==='
SELECT t_expect_error('неіснуючий статус замовлення',
  $q$ INSERT INTO "Order" (id, "userId", "bagId", quantity, "totalPrice", status, "pickupCode", "updatedAt")
     VALUES ('x12', 't_cust', 't_bag', 1, 40.00, 'LOST', 'TGTG-FFFFFF', now()) $q$,
  '22P02');

SELECT t_expect_error('неіснуючий спосіб оплати',
  $q$ INSERT INTO "Payment" (id, "orderId", amount, method) VALUES ('x13', 't_ord_new', 40.00, 'BITCOIN') $q$,
  '22P02');

\echo
\echo '=== Після відхилених команд дані не змінились ==='
SELECT t_expect_true('залишок пакета лишився 5, замовлень 2, оплат 1',
  (SELECT "quantityAvailable" FROM "SurpriseBag" WHERE id = 't_bag') = 5
  AND (SELECT count(*) FROM "Order") = 2 AND (SELECT count(*) FROM "Payment") = 1);
