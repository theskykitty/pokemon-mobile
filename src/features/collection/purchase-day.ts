/** A day without a time, like 2026-12-29. It stays the same day in every time zone. */
const pattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const sameYear = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short'});
const otherYear = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});

export function dayOf(date: Date) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export const today = () => dayOf(new Date());

export function dateOf(day: string) {
  const [, year, month, date] = pattern.exec(day) ?? [];
  return new Date(Number(year), Number(month) - 1, Number(date));
}

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && pattern.test(value) && dayOf(dateOf(value)) === value;
}

export function dayText(day: string) {
  const date = dateOf(day);
  return (date.getFullYear() === new Date().getFullYear() ? sameYear : otherYear).format(date);
}
