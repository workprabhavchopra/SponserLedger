export const MIN_PAISE = 100_000;
export const MAX_PAISE = 99_999_900;

export function parseInrToPaise(value: string) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return null;
  const [rupees, fraction = ''] = value.split('.');
  return Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
}

export function splitMilestones(paise: number): number[] {
  if (!Number.isSafeInteger(paise) || paise < 100) throw new Error('Invalid amount');
  const first = Math.floor(paise * 30 / 100);
  const second = Math.floor(paise * 50 / 100);
  return [first, second, paise - first - second];
}

export function formatInr(paise: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100);
}
