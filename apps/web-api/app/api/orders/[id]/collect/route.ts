import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { collectOrder, toOrderDto } from '@/lib/orders';

/** POST /api/orders/[id]/collect — Видача замовлення (PAID -> COLLECTED) у вікні видачі. */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const order = await collectOrder(auth.userId, params.id);
    return NextResponse.json({ success: true, data: toOrderDto(order) });
  } catch (error) {
    return errorResponse(error, 'POST /api/orders/[id]/collect');
  }
}
