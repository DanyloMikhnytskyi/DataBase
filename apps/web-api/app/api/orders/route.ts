import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { listUserOrders, reserveBag, toOrderDto } from '@/lib/orders';

export const dynamic = 'force-dynamic';

// userId більше не приймається з тіла запиту: користувача визначає лише токен
const createOrderSchema = z.object({
  bagId: z.string().min(1, 'Pole bagId jest wymagane'),
  quantity: z.number().int().positive().default(1),
});

/** POST /api/orders — бронювання сюрприз-пакета (атомарне списання залишку). */
export async function POST(request: NextRequest) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const rawBody = await request.json().catch(() => ({}));
    const parsed = createOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          code: 'VALIDATION_ERROR',
          error: 'Nieprawidłowe dane wejściowe',
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const order = await reserveBag(auth.userId, parsed.data.bagId, parsed.data.quantity);

    return NextResponse.json(
      { success: true, message: 'Paczka niespodzianka została zarezerwowana!', data: toOrderDto(order) },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error, 'POST /api/orders');
  }
}

/** GET /api/orders — історія замовлень користувача (усі статуси, новіші першими). */
export async function GET(request: NextRequest) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const orders = await listUserOrders(auth.userId);
    const now = new Date();

    const data = orders.map((order) => {
      const dto = toOrderDto(order, now);
      // Зекономлено = (звичайна ціна − ціна зі знижкою) × кількість; рахуємо в Decimal
      const saved = order.bag.originalPrice.sub(order.bag.discountedPrice).mul(order.quantity);
      return { ...dto, savedAmount: Number(saved) };
    });

    return NextResponse.json({ success: true, count: data.length, data });
  } catch (error) {
    return errorResponse(error, 'GET /api/orders');
  }
}
