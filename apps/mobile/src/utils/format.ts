const pad = (n: number) => String(n).padStart(2, '0');

export const formatTime = (iso: string): string => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
};

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Напр. «Dzisiaj, 20:00 - 21:00» */
export const formatPickupWindow = (startIso: string, endIso: string): string => {
  const start = new Date(startIso);
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  let day = formatDate(startIso);
  if (isSameDay(start, now)) day = 'Dzisiaj';
  else if (isSameDay(start, tomorrow)) day = 'Jutro';
  return `${day}, ${formatTime(startIso)} - ${formatTime(endIso)}`;
};

export const STATUS_LABELS: Record<string, string> = {
  RESERVED: 'Zarezerwowane',
  PAID: 'Opłacone',
  COLLECTED: 'Odebrane',
  CANCELLED: 'Anulowane',
};

/** Ціна у злотих у польському форматі: «12,99 zł» */
export const formatPrice = (value: number | string | null | undefined): string => {
  const n = Number(value ?? 0);
  return `${(Number.isFinite(n) ? n : 0).toFixed(2).replace('.', ',')} zł`;
};

/** День і місяць через скісну риску: «21/12» */
export const formatDaySlash = (iso: string): string => {
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};
