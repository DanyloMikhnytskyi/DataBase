import { NextRequest } from 'next/server';
import { z } from 'zod';
import { ApiError } from './errors';

/**
 * Читає JSON-тіло запиту й перевіряє його схемою zod.
 * Якщо тіло некоректне — кидає ApiError 400, який errorResponse перетворить на відповідь.
 */
export async function parseBody<T extends z.ZodTypeAny>(
  request: NextRequest,
  schema: T
): Promise<z.infer<T>> {
  const raw = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const field = first?.path.join('.');
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `Nieprawidłowe dane wejściowe${field ? ` (pole ${field})` : ''}: ${first?.message ?? 'sprawdź zapytanie'}`
    );
  }
  return parsed.data;
}
