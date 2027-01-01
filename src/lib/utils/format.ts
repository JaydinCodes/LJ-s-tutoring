export const SOUTH_AFRICAN_TIME_ZONE = 'Africa/Johannesburg';
const southAfricanDate = new Intl.DateTimeFormat('sv-SE', { timeZone: SOUTH_AFRICAN_TIME_ZONE });

export function southAfricanDateKey(date = new Date()) {
  return southAfricanDate.format(date);
}

export function southAfricanSessionInstant(date: string, time: string) {
  return Date.parse(`${date}T${time}+02:00`);
}

export function parseDateKey(value: string | null): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}

export function startOfCalendarWeek(date: string) {
  const monday = new Date(`${date}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return monday.toISOString().slice(0, 10);
}

export function formatDate(value?: string | null) {
  const date = new Date(value ?? '');
  if (!Number.isFinite(date.getTime())) {
    return 'Date pending';
  }

  return new Intl.DateTimeFormat('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: SOUTH_AFRICAN_TIME_ZONE,
  }).format(date);
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    maximumFractionDigits: 0,
  }).format(value);
}
