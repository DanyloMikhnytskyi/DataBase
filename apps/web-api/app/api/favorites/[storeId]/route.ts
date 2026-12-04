import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@tgtg/database';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';

/** DELETE /api/favorites/[storeId] — прибрати заклад з обраного (якщо його там не було — теж 200). */
export async function DELETE(request: NextRequest, { params }: { params: { storeId: string } }) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    // deleteMany не кидає помилку, коли нічого видаляти
    const { count } = await prisma.favorite.deleteMany({
      where: { userId: auth.userId, storeId: params.storeId },
    });

    return NextResponse.json({ success: true, data: { storeId: params.storeId, removed: count > 0 } });
  } catch (error) {
    return errorResponse(error, 'DELETE /api/favorites/[storeId]');
  }
}
