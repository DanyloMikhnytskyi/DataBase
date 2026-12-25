import { randomInt } from 'node:crypto';
import { prisma, Prisma, OrderStatus, PaymentMethod, PaymentStatus } from '@tgtg/database';
import { ApiError } from './errors';

/**
 * Сервіс замовлень: уся логіка зміни залишків і статусів в одному місці.
 *
 * Головне правило проти гонок (race condition): НЕ «прочитати -> перевірити -> записати»,
 * а одна умовна команда UPDATE ... WHERE <умова>, після якої перевіряємо,
 * скільки рядків вона змінила. PostgreSQL блокує рядок на час UPDATE, а другий
 * одночасний запит після розблокування перевіряє умову ще раз уже на нових даних.
 *
 * Життєвий цикл замовлення:
 *   RESERVED --pay--> PAID --collect--> COLLECTED
 *   RESERVED | PAID --cancel--> CANCELLED (пакети повертаються в залишок)
 */

type Tx = Prisma.TransactionClient;

/** Що завантажуємо разом із замовленням для відповіді API. */
export const orderInclude = {
  bag: { include: { store: true } },
  payment: true,
} satisfies Prisma.OrderInclude;

export type OrderWithDetails = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

/** Активні замовлення — ті, які ще треба забрати. */
export const ACTIVE_STATUSES: OrderStatus[] = [OrderStatus.RESERVED, OrderStatus.PAID];

// ---------------------------------------------------------------------
// Код видачі
// ---------------------------------------------------------------------

// Без схожих символів (0/O, 1/I/L), щоб код легко було продиктувати
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 5;

/** crypto.randomInt — криптостійкий генератор (на відміну від Math.random код не можна передбачити). */
export function generatePickupCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `TGTG-${code}`;
}

function isPrismaError(error: unknown, code: string): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/** P2002 = порушено UNIQUE; перевіряємо, що саме на pickupCode. */
function isPickupCodeCollision(error: unknown): boolean {
  if (!isPrismaError(error, 'P2002')) return false;
  const target = error.meta?.target;
  return Array.isArray(target) ? target.includes('pickupCode') : String(target).includes('pickupCode');
}

// ---------------------------------------------------------------------
// Бронювання
// ---------------------------------------------------------------------

/**
 * Бронює quantity пакетів для користувача.
 * Помилки: 400 INVALID_QUANTITY, 404 BAG_NOT_FOUND, 409 BAG_INACTIVE, 409 BAG_EXPIRED, 409 SOLD_OUT.
 */
export async function reserveBag(
  userId: string,
  bagId: string,
  quantity: number
): Promise<OrderWithDetails> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new ApiError(400, 'INVALID_QUANTITY', 'Liczba paczek musi być liczbą całkowitą, co najmniej 1');
  }

  // Колізія коду (32^6 ≈ 1 млрд варіантів) майже неможлива, але якщо трапиться,
  // транзакція відкочується повністю (залишок теж) і пробуємо з новим кодом.
  for (let attempt = 1; ; attempt++) {
    try {
      return await reserveOnce(userId, bagId, quantity, generatePickupCode());
    } catch (error) {
      if (isPickupCodeCollision(error) && attempt < MAX_CODE_ATTEMPTS) continue;
      if (isPrismaError(error, 'P2003')) {
        // FK на User: токен дійсний, але користувача вже видалено
        throw new ApiError(401, 'UNAUTHORIZED', 'Nie znaleziono użytkownika, zaloguj się ponownie');
      }
      throw error;
    }
  }
}

async function reserveOnce(
  userId: string,
  bagId: string,
  quantity: number,
  pickupCode: string
): Promise<OrderWithDetails> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    // 1. Атомарне списання. SQL: UPDATE "SurpriseBag"
    //    SET "quantityAvailable" = "quantityAvailable" - $n
    //    WHERE id = $id AND "isActive" AND "pickupEndTime" > now() AND "quantityAvailable" >= $n
    const { count } = await tx.surpriseBag.updateMany({
      where: {
        id: bagId,
        isActive: true,
        pickupEndTime: { gt: now },
        quantityAvailable: { gte: quantity },
      },
      data: { quantityAvailable: { decrement: quantity } },
    });

    // 2. Нічого не списано — пояснюємо чому (рішення вже прийняте атомарно вище)
    if (count === 0) {
      throw await explainReserveFailure(tx, bagId, now);
    }

    // 3. Ціну рахуємо в Decimal (без похибок float)
    const bag = await tx.surpriseBag.findUniqueOrThrow({ where: { id: bagId } });

    return tx.order.create({
      data: {
        userId,
        bagId,
        quantity,
        totalPrice: bag.discountedPrice.mul(quantity),
        status: OrderStatus.RESERVED,
        pickupCode,
      },
      include: orderInclude,
    });
  });
}

async function explainReserveFailure(tx: Tx, bagId: string, now: Date): Promise<ApiError> {
  const bag = await tx.surpriseBag.findUnique({ where: { id: bagId } });
  if (!bag) return new ApiError(404, 'BAG_NOT_FOUND', 'Nie znaleziono paczki niespodzianki');
  if (!bag.isActive) return new ApiError(409, 'BAG_INACTIVE', 'Ta paczka niespodzianka jest obecnie nieaktywna');
  if (bag.pickupEndTime <= now) return new ApiError(409, 'BAG_EXPIRED', 'Czas odbioru tej paczki już minął');
  return new ApiError(409, 'SOLD_OUT', 'Niestety brak wystarczającej liczby paczek (wyprzedane)');
}

// ---------------------------------------------------------------------
// Зміна статусу: оплата, скасування, видача
// ---------------------------------------------------------------------

/** Замовлення поточного користувача. Чуже замовлення = 404 (не розкриваємо, що воно існує). */
async function findOwnOrder(tx: Tx, userId: string, orderId: string): Promise<OrderWithDetails> {
  const order = await tx.order.findFirst({ where: { id: orderId, userId }, include: orderInclude });
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Nie znaleziono zamówienia');
  return order;
}

/**
 * Атомарний перехід статусу: UPDATE "Order" SET status = $to WHERE id = $id AND status IN ($from).
 * Якщо інший запит устиг змінити статус раніше — 0 рядків, і ми повертаємо 409.
 */
async function transition(tx: Tx, orderId: string, from: OrderStatus[], to: OrderStatus): Promise<void> {
  const { count } = await tx.order.updateMany({
    where: { id: orderId, status: { in: from } },
    data: { status: to },
  });
  if (count === 0) {
    throw new ApiError(409, 'ORDER_CHANGED', 'Status zamówienia właśnie się zmienił, odśwież dane');
  }
}

function invalidStatus(status: OrderStatus, action: string): ApiError {
  return new ApiError(409, 'INVALID_STATUS', `Nie można ${action} zamówienia o statusie ${status}`);
}

/**
 * Імітація оплати: RESERVED -> PAID і запис у Payment (сума = сума замовлення).
 * Помилки: 404 ORDER_NOT_FOUND, 409 INVALID_STATUS, 409 PICKUP_WINDOW_CLOSED, 409 ORDER_CHANGED.
 */
export async function payOrder(
  userId: string,
  orderId: string,
  method: PaymentMethod
): Promise<OrderWithDetails> {
  return prisma.$transaction(async (tx) => {
    const order = await findOwnOrder(tx, userId, orderId);
    if (order.status !== OrderStatus.RESERVED) throw invalidStatus(order.status, 'opłacić');
    if (order.bag.pickupEndTime <= new Date()) {
      throw new ApiError(409, 'PICKUP_WINDOW_CLOSED', 'Czas odbioru już minął — płatność niemożliwa');
    }

    await transition(tx, orderId, [OrderStatus.RESERVED], OrderStatus.PAID);
    await tx.payment.create({
      data: { orderId, amount: order.totalPrice, method, status: PaymentStatus.SUCCEEDED },
    });

    return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
  });
}

/**
 * Скасування: RESERVED | PAID -> CANCELLED, пакети повертаються в залишок,
 * оплата (якщо була) позначається як повернена.
 * Помилки: 404 ORDER_NOT_FOUND, 409 INVALID_STATUS, 409 ORDER_CHANGED.
 */
export async function cancelOrder(userId: string, orderId: string): Promise<OrderWithDetails> {
  return prisma.$transaction(async (tx) => {
    const order = await findOwnOrder(tx, userId, orderId);
    if (!ACTIVE_STATUSES.includes(order.status)) throw invalidStatus(order.status, 'anulować');

    await transition(tx, orderId, ACTIVE_STATUSES, OrderStatus.CANCELLED);
    await tx.surpriseBag.update({
      where: { id: order.bagId },
      data: { quantityAvailable: { increment: order.quantity } },
    });
    await tx.payment.updateMany({
      where: { orderId, status: PaymentStatus.SUCCEEDED },
      data: { status: PaymentStatus.REFUNDED, refundedAt: new Date() },
    });

    return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
  });
}

/**
 * Видача: клієнт у закладі підтверджує отримання (як «свайп» у Too Good To Go).
 * PAID -> COLLECTED, лише у вікні видачі.
 * Помилки: 404 ORDER_NOT_FOUND, 409 NOT_PAID, 409 INVALID_STATUS, 409 OUTSIDE_PICKUP_WINDOW, 409 ORDER_CHANGED.
 */
export async function collectOrder(userId: string, orderId: string): Promise<OrderWithDetails> {
  return prisma.$transaction(async (tx) => {
    const order = await findOwnOrder(tx, userId, orderId);
    if (order.status === OrderStatus.RESERVED) {
      throw new ApiError(409, 'NOT_PAID', 'Najpierw opłać zamówienie');
    }
    if (order.status !== OrderStatus.PAID) throw invalidStatus(order.status, 'wydać');

    const now = new Date();
    if (now < order.bag.pickupStartTime || now > order.bag.pickupEndTime) {
      throw new ApiError(409, 'OUTSIDE_PICKUP_WINDOW', 'Zamówienie można odebrać tylko w oknie odbioru');
    }

    await transition(tx, orderId, [OrderStatus.PAID], OrderStatus.COLLECTED);
    return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
  });
}

// ---------------------------------------------------------------------
// Читання і формат відповіді
// ---------------------------------------------------------------------

/** Замовлення користувача, новіші першими; statuses не задано — усі. */
export async function listUserOrders(
  userId: string,
  statuses?: OrderStatus[]
): Promise<OrderWithDetails[]> {
  return prisma.order.findMany({
    where: { userId, ...(statuses ? { status: { in: statuses } } : {}) },
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export type PickupState = 'UPCOMING' | 'READY_NOW' | 'OVERDUE';

/** Замовлення у форматі JSON для фронтенду (Decimal -> number). */
export function toOrderDto(order: OrderWithDetails, now: Date = new Date()) {
  const { bag, payment } = order;
  const { store } = bag;

  let pickupState: PickupState = 'UPCOMING';
  if (now > bag.pickupEndTime) pickupState = 'OVERDUE';
  else if (now >= bag.pickupStartTime) pickupState = 'READY_NOW';

  return {
    id: order.id,
    pickupCode: order.pickupCode,
    status: order.status,
    quantity: order.quantity,
    totalPrice: Number(order.totalPrice),
    pickupState,
    pickupStartTime: bag.pickupStartTime,
    pickupEndTime: bag.pickupEndTime,
    // COLLECTED — кінцевий статус, після нього рядок не змінюється, тому updatedAt = момент видачі.
    // (Prisma виставляє @updatedAt і в updateMany, тож transition() його вже записує.)
    collectedAt: order.status === OrderStatus.COLLECTED ? order.updatedAt : null,
    store: {
      id: store.id,
      name: store.name,
      address: store.address,
      latitude: store.latitude,
      longitude: store.longitude,
      logoUrl: store.logoUrl,
      coverUrl: store.coverUrl,
    },
    bag: {
      id: bag.id,
      title: bag.title,
      description: bag.description,
      originalPrice: Number(bag.originalPrice),
      discountedPrice: Number(bag.discountedPrice),
    },
    payment: payment
      ? {
          method: payment.method,
          status: payment.status,
          amount: Number(payment.amount),
          paidAt: payment.paidAt,
          refundedAt: payment.refundedAt,
        }
      : null,
    createdAt: order.createdAt,
  };
}

export type OrderDto = ReturnType<typeof toOrderDto>;
