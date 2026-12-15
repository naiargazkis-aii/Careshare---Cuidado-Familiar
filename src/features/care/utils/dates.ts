export const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const WEEK_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return toKey(new Date());
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1);
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Lunes, 12 de mayo" */
export function longDay(key: string): string {
  const d = fromKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** "Martes 15 de abril" */
export function longDayNoComma(key: string): string {
  return longDay(key).replace(',', '');
}

/** "12 abr", or "Hoy" / "Ayer". */
export function shortDay(key: string): string {
  const today = todayKey();
  if (key === today) return 'Hoy';
  if (key === addDays(today, -1)) return 'Ayer';
  if (key === addDays(today, 1)) return 'Mañana';
  const d = fromKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()]?.slice(0, 3)}`;
}

export function monthTitle(year: number, month: number): string {
  return `${cap(MONTHS[month] ?? '')} ${year}`;
}

/** Monday-first 6x7 grid (or 5 rows when it fits) of day keys for a month. */
export function monthGrid(year: number, month: number): string[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - lead);
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((lead + days) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return toKey(d);
  });
}

/** The Monday-first week containing a day. */
export function weekOf(key: string): string[] {
  const d = fromKey(key);
  const lead = (d.getDay() + 6) % 7;
  const monday = addDays(key, -lead);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** "08:00" → "8:00" like the design. */
export function hhmm(t: string): string {
  return t.replace(/^0(\d)/, '$1');
}

export function clockOf(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dayKeyOf(iso: string): string {
  return toKey(new Date(iso));
}

export function money(cents: number): string {
  const v = (cents / 100).toFixed(2).split('.');
  const int = (v[0] ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `$${int},${v[1] ?? '00'}`;
}

/** Chip options for a run of days, labelled "Hoy", "Mañana", "12 abr"… */
export function dayOptions(start: string, count: number, keep?: string): { value: string; label: string }[] {
  const keys = Array.from({ length: count }, (_, i) => addDays(start, i));
  if (keep && !keys.includes(keep)) keys.unshift(keep);
  return keys.map((k) => ({ value: k, label: shortDay(k) }));
}

export function isTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

/** "9" → "09:00", "930" → "09:30", "9:5" stays invalid. */
export function normaliseTime(t: string): string {
  const s = t.trim().replace('.', ':').replace('h', '');
  if (/^\d{1,2}$/.test(s)) return `${s.padStart(2, '0')}:00`;
  if (/^\d{3,4}$/.test(s)) return `${s.slice(0, -2).padStart(2, '0')}:${s.slice(-2)}`;
  if (/^\d:\d\d$/.test(s)) return `0${s}`;
  return s;
}
