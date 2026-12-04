import { NextRequest, NextResponse } from 'next/server';
import type { UserRole } from '@tgtg/database';
import { verifyToken } from './token';

export interface AuthUser {
  userId: string;
  role: UserRole;
}

/**
 * Визначає поточного користувача ТІЛЬКИ за підписаним токеном:
 *   Authorization: Bearer <token>
 * Токен видає POST /api/auth/login. Жодних x-user-id, ?userId чи тестових
 * користувачів за замовчуванням: ідентифікатор не можна просто вписати в запит.
 */
export function getAuthUser(req: NextRequest): AuthUser | null {
  const header = req.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;

  const payload = verifyToken(header.slice('Bearer '.length).trim());
  return payload ? { userId: payload.sub, role: payload.role } : null;
}

/** Готова відповідь 401 для роутів, які потребують входу. */
export function unauthorized(): NextResponse {
  return NextResponse.json(
    { success: false, code: 'UNAUTHORIZED', error: 'Wymagane uwierzytelnienie: zaloguj się' },
    { status: 401 }
  );
}
