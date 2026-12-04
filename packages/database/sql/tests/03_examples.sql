-- =====================================================================
-- Приклади запитів до бази даних (PostgreSQL 16)
-- ---------------------------------------------------------------------
-- Власні фікстури; усе відбувається в тестовій базі. Спершу таблиці
-- очищаються (TRUNCATE ... CASCADE), тож результати передбачувані.
-- Час у фікстурах рахується від now(), тому запити працюють у будь-який день.
-- =====================================================================

TRUNCATE "User", "Store", "SurpriseBag", "Order", "Payment", "Favorite" CASCADE;

-- ---------- Фікстури ----------
INSERT INTO "User" (id, email, name, role, latitude, longitude, "updatedAt") VALUES
  ('ex_owner', 'owner@ex.local', 'Власник',  'STORE_OWNER', NULL, NULL, now()),
  ('ex_anna',  'anna@ex.local',  'Анна',     'CUSTOMER', 50.4501, 30.5234, now()),
  ('ex_ivan',  'ivan@ex.local',  'Іван',     'CUSTOMER', 50.4501, 30.5234, now());

INSERT INTO "Store" (id, name, address, latitude, longitude, rating, category, "ownerId", "updatedAt") VALUES
  ('ex_bakery', 'Пекарня «Хліб і сіль»',  'вул. Хрещатик, 10',   50.4547, 30.5238, 4.8, 'BAKERY',      'ex_owner', now()),
  ('ex_cafe',   'Кафе «Лаванда»',          'вул. Саксаганського, 5', 50.4400, 30.5100, 4.5, 'CAFE',       'ex_owner', now()),
  ('ex_market', 'Супермаркет «Фреш»',      'пр. Перемоги, 100',   50.4800, 30.6000, 4.1, 'SUPERMARKET', 'ex_owner', now()),
  ('ex_lviv',   'Ресторан «Львівський»',   'пл. Ринок, 1, Львів', 49.8397, 24.0297, 4.9, 'RESTAURANT',  'ex_owner', now());

INSERT INTO "SurpriseBag" (id, "storeId", title, "originalPrice", "discountedPrice", "quantityAvailable",
                           "pickupStartTime", "pickupEndTime", "isActive", "updatedAt") VALUES
  -- пекарня: один доступний зараз, один розпроданий
  ('ex_b1', 'ex_bakery', 'Свіжа випічка',        200.00, 70.00, 3, now() - interval '1 hour', now() + interval '2 hours', true,  now()),
  ('ex_b2', 'ex_bakery', 'Вечірні булочки',      150.00, 50.00, 0, now() - interval '1 hour', now() + interval '2 hours', true,  now()),
  -- кафе: пакет, що відкриється пізніше, і пакет, що вже минув
  ('ex_b3', 'ex_cafe',   'Сендвічі й десерти',   180.00, 60.00, 2, now() + interval '1 hour', now() + interval '4 hours', true,  now()),
  ('ex_b4', 'ex_cafe',   'Вчорашній ланч',       160.00, 55.00, 5, now() - interval '30 hours', now() - interval '26 hours', true, now()),
  -- супермаркет: активний пакет і вимкнений власником
  ('ex_b5', 'ex_market', 'Продуктовий набір',    300.00, 100.00, 4, now() - interval '2 hours', now() + interval '1 hour', true,  now()),
  ('ex_b6', 'ex_market', 'Прихований набір',     250.00, 90.00,  4, now() - interval '2 hours', now() + interval '1 hour', false, now()),
  -- Львів: далеко
  ('ex_b7', 'ex_lviv',   'Обід зі знижкою',      400.00, 150.00, 6, now() - interval '1 hour', now() + interval '3 hours', true,  now());

INSERT INTO "Order" (id, "userId", "bagId", quantity, "totalPrice", status, "pickupCode", "createdAt", "updatedAt") VALUES
  ('ex_o1', 'ex_anna', 'ex_b1', 2, 140.00, 'COLLECTED', 'TGTG-EX0001', now() - interval '5 days', now()),
  ('ex_o2', 'ex_anna', 'ex_b1', 1,  70.00, 'COLLECTED', 'TGTG-EX0002', now() - interval '4 days', now()),
  ('ex_o3', 'ex_anna', 'ex_b5', 1, 100.00, 'PAID',      'TGTG-EX0003', now() - interval '2 hours', now()),
  ('ex_o4', 'ex_anna', 'ex_b3', 1,  60.00, 'CANCELLED', 'TGTG-EX0004', now() - interval '1 day', now()),
  ('ex_o5', 'ex_anna', 'ex_b7', 1, 150.00, 'RESERVED',  'TGTG-EX0005', now() - interval '10 minutes', now()),
  ('ex_o6', 'ex_ivan', 'ex_b5', 2, 200.00, 'COLLECTED', 'TGTG-EX0006', now() - interval '3 days', now()),
  ('ex_o7', 'ex_ivan', 'ex_b7', 1, 150.00, 'COLLECTED', 'TGTG-EX0007', now() - interval '2 days', now()),
  ('ex_o8', 'ex_ivan', 'ex_b1', 1,  70.00, 'COLLECTED', 'TGTG-EX0008', now() - interval '1 day', now());

INSERT INTO "Payment" (id, "orderId", amount, method, status, "paidAt", "refundedAt") VALUES
  ('ex_p1', 'ex_o1', 140.00, 'CARD',       'SUCCEEDED', now() - interval '5 days', NULL),
  ('ex_p2', 'ex_o2',  70.00, 'APPLE_PAY',  'SUCCEEDED', now() - interval '4 days', NULL),
  ('ex_p3', 'ex_o3', 100.00, 'CARD',       'SUCCEEDED', now() - interval '2 hours', NULL),
  ('ex_p4', 'ex_o4',  60.00, 'GOOGLE_PAY', 'REFUNDED',  now() - interval '1 day',  now() - interval '23 hours'),
  ('ex_p6', 'ex_o6', 200.00, 'CARD',       'SUCCEEDED', now() - interval '3 days', NULL),
  ('ex_p7', 'ex_o7', 150.00, 'CARD',       'SUCCEEDED', now() - interval '2 days', NULL),
  ('ex_p8', 'ex_o8',  70.00, 'CARD',       'SUCCEEDED', now() - interval '1 day',  NULL);

\pset null '-'

-- =====================================================================
-- Приклад 1. Заклади поруч: відстань і кількість доступних пакетів
-- ---------------------------------------------------------------------
-- Відстань між двома точками на кулі — формула гаверсинуса:
--   d = 2R * asin( sqrt( sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2) ) ),  R = 6371 км.
-- Координати лежать у double precision, радіани дає radians().
-- Доступний пакет = активний, не прострочений і з ненульовим залишком
-- (ті самі умови, що в бронюванні). LEFT JOIN залишає й заклади без таких пакетів.
-- Точка користувача (Київ) задана psql-змінними :lat і :lng.
-- =====================================================================
\echo
\echo '=== Приклад 1. Заклади поруч (від найближчого) ==='
\set lat 50.4501
\set lng 30.5234
SELECT s.name AS "Заклад",
       s.category AS "Категорія",
       round((6371 * 2 * asin(sqrt(
         power(sin(radians(s.latitude - :lat) / 2), 2)
         + cos(radians(:lat)) * cos(radians(s.latitude)) * power(sin(radians(s.longitude - :lng) / 2), 2)
       )))::numeric, 2) AS "Відстань, км",
       count(b.id) AS "Доступних пакетів",
       COALESCE(sum(b."quantityAvailable"), 0) AS "Штук усього"
FROM "Store" s
LEFT JOIN "SurpriseBag" b
       ON b."storeId" = s.id
      AND b."isActive"
      AND b."pickupEndTime" > now()
      AND b."quantityAvailable" > 0
GROUP BY s.id
ORDER BY "Відстань, км";

-- =====================================================================
-- Приклад 2. Пакети, доступні зараз
-- ---------------------------------------------------------------------
-- Умови: пакет активний, вікно видачі ще не закінчилось, залишок > 0.
-- Колонка «Відкрито зараз» показує, чи вже почалось вікно видачі.
-- Підходить індекс (isActive, pickupEndTime).
-- Знижка у відсотках рахується з двох цін (Decimal -> numeric, без втрат точності).
-- =====================================================================
\echo
\echo '=== Приклад 2. Пакети, які можна забронювати зараз ==='
SELECT s.name AS "Заклад",
       b.title AS "Пакет",
       b."discountedPrice" AS "Ціна",
       b."originalPrice" AS "Без знижки",
       round(100 * (1 - b."discountedPrice" / b."originalPrice")) || '%' AS "Знижка",
       b."quantityAvailable" AS "Залишок",
       to_char(b."pickupEndTime", 'HH24:MI') AS "Видача до",
       (b."pickupStartTime" <= now()) AS "Відкрито зараз"
FROM "SurpriseBag" b
JOIN "Store" s ON s.id = b."storeId"
WHERE b."isActive"
  AND b."pickupEndTime" > now()
  AND b."quantityAvailable" > 0
ORDER BY b."pickupEndTime", s.name;

-- =====================================================================
-- Приклад 3. Виручка кожного закладу
-- ---------------------------------------------------------------------
-- Береться сума оплат зі статусом SUCCEEDED; REFUNDED (повернені) не рахуються.
-- Умова на статус стоїть у ON, а не в WHERE, інакше LEFT JOIN перетворився б
-- на INNER і заклади без виручки зникли б зі списку.
-- =====================================================================
\echo
\echo '=== Приклад 3. Виручка закладів (лише успішні оплати) ==='
SELECT s.name AS "Заклад",
       count(p.id) AS "Оплат",
       COALESCE(sum(p.amount), 0) AS "Виручка, грн"
FROM "Store" s
LEFT JOIN "SurpriseBag" b ON b."storeId" = s.id
LEFT JOIN "Order" o ON o."bagId" = b.id
LEFT JOIN "Payment" p ON p."orderId" = o.id AND p.status = 'SUCCEEDED'
GROUP BY s.id
ORDER BY "Виручка, грн" DESC, s.name;

-- =====================================================================
-- Приклад 4. Історія замовлень користувача із заощадженою сумою
-- ---------------------------------------------------------------------
-- Заощаджено = (звичайна ціна − ціна зі знижкою) × кількість.
-- Для скасованих замовлень заощадження не було, тож там 0.
-- Другий запит — загальна сума, яку Анна заощадила (без скасованих).
-- =====================================================================
\echo
\echo '=== Приклад 4. Історія замовлень Анни ==='
SELECT to_char(o."createdAt", 'YYYY-MM-DD HH24:MI') AS "Створено",
       s.name AS "Заклад",
       b.title AS "Пакет",
       o.quantity AS "К-сть",
       o."totalPrice" AS "Сплачено",
       CASE WHEN o.status = 'CANCELLED' THEN 0
            ELSE (b."originalPrice" - b."discountedPrice") * o.quantity END AS "Заощаджено",
       o.status AS "Статус",
       COALESCE(p.status::text, 'без оплати') AS "Оплата"
FROM "Order" o
JOIN "SurpriseBag" b ON b.id = o."bagId"
JOIN "Store" s ON s.id = b."storeId"
LEFT JOIN "Payment" p ON p."orderId" = o.id
WHERE o."userId" = 'ex_anna'
ORDER BY o."createdAt" DESC;

\echo
\echo '--- Разом заощаджено Анною (без скасованих) ---'
SELECT sum((b."originalPrice" - b."discountedPrice") * o.quantity) AS "Заощаджено, грн"
FROM "Order" o
JOIN "SurpriseBag" b ON b.id = o."bagId"
WHERE o."userId" = 'ex_anna' AND o.status <> 'CANCELLED';

-- =====================================================================
-- Приклад 5. Топ закладів за кількістю виданих замовлень
-- ---------------------------------------------------------------------
-- Видане = статус COLLECTED. RANK() дає однакове місце закладам з однаковим
-- результатом. Заклади без виданих замовлень не потрапляють у рейтинг (INNER JOIN).
-- =====================================================================
\echo
\echo '=== Приклад 5. Топ закладів за виданими замовленнями ==='
SELECT rank() OVER (ORDER BY count(*) DESC) AS "Місце",
       s.name AS "Заклад",
       count(*) AS "Видано замовлень",
       sum(o.quantity) AS "Видано пакетів"
FROM "Order" o
JOIN "SurpriseBag" b ON b.id = o."bagId"
JOIN "Store" s ON s.id = b."storeId"
WHERE o.status = 'COLLECTED'
GROUP BY s.id
ORDER BY "Місце", s.name;
