import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { cancelOrder, toOrderDto } from '@/lib/orders';

/** POST /api/orders/[id]/cancel — Скасування замовлення (RESERVED або PAID): пакети повертаються в залишок, оплата повертається. */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const order = await cancelOrder(auth.userId, params.id);
    return NextResponse.json({ success: true, data: toOrderDto(order) });
  } catch (error) {
    return errorResponse(error, 'POST /api/orders/[id]/cancel');
  }
}
