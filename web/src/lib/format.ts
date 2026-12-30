/** 1.24 becomes "1.2 s". */
export function seconds(value: number): string {
  const digits = value >= 10 ? 0 : 1;
  return `${value.toFixed(digits)}\u00a0s`;
}

/** 112 becomes "112 ms", 1404 becomes "1.4 s". */
export function wait(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}\u00a0ms` : seconds(ms / 1000);
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** 2026-12-30 becomes "30 December 2026". Anything else comes back as it is. */
export function longDate(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : DAY.format(date);
}
