// Сьогоднішня дата з вказаним часом за Варшавою (Europe/Warsaw), як момент часу UTC.
// Зсув (+1 взимку, +2 влітку) беремо з Intl, щоб не залежати від часового поясу комп'ютера.
export function warsawToday(hours: number, minutes: number, now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZoneName: 'longOffset',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const offset = get('timeZoneName').replace('GMT', '') || '+00:00';
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return new Date(`${get('year')}-${get('month')}-${get('day')}T${hh}:${mm}:00${offset}`);
}
