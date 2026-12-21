import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma, hashPassword, verifyPassword } from '@tgtg/database';
import { resetDemoOrderOnLogin } from '@/lib/demo';
import { ApiError, errorResponse } from '@/lib/errors';
import { signToken } from '@/lib/token';
import { parseBody } from '@/lib/validation';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Adres email jest wymagany'),
  password: z.string().min(1, 'Hasło jest wymagane'),
});

// Однакова відповідь і для неіснуючого email, і для хибного пароля,
// щоб не можна було дізнатися, хто зареєстрований
const invalidCredentials = () =>
  new ApiError(401, 'INVALID_CREDENTIALS', 'Nieprawidłowy email lub hasło');

/** POST /api/auth/login — вхід, повертає підписаний токен. */
export async function POST(request: NextRequest) {
  try {
    const { email, password } = await parseBody(request, loginSchema);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Рахуємо хеш і для неіснуючого користувача, щоб час відповіді не видавав відсутність email
      await hashPassword(password);
      throw invalidCredentials();
    }

    if (!(await verifyPassword(password, user.passwordHash))) throw invalidCredentials();

    await resetDemoOrderOnLogin(user); // лише demo-акаунт і лише з DEMO_RESET_ON_LOGIN=true

    const publicUser = { id: user.id, email: user.email, name: user.name, role: user.role };
    return NextResponse.json({
      success: true,
      data: { token: signToken(publicUser), user: publicUser },
    });
  } catch (error) {
    return errorResponse(error, 'POST /api/auth/login');
  }
}
