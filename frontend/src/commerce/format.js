const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const wholeRupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

// Keep API *Cents keys compatible. They now carry integer paise throughout.
export function formatMoney(paise) {
  return rupees.format((paise ?? 0) / 100);
}

export function formatCompactMoney(paise) {
  const value = paise ?? 0;
  return value % 100 === 0 ? wholeRupees.format(value / 100) : rupees.format(value / 100);
}

export function toPaise(value) {
  if (value === '') return '';
  const input = String(value).trim();
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(input)) return NaN;
  const [whole, fraction = ''] = input.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : NaN;
}

export function formatAttributes(attributes) {
  if (!attributes) return '';
  return Object.entries(attributes)
    .map(([key, value]) => `${key.replaceAll(/[_-]/g, ' ')}: ${value}`)
    .join(' · ');
}
