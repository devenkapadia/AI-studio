const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function fmtNum(n: number, decimals?: number): string {
  if (!Number.isFinite(n)) return '0';
  if (decimals !== undefined) {
    return new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
  }
  return nf.format(n);
}

export function inr(n: number): string {
  if (!Number.isFinite(n)) return '₹0';
  const sign = n < 0 ? '-' : '';
  return `${sign}₹${nf.format(Math.abs(n))}`;
}

/** ₹1.2 L / ₹3.5 Cr style for big numbers */
export function inrCompact(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  const trim = (v: number) => String(Number(v.toFixed(2)));
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7)} Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)} L`;
  return inr(n);
}

export function parseNumber(v: string): number {
  const n = Number(String(v).replace(/[₹,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export function fmtDuration(sec: number): string {
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtDate(ts: number | string | undefined): string {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function words(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
