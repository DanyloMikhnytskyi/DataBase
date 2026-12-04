import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { ACTIVE_STATUSES, listUserOrders, toOrderDto } from '@/lib/orders';

export const dynamic = 'force-dynamic';

/** GET /api/orders/active — замовлення поточного користувача зі статусом RESERVED або PAID. */
export async function GET(request: NextRequest) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const orders = await listUserOrders(auth.userId, ACTIVE_STATUSES);
    const now = new Date();

    return NextResponse.json({
      success: true,
      count: orders.length,
      data: orders.map((order) => toOrderDto(order, now)),
    });
  } catch (error) {
    return errorResponse(error, 'GET /api/orders/active');
  }
}
