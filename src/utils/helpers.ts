import { AppConfig } from '@/constants/config';

export function formatCurrency(amount: number): string {
  return `${AppConfig.currencySymbol}${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getDiscountPercent(
  price: number,
  originalPrice?: number | null
): number {
  if (!originalPrice || originalPrice <= price || price <= 0) {
    return 0;
  }
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Just now';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getInitials(name?: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'RS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
