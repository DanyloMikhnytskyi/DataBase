import { useMemo } from 'react';
import { translate, hasKey, useLang, type Lang } from '../i18n';

const pad = (n: number) => String(n).padStart(2, '0');
export const formatTime = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
};
export const formatDaySlash = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};
const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "Today, 20:00 - 21:00" / "Dzisiaj, 20:00 - 21:00" */
export const formatPickupWindow = (startIso: string, endIso: string, lang: Lang): string => {
  const start = new Date(startIso);
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86400000);
  let day = formatDate(startIso);
  if (isSameDay(start, now)) day = translate('common.today', undefined, lang);
  else if (isSameDay(start, tomorrow)) day = translate('common.tomorrow', undefined, lang);
  return `${day}, ${formatTime(startIso)} - ${formatTime(endIso)}`;
};
/** "21/12, 13:00 - 22:30" (без слова, для "Collect {window}") */
export const formatSlashWindow = (startIso: string, endIso: string) =>
  `${formatDaySlash(startIso)}, ${formatTime(startIso)} - ${formatTime(endIso)}`;

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  pl: ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'],
};
/** "21 Dec 2026" / "21 gru 2026" (без Intl, день без нуля) */
export const formatDateLong = (iso: string, lang: Lang): string => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[lang][d.getMonth()]} ${d.getFullYear()}`;
};
/** "19:30 - 21:50" */
export const timeRange = (startIso: string, endIso: string) => `${formatTime(startIso)} - ${formatTime(endIso)}`;

/** en: "74,30 PLN", pl: "74,30 zł" */
export const formatPrice = (value: number | string | null | undefined, lang: Lang): string => {
  const n = Number(value ?? 0);
  const s = (Number.isFinite(n) ? n : 0).toFixed(2).replace('.', ',');
  return lang === 'pl' ? `${s} zł` : `${s} PLN`;
};
export const statusLabel = (status: string, lang: Lang): string => {
  const k = `status.${status}`;
  return hasKey(k) ? translate(k, undefined, lang) : status;
};

/** Хук: функції, прив'язані до поточної мови */
export function useFormat() {
  const { lang } = useLang();
  return useMemo(
    () => ({
      price: (v: number | string | null | undefined) => formatPrice(v, lang),
      pickupWindow: (s: string, e: string) => formatPickupWindow(s, e, lang),
      slashWindow: formatSlashWindow,
      dateLong: (iso: string) => formatDateLong(iso, lang),
      timeRange,
      status: (s: string) => statusLabel(s, lang),
      time: formatTime,
      date: formatDate,
      daySlash: formatDaySlash,
    }),
    [lang]
  );
}
