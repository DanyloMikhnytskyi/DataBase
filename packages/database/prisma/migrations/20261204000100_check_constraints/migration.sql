-- =====================================================================
-- CHECK-обмеження (бізнес-правила на рівні самої бази даних)
-- ---------------------------------------------------------------------
-- Мова схеми Prisma не вміє описувати CHECK, тому ці правила дописані
-- вручну окремою міграцією. Prisma їх не відстежує і не видаляє.
-- Навіщо: навіть якщо в коді API буде помилка (або хтось змінить дані
-- напряму через SQL), база не дозволить записати неможливі значення.
-- =====================================================================

-- Залишок пакетів не може бути від'ємним.
-- Це друга лінія захисту від «продажу більше, ніж є» при одночасних бронюваннях.
ALTER TABLE "SurpriseBag"
  ADD CONSTRAINT "SurpriseBag_quantityAvailable_check"
  CHECK ("quantityAvailable" >= 0);

-- Ціна зі знижкою додатна і менша за звичайну (інакше це не знижка).
ALTER TABLE "SurpriseBag"
  ADD CONSTRAINT "SurpriseBag_price_check"
  CHECK ("discountedPrice" > 0 AND "discountedPrice" < "originalPrice");

-- Вікно видачі: кінець пізніше за початок.
ALTER TABLE "SurpriseBag"
  ADD CONSTRAINT "SurpriseBag_pickupWindow_check"
  CHECK ("pickupEndTime" > "pickupStartTime");

-- У замовленні щонайменше один пакет.
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_quantity_check"
  CHECK ("quantity" > 0);

-- Сума замовлення не може бути від'ємною.
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_totalPrice_check"
  CHECK ("totalPrice" >= 0);

-- Оплата завжди на додатну суму.
ALTER TABLE "Payment"
  ADD CONSTRAINT "Payment_amount_check"
  CHECK ("amount" > 0);

-- Рейтинг закладу за шкалою від 0 до 5.
ALTER TABLE "Store"
  ADD CONSTRAINT "Store_rating_check"
  CHECK ("rating" BETWEEN 0 AND 5);

-- Координати закладу в допустимих межах (широта ±90°, довгота ±180°).
ALTER TABLE "Store"
  ADD CONSTRAINT "Store_coordinates_check"
  CHECK ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180);

-- Координати користувача необов'язкові (NULL дозволено), але якщо задані — в межах.
ALTER TABLE "User"
  ADD CONSTRAINT "User_coordinates_check"
  CHECK (("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90)
     AND ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180));
