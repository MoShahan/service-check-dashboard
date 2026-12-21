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

export function percentagePoints(value: number) {
  const rounded = value.toFixed(2);
  return rounded === '-0.00' ? '0.00' : rounded;
}

export function errorRateChange(value: number) {
  const points = percentagePoints(value);
  const rounded = Number(points);
  return {
    label: `${rounded > 0 ? '+' : ''}${points} pp`,
    direction: rounded > 0 ? 'increase' : rounded < 0 ? 'decrease' : 'unchanged',
  } as const;
}

export function dateLabel(date: string) {
  return shortDate.format(new Date(date));
}

export function periodLabel(from: string, to: string) {
  return shortDate.formatRange(new Date(from), new Date(to));
}

export function plural(value: number, singular: string) {
  return `${count(value)} ${singular}${value === 1 ? '' : 's'}`;
}
