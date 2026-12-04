import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma, Prisma } from '@tgtg/database';
import { getAuthUser, unauthorized } from '@/lib/auth';
import { ApiError, errorResponse } from '@/lib/errors';
import { parseBody } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const addFavoriteSchema = z.object({
  storeId: z.string().min(1, 'Pole storeId jest wymagane'),
});

/** GET /api/favorites — обрані заклади поточного користувача. */
export async function GET(request: NextRequest) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const favorites = await prisma.favorite.findMany({
      where: { userId: auth.userId },
      select: { storeId: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ success: true, data: favorites });
  } catch (error) {
    return errorResponse(error, 'GET /api/favorites');
  }
}

/** POST /api/favorites — додати заклад в обране (повторне додавання не помилка). */
export async function POST(request: NextRequest) {
  try {
    const auth = getAuthUser(request);
    if (!auth) return unauthorized();

    const { storeId } = await parseBody(request, addFavoriteSchema);

    const store = await prisma.store.findUnique({ where: { id: storeId }, select: { id: true } });
    if (!store) throw new ApiError(404, 'STORE_NOT_FOUND', 'Nie znaleziono lokalu');

    let favorite;
    try {
      // upsert спирається на UNIQUE (userId, storeId): дубліката в обраному бути не може
      favorite = await prisma.favorite.upsert({
        where: { userId_storeId: { userId: auth.userId, storeId } },
        create: { userId: auth.userId, storeId },
        update: {},
        select: { storeId: true, createdAt: true },
      });
    } catch (error) {
      // FK на User: токен дійсний, але користувача вже видалено
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ApiError(401, 'UNAUTHORIZED', 'Nie znaleziono użytkownika, zaloguj się ponownie');
      }
      throw error;
    }

    return NextResponse.json({ success: true, data: favorite }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'POST /api/favorites');
  }
}
