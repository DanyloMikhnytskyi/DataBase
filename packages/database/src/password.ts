import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/**
 * Хешування паролів алгоритмом scrypt (вбудований у Node.js, без сторонніх пакетів).
 *
 * Чому не просто SHA-256: scrypt навмисно повільний і вимагає багато пам'яті,
 * тому перебір паролів за вкраденою базою стає дуже дорогим.
 * Випадкова сіль робить хеші однакових паролів різними (захист від rainbow-таблиць).
 *
 * Формат рядка в колонці User.passwordHash:
 *   scrypt$<N>$<r>$<p>$<сіль base64>$<хеш base64>
 * Параметри зберігаються разом із хешем, тож їх можна посилити в майбутньому,
 * не ламаючи перевірку старих паролів.
 */

const N = 16384; // складність (кількість ітерацій, степінь двійки)
const R = 8; // розмір блоку
const P = 1; // паралельність
const KEY_LENGTH = 64; // довжина хешу в байтах
const SALT_LENGTH = 16; // довжина солі в байтах

function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

/** Повертає рядок для збереження в User.passwordHash. Сам пароль ніде не зберігається. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const hash = await scryptAsync(password, salt, KEY_LENGTH, { N, r: R, p: P });
  return ['scrypt', N, R, P, salt.toString('base64'), hash.toString('base64')].join('$');
}

/** Перевіряє пароль: рахує хеш із тією ж сіллю й параметрами і порівнює. */
export async function verifyPassword(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash) return false;

  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, n, r, p, saltB64, hashB64] = parts;
  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(hashB64, 'base64');

  const actual = await scryptAsync(password, salt, expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });

  // timingSafeEqual порівнює за сталий час, щоб за часом відповіді
  // не можна було вгадати, скільки байтів хешу збіглося
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
