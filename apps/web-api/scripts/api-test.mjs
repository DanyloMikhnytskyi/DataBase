#!/usr/bin/env node
// =====================================================================
// Інтеграційний тест REST API (Node >= 18, без залежностей).
//
// Перед запуском:  npm run dev:web  (API на http://localhost:3000),
//                  база після db:migrate + db:seed.
// Запуск:          node apps/web-api/scripts/api-test.mjs
//                  BASE_URL=http://localhost:3000 node apps/web-api/scripts/api-test.mjs
//
// Тест прибирає за собою: усі створені замовлення скасовуються,
// залишки пакетів повертаються до початкових, обране відновлюється.
// Демо-кроки потребують DEMO_RESET_ON_LOGIN=true (у next dev увімкнено).
// Код виходу: 0 — усі кроки пройшли, 1 — є провали.
// =====================================================================

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const EMAIL = 'customer@tgtg.local';
const PASSWORD = 'demo1234';
const LAT = 51.1100;
const LNG = 17.0320;
const MAX_RACE_STOCK = 30; // не влаштовуємо гонку на пакеті з більшим залишком

let passed = 0;
let failed = 0;
const createdOrderIds = []; // для прибирання наприкінці

// ---------- допоміжні функції ----------

/** Один запит до API; повертає { status, body }. */
async function api(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    // тіло не JSON — лишаємо null
  }
  return { status: res.status, body: json };
}

/** Фіксує результат кроку: PASS/FAIL. */
function check(name, condition, details = '') {
  if (condition) {
    passed++;
    console.log(`PASS: ${name}`);
  } else {
    failed++;
    console.log(`FAIL: ${name}${details ? ` — ${details}` : ''}`);
  }
  return Boolean(condition);
}

const show = (r) => `HTTP ${r.status}, ${JSON.stringify(r.body)?.slice(0, 200)}`;

/** Успішна відповідь і очікуваний статус. */
const isOk = (r, status = 200) => r.status === status && r.body?.success === true;
/** Помилка з очікуваним статусом і кодом. */
const isErr = (r, status, code) => r.status === status && r.body?.success === false && (!code || r.body.code === code);

async function listStores(token) {
  const r = await api('GET', `/api/stores?lat=${LAT}&lng=${LNG}`, { token });
  return r;
}

/** Поточний залишок пакета (шукаємо в списку закладів). */
async function bagStock(token, bagId) {
  const r = await listStores(token);
  for (const store of r.body?.data ?? []) {
    const bag = store.surpriseBags.find((b) => b.id === bagId);
    if (bag) return bag.quantityAvailable;
  }
  return null;
}

// ---------- сам тест ----------

async function main() {
  console.log(`API-тест: ${BASE_URL}\n`);

  // --- Авторизація ---
  const noToken = await api('GET', '/api/orders');
  check('запит без токена -> 401', isErr(noToken, 401), show(noToken));

  const badLogin = await api('POST', '/api/auth/login', { body: { email: EMAIL, password: 'wrong-password' } });
  check('невірний пароль -> 401', isErr(badLogin, 401), show(badLogin));

  const login = await api('POST', '/api/auth/login', { body: { email: EMAIL, password: PASSWORD } });
  const token = login.body?.data?.token;
  if (!check('вхід demo-акаунтом -> 200 і токен', isOk(login) && typeof token === 'string' && token.length > 0, show(login))) {
    console.log('\nБез токена продовжувати немає сенсу (чи запущено сервер і виконано db:seed?).');
    return;
  }

  // --- Заклади ---
  const stores = await listStores(token);
  const storeList = stores.body?.data ?? [];
  check('список закладів -> 200, непорожній', isOk(stores) && storeList.length > 0, show(stores));
  check(
    'у закладів є isFavorite і surpriseBags[].quantityAvailable',
    storeList.length > 0 &&
      storeList.every((s) => typeof s.isFavorite === 'boolean' && Array.isArray(s.surpriseBags)) &&
      storeList.some((s) => s.surpriseBags.some((b) => typeof b.quantityAvailable === 'number'))
  );

  // Береремо пакет із найменшим додатним залишком (щоб гонка була компактною)
  let target = null;
  for (const store of storeList) {
    for (const bag of store.surpriseBags) {
      if (bag.quantityAvailable > 0 && (!target || bag.quantityAvailable < target.bag.quantityAvailable)) {
        target = { store, bag };
      }
    }
  }
  if (!check('є пакет із залишком > 0 для тесту (запустіть db:seed)', target !== null)) return;

  const { store, bag } = target;
  const startStock = bag.quantityAvailable;
  const wasFavorite = store.isFavorite;
  console.log(`Тестовий пакет: «${bag.title}» (${store.name}), залишок ${startStock}\n`);

  try {
    // --- Життєвий цикл замовлення ---
    const reserve = await api('POST', '/api/orders', { token, body: { bagId: bag.id, quantity: 1 } });
    const orderId = reserve.body?.data?.id;
    if (orderId) createdOrderIds.push(orderId);
    check('бронювання -> 201, статус RESERVED', isOk(reserve, 201) && reserve.body.data.status === 'RESERVED', show(reserve));

    const stockAfterReserve = await bagStock(token, bag.id);
    check(`залишок зменшився на 1 (${startStock} -> ${stockAfterReserve})`, stockAfterReserve === startStock - 1);

    if (orderId) {
      const collectEarly = await api('POST', `/api/orders/${orderId}/collect`, { token });
      check('видача до оплати -> 409 NOT_PAID', isErr(collectEarly, 409, 'NOT_PAID'), show(collectEarly));

      const pay = await api('POST', `/api/orders/${orderId}/pay`, { token, body: { method: 'CARD' } });
      check('оплата -> 200, статус PAID', isOk(pay) && pay.body.data.status === 'PAID', show(pay));

      const payAgain = await api('POST', `/api/orders/${orderId}/pay`, { token, body: { method: 'CARD' } });
      check('повторна оплата -> 409 INVALID_STATUS', isErr(payAgain, 409, 'INVALID_STATUS'), show(payAgain));

      const active = await api('GET', '/api/orders/active', { token });
      check('замовлення є серед активних', isOk(active) && active.body.data.some((o) => o.id === orderId), show(active));

      const activeOrder = active.body?.data?.find((o) => o.id === orderId);
      check('активне PAID-замовлення: collectedAt = null', activeOrder?.collectedAt === null, show(active));

      const all = await api('GET', '/api/orders', { token });
      check('замовлення є в історії', isOk(all) && all.body.data.some((o) => o.id === orderId), show(all));

      const history = all.body?.data ?? [];
      const collectedOrders = history.filter((o) => o.status === 'COLLECTED');
      // length > 0: без виданих замовлень every() був би істинним «на порожньому місці»
      const collectedOk =
        collectedOrders.length > 0 &&
        collectedOrders.every((o) => o.collectedAt && new Date(o.collectedAt) >= new Date(o.createdAt));
      const othersNull = history.filter((o) => o.status !== 'COLLECTED').every((o) => o.collectedAt === null);
      check('в історії: COLLECTED мають collectedAt >= createdAt', collectedOk, show(all));
      check('в історії: решта мають collectedAt = null', othersNull, show(all));

      const cancel = await api('POST', `/api/orders/${orderId}/cancel`, { token });
      check('скасування -> 200, статус CANCELLED', isOk(cancel) && cancel.body.data.status === 'CANCELLED', show(cancel));
      check('після скасування collectedAt = null', cancel.body?.data?.collectedAt === null, show(cancel));

      const stockAfterCancel = await bagStock(token, bag.id);
      check(`залишок повернувся (${stockAfterCancel} = ${startStock})`, stockAfterCancel === startStock);

      const cancelAgain = await api('POST', `/api/orders/${orderId}/cancel`, { token });
      check('повторне скасування -> 409 INVALID_STATUS', isErr(cancelAgain, 409, 'INVALID_STATUS'), show(cancelAgain));
    }

    const missing = await api('POST', '/api/orders/no-such-order-id/pay', { token, body: { method: 'CARD' } });
    check('оплата неіснуючого замовлення -> 404', isErr(missing, 404), show(missing));

    // --- Обране ---
    // Починаємо з чистого стану: якщо заклад уже в обраному, спершу прибираємо
    if (wasFavorite) await api('DELETE', `/api/favorites/${store.id}`, { token });

    const addFav = await api('POST', '/api/favorites', { token, body: { storeId: store.id } });
    check('додати в обране -> 201', isOk(addFav, 201), show(addFav));

    const favList = await api('GET', '/api/favorites', { token });
    check('заклад є в GET /api/favorites', isOk(favList) && favList.body.data.some((f) => f.storeId === store.id), show(favList));

    const storesFav = await listStores(token);
    const storeFav = storesFav.body?.data?.find((s) => s.id === store.id);
    check('у списку закладів isFavorite = true', storeFav?.isFavorite === true);

    const delFav = await api('DELETE', `/api/favorites/${store.id}`, { token });
    check('прибрати з обраного -> 200', isOk(delFav), show(delFav));

    const storesNoFav = await listStores(token);
    check('у списку закладів isFavorite = false', storesNoFav.body?.data?.find((s) => s.id === store.id)?.isFavorite === false);

    const badFav = await api('POST', '/api/favorites', { token, body: { storeId: 'no-such-store' } });
    check('обране з неіснуючим закладом -> 404', isErr(badFav, 404), show(badFav));

    // --- Демо: замовлення Sushi HUB знову PAID після кожного входу (DEMO_RESET_ON_LOGIN=true) ---
    const DEMO_CODE = '3CXEASB36XDK0';
    const demoOrder = async () =>
      (await api('GET', '/api/orders', { token })).body?.data?.find((o) => o.pickupCode === DEMO_CODE);
    const relogin = () => api('POST', '/api/auth/login', { body: { email: EMAIL, password: PASSWORD } });
    const isPending = (o) =>
      o?.status === 'PAID' && o.collectedAt === null && o.pickupState === 'READY_NOW' && o.payment?.status === 'SUCCEEDED';

    const demo = await demoOrder();
    if (check('демо: після входу замовлення PAID і у вікні видачі', isPending(demo), JSON.stringify(demo))) {
      const demoStock = await bagStock(token, demo.bag.id);

      const collected = await api('POST', `/api/orders/${demo.id}/collect`, { token });
      check('демо: видача -> 200, COLLECTED і є collectedAt', isOk(collected) && collected.body.data.status === 'COLLECTED' && !!collected.body.data.collectedAt, show(collected));
      const collectAgain = await api('POST', `/api/orders/${demo.id}/collect`, { token });
      check('демо: повторна видача -> 409 INVALID_STATUS', isErr(collectAgain, 409, 'INVALID_STATUS'), show(collectAgain));

      await relogin();
      check('демо: новий вхід після видачі -> знову PAID', isPending(await demoOrder()));
      check('демо: залишок пакета не змінився', (await bagStock(token, demo.bag.id)) === demoStock);

      // Скасування повертає пакет у залишок; два одночасні входи мають списати його рівно один раз
      await api('POST', `/api/orders/${demo.id}/cancel`, { token });
      await Promise.all([relogin(), relogin()]);
      check('демо: два одночасні входи після скасування -> PAID', isPending(await demoOrder()));
      check('демо: залишок списано рівно один раз', (await bagStock(token, demo.bag.id)) === demoStock);
    }

    // --- Гонка: k + 3 одночасних бронювання по 1 штуці ---
    const k = (await bagStock(token, bag.id)) ?? 0;
    if (k < 1 || k > MAX_RACE_STOCK) {
      console.log(`ПРОПУЩЕНО: тест гонки (залишок ${k}, потрібно від 1 до ${MAX_RACE_STOCK})`);
    } else {
      const total = k + 3;
      console.log(`\nГонка: ${total} одночасних бронювань при залишку ${k}...`);
      const results = await Promise.all(
        Array.from({ length: total }, () =>
          api('POST', '/api/orders', { token, body: { bagId: bag.id, quantity: 1 } })
        )
      );
      for (const r of results) {
        if (r.status === 201 && r.body?.data?.id) createdOrderIds.push(r.body.data.id);
      }
      const ok201 = results.filter((r) => r.status === 201).length;
      const soldOut = results.filter((r) => isErr(r, 409, 'SOLD_OUT')).length;
      const other = results.filter((r) => r.status !== 201 && !isErr(r, 409, 'SOLD_OUT'));

      check(`гонка: рівно ${k} відповідей 201 (отримано ${ok201})`, ok201 === k);
      check(`гонка: рівно 3 відповіді 409 SOLD_OUT (отримано ${soldOut})`, soldOut === 3);
      check('гонка: інших відповідей немає', other.length === 0, other.map(show).join('; '));
      const stockAfterRace = await bagStock(token, bag.id);
      check(`гонка: залишок 0, у мінус не пішов (отримано ${stockAfterRace})`, stockAfterRace === 0);
    }
  } finally {
    // --- Прибирання: повертаємо дані сіду до початкового стану ---
    console.log('\nПрибирання...');
    let cancelled = 0;
    for (const id of createdOrderIds) {
      const r = await api('POST', `/api/orders/${id}/cancel`, { token });
      if (isOk(r)) cancelled++;
    }
    console.log(`Скасовано замовлень, створених тестом: ${cancelled} з ${createdOrderIds.length}`);

    // Обране: відновлюємо початковий стан
    if (wasFavorite) await api('POST', '/api/favorites', { token, body: { storeId: store.id } });
    else await api('DELETE', `/api/favorites/${store.id}`, { token });

    const finalStock = await bagStock(token, bag.id);
    check(`після прибирання залишок = початковому (${finalStock} = ${startStock})`, finalStock === startStock);
  }
}

try {
  await main();
} catch (error) {
  failed++;
  console.log(`FAIL: тест перервано помилкою — ${error?.cause?.code || error?.message || error}`);
  if (error?.cause?.code === 'ECONNREFUSED') console.log(`Сервер недоступний за ${BASE_URL}. Запустіть: npm run dev:web`);
}

console.log(`\nПідсумок: PASS ${passed}, FAIL ${failed}`);
process.exit(failed === 0 ? 0 : 1);
