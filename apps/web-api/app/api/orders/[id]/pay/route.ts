import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { PaymentMethod } from '@tgtg/database';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { payOrder, toOrderDto } from '@/lib/orders';
import { parseBody } from '@/lib/validation';

const paySchema = z.object({
  method: z.nativeEnum(PaymentMethod).default(PaymentMethod.CARD),
});

/** POST /api/orders/[id]/pay — імітація оплати (RESERVED -> PAID + запис у Payment). */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const { method } = await parseBody(request, paySchema);
    const order = await payOrder(auth.userId, params.id, method);
    return NextResponse.json({ success: true, data: toOrderDto(order) });
  } catch (error) {
    return errorResponse(error, 'POST /api/orders/[id]/pay');
  }
}
