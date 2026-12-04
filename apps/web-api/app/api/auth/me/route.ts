import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@tgtg/database';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';

export const dynamic = 'force-dynamic';

/** GET /api/auth/me — поточний користувач за токеном (без passwordHash). */
export async function GET(request: NextRequest) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { id: true, email: true, name: true, role: true },
    });
    // Токен дійсний, але користувача вже видалено
    if (!user) return unauthorized();

    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    return errorResponse(error, 'GET /api/auth/me');
  }
}
