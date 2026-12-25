import { prisma, OrderStatus, PaymentStatus, warsawToday } from '@tgtg/database';

/**
 * ЛИШЕ ДЛЯ ДЕМОНСТРАЦІЇ — не частина бізнес-логіки.
 *
 * Звичайний життєвий цикл (lib/orders.ts) не дозволяє повернути замовлення
 * COLLECTED -> PAID. Щоб видачу можна було показувати багато разів без db:seed,
 * при вході demo-клієнта одне наперед відоме замовлення повертається в стан PAID.
 *
 * Захист: працює, тільки якщо DEMO_RESET_ON_LOGIN=true (задано в .env.development,
 * тобто в production вимкнено) і тільки для одного email та одного коду видачі.
 */
const DEMO_EMAIL = 'customer@tgtg.local';
const DEMO_PICKUP_CODE = '3CXEASB36XDK0'; // Sushi HUB, «Zestaw Philadelphia 26 szt.» із seed.ts

const MINUTE = 60 * 1000;

/** Звичайне вікно 15:00–21:00 (як у seed.ts); якщо зараз поза ним (або майже кінець) — «зараз −30 хв … +3 год». */
export function demoPickupWindow(now: Date): { pickupStartTime: Date; pickupEndTime: Date } {
  if (now >= warsawToday(15, 0, now) && now <= warsawToday(20, 30, now)) {
    return { pickupStartTime: warsawToday(15, 0, now), pickupEndTime: warsawToday(21, 0, now) };
  }
  return {
    pickupStartTime: new Date(now.getTime() - 30 * MINUTE),
    pickupEndTime: new Date(now.getTime() + 180 * MINUTE),
  };
}

export async function resetDemoOrderOnLogin(user: { id: string; email: string }): Promise<void> {
  if (process.env.DEMO_RESET_ON_LOGIN !== 'true' || user.email !== DEMO_EMAIL) return;

  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({ where: { pickupCode: DEMO_PICKUP_CODE, userId: user.id } });
      if (!order) return; // база без сіду — скидати нічого

      const now = new Date();

      // Умовні UPDATE, як і в lib/orders.ts: два одночасні входи не змінять залишок двічі.
      // COLLECTED -> PAID: пакет і так списаний із залишку, його не чіпаємо.
      await tx.order.updateMany({
        where: { id: order.id, status: OrderStatus.COLLECTED },
        data: { status: OrderStatus.PAID },
      });
      // CANCELLED -> PAID: скасування повернуло пакет у залишок, тому списуємо його знову.
      const reopened = await tx.order.updateMany({
        where: { id: order.id, status: OrderStatus.CANCELLED },
        data: { status: OrderStatus.PAID },
      });
      if (reopened.count === 1) {
        const taken = await tx.surpriseBag.updateMany({
          where: { id: order.bagId, quantityAvailable: { gte: order.quantity } },
          data: { quantityAvailable: { decrement: order.quantity } },
        });
        if (taken.count === 0) throw new Error('пакет розпродано, скасоване demo-замовлення не відновлено');
      }

      // Свіжа дата замовлення: воно перше у списку, а оплата не старша за нього.
      // collectedAt окремо не чистимо: API обчислює його лише для статусу COLLECTED.
      await tx.order.update({ where: { id: order.id }, data: { createdAt: now } });
      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: { status: PaymentStatus.SUCCEEDED, paidAt: now, refundedAt: null },
      });
      await tx.surpriseBag.update({ where: { id: order.bagId }, data: { ...demoPickupWindow(now), isActive: true } });
    });
  } catch (error) {
    // Демо-зручність не повинна заважати входу
    console.error('[demo] скидання замовлення не вдалося:', error);
  }
}
