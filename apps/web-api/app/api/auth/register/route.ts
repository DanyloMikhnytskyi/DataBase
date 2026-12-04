import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma, Prisma, UserRole, hashPassword } from '@tgtg/database';
import { ApiError, errorResponse } from '@/lib/errors';
import { signToken } from '@/lib/token';
import { parseBody } from '@/lib/validation';

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Nieprawidłowy adres email'),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(200),
  name: z.string().trim().min(1, 'Imię jest wymagane').max(100),
});

/** POST /api/auth/register — реєстрація клієнта. Роль завжди CUSTOMER. */
export async function POST(request: NextRequest) {
  try {
    const { email, password, name } = await parseBody(request, registerSchema);

    // Пароль зберігаємо лише у вигляді хешу (scrypt + сіль)
    const passwordHash = await hashPassword(password);

    let user;
    try {
      user = await prisma.user.create({
        data: { email, name, passwordHash, role: UserRole.CUSTOMER },
        select: { id: true, email: true, name: true, role: true },
      });
    } catch (error) {
      // P2002 = порушено UNIQUE (email уже зайнятий)
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiError(409, 'EMAIL_TAKEN', 'Użytkownik z takim adresem email już istnieje');
      }
      throw error;
    }

    return NextResponse.json(
      { success: true, data: { token: signToken(user), user } },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error, 'POST /api/auth/register');
  }
}
