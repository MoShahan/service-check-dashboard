const number = new Intl.NumberFormat('en-US');
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export const count = (value: number | null) => (value === null ? 'N/A' : number.format(value));
export const cost = (value: number | null) => (value === null ? 'N/A' : usd.format(value));
export const percent = (value: number | null) => (value === null ? 'N/A' : `${value.toFixed(2)}%`);
export const change = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)} pp`;

export function dateLabel(date: string) {
  return shortDate.format(new Date(date));
}

export function periodLabel(from: string, to: string) {
  return shortDate.formatRange(new Date(from), new Date(to));
}

export function plural(value: number, singular: string) {
  return `${count(value)} ${singular}${value === 1 ? '' : 's'}`;
}
