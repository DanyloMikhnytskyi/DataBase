import { createHmac, timingSafeEqual } from 'node:crypto';
import { UserRole } from '@tgtg/database';

/**
 * Мінімальна реалізація JWT (HS256) на вбудованому node:crypto.
 *
 * Токен = base64url(заголовок) . base64url(дані) . підпис
 * Підпис = HMAC-SHA256(заголовок.дані, JWT_SECRET).
 * Підробити токен (наприклад, підставити чужий userId) без секрету неможливо:
 * будь-яка зміна даних робить підпис недійсним.
 */

export interface TokenPayload {
  sub: string; // id користувача
  role: UserRole;
  iat: number; // коли видано (секунди Unix)
  exp: number; // коли спливає (секунди Unix)
}

export const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 днів

const HEADER = { alg: 'HS256', typ: 'JWT' };

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET не задано у .env — неможливо підписувати токени');
  }
  if (secret.length < 32) {
    throw new Error('JWT_SECRET занадто короткий: потрібно щонайменше 32 символи');
  }
  return secret;
}

function base64url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function sign(data: string): Buffer {
  return createHmac('sha256', getSecret()).update(data).digest();
}

/** Видає токен для користувача після успішного входу. */
export function signToken(user: { id: string; role: UserRole }): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };

  const unsigned = `${base64url(JSON.stringify(HEADER))}.${base64url(JSON.stringify(payload))}`;
  return `${unsigned}.${sign(unsigned).toString('base64url')}`;
}

/** Перевіряє підпис і термін дії. Повертає дані токена або null, якщо він недійсний. */
export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;

  // 1. Підпис: порівнюємо за сталий час (timingSafeEqual)
  const expected = sign(`${headerB64}.${payloadB64}`);
  const actual = Buffer.from(signatureB64, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }

  try {
    // 2. Приймаємо лише наш алгоритм (захист від підміни alg у заголовку)
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    if (header.alg !== 'HS256') return null;

    // 3. Термін дії й формат даних
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.sub !== 'string' || typeof payload.exp !== 'number' || payload.exp <= now) {
      return null;
    }
    if (!Object.values(UserRole).includes(payload.role)) return null;

    return payload;
  } catch {
    return null;
  }
}
