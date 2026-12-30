/**
 * Formats a number in Bangladeshi Taka (৳) using Indian/South Asian digit grouping:
 * e.g. 1000 -> ৳1,000 | 12500 -> ৳12,500 | 125000 -> ৳1,25,000 | 1000000 -> ৳10,00,000
 */
export function formatBDT(value: number, options?: { decimals?: number; showSign?: boolean }): string {
  const num = Number.isFinite(value) ? value : 0;
  const decimals = options?.decimals ?? 0;
  const abs = Math.abs(num);

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  if (num < 0) {
    return `-৳${formatted}`;
  }
  if (options?.showSign && num > 0) {
    return `+৳${formatted}`;
  }
  return `৳${formatted}`;
}

export function formatBDTCompact(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}৳${(abs / 10000000).toFixed(2)}Cr`;
  }
  if (abs >= 100000) {
    return `${sign}৳${(abs / 100000).toFixed(2)}L`;
  }
  if (abs >= 1000) {
    return `${sign}৳${(abs / 1000).toFixed(1)}k`;
  }
  return formatBDT(num);
}

export function formatPercent(value: number, decimals = 1): string {
  const num = Number.isFinite(value) ? value : 0;
  return `${num.toFixed(decimals)}%`;
}

export function formatNumberIN(value: number, decimals = 0): string {
  const num = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

const BANGLA_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeBanglaDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => BANGLA_DIGITS[d] ?? d);
}
