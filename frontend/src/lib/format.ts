const number = new Intl.NumberFormat('es-PE');
const decimal = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

export const integer = (value?: number | null): string =>
  value === undefined || value === null || !Number.isFinite(value) ? '—' : number.format(value);

export const quantity = (value?: number | null): string =>
  value === undefined || value === null || !Number.isFinite(value) ? '—' : decimal.format(value);

export function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' :
    date.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
}

export function percent(value: number): string {
  return `${(value * 100).toFixed(1)} %`;
}

export function duration(ms?: number): string {
  if (ms === undefined) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms.toFixed(0)} ms`;
}
