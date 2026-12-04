import { NextResponse } from 'next/server';

/**
 * Очікувана помилка бізнес-логіки: має HTTP-статус і машинний код,
 * щоб фронтенд міг показати зрозуміле повідомлення.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Перетворює помилку на JSON-відповідь:
 *   ApiError      -> { success: false, code, error } зі статусом помилки
 *   будь-яка інша -> 500 без внутрішніх подробиць (деталі лише в лозі сервера)
 */
export function errorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { success: false, code: error.code, error: error.message },
      { status: error.status }
    );
  }

  console.error(`Error in ${context}:`, error);
  return NextResponse.json(
    { success: false, code: 'INTERNAL_ERROR', error: 'Wewnętrzny błąd serwera' },
    { status: 500 }
  );
}
