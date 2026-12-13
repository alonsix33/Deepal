// Formato y fechas. Regla del proyecto: las fechas del store son "YYYY-MM-DD"
// y NUNCA se parsean con new Date(string) (en Lima eso retrocede un día).

const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function num(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "—";
  if (decimals === 0) return nf0.format(Math.round(value));
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/** Abrevia solo cuando ya no cabe leerlo de un vistazo: 125,430 → "125.4 mil". */
export function compact(value: number, decimals = 2): string {
  const a = Math.abs(value);
  if (a >= 1_000_000) return `${num(value / 1_000_000, 2)} M`;
  if (a >= 100_000) return `${num(value / 1_000, 1)} mil`;
  if (a >= 10_000) return num(value, 0);
  return num(value, decimals);
}

/** "S/ 1,671.93" */
export function soles(value: number, decimals = 2): string {
  const sign = value < 0 ? "−" : "";
  // Espacio de no separación: "S/" nunca queda en una línea y la cifra en otra.
  return `${sign}S/\u00a0${num(Math.abs(value), decimals)}`;
}

export function km(value: number): string {
  return `${num(value)} km`;
}

/** Acepta coma o punto decimal (teclado de iOS según región). */
export function parseDecimal(raw: string): number {
  const n = parseFloat(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/** Limpia lo que se escribe en un campo decimal. */
export function sanitizeDecimal(raw: string): string {
  const s = raw.replace(",", ".").replace(/[^\d.]/g, "");
  const i = s.indexOf(".");
  return i === -1 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "");
}

// ─── Fechas ───
export function ymd(date: string): { y: number; m: number; d: number } {
  return {
    y: parseInt(date.slice(0, 4), 10),
    m: parseInt(date.slice(5, 7), 10),
    d: parseInt(date.slice(8, 10), 10),
  };
}

/** Fecha local a partir de "YYYY-MM-DD" (sin pasar por UTC). */
export function localDate(date: string): Date {
  const { y, m, d } = ymd(date);
  return new Date(y, m - 1, d);
}

export function toISODate(d: Date): string {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round(
    (localDate(toISO).getTime() - localDate(fromISO).getTime()) / 86_400_000
  );
}

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const MONTHS_SHORT = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];
const WEEKDAYS = [
  "domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado",
];

export function monthName(m: number): string {
  return MONTHS[m - 1] ?? "";
}
export function monthShort(m: number): string {
  return MONTHS_SHORT[m - 1] ?? "";
}

/** "12 dic" o "12 dic 2025" si es de otro año. */
export function shortDate(date: string, todayISO: string): string {
  const { y, m, d } = ymd(date);
  const base = `${d} ${monthShort(m)}`;
  return y === ymd(todayISO).y ? base : `${base} ${y}`;
}

/** "Hoy", "Ayer", "Hace 3 días", luego fecha corta. */
export function relativeDay(date: string, todayISO: string): string {
  const diff = daysBetween(date, todayISO);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Ayer";
  if (diff > 1 && diff < 7) return `Hace ${diff} días`;
  if (diff === -1) return "Mañana";
  return shortDate(date, todayISO);
}

/** "lunes 28 de diciembre" */
export function longDate(date: string): string {
  const { m, d } = ymd(date);
  return `${WEEKDAYS[localDate(date).getDay()]} ${d} de ${monthName(m)}`;
}

/** "Diciembre 2026" para encabezados de grupo. */
export function monthHeading(yearMonth: string): string {
  const y = yearMonth.slice(0, 4);
  const name = monthName(parseInt(yearMonth.slice(5, 7), 10));
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
}

/** "9 de enero", con el año si no es el actual. */
export function dayMonth(date: string, todayISO: string): string {
  const { y, m, d } = ymd(date);
  return `${d} de ${monthName(m)}${y === ymd(todayISO).y ? "" : ` de ${y}`}`;
}

/** "sábado 9 de enero", con el año si no es el actual. */
export function fullDate(date: string, todayISO: string): string {
  return `${WEEKDAYS[localDate(date).getDay()]} ${dayMonth(date, todayISO)}`;
}

/** "lun 18 ene", con el año si no es el actual. Para filas donde la fecha no debe partirse. */
export function compactDate(date: string, todayISO: string): string {
  return `${WEEKDAYS[localDate(date).getDay()].slice(0, 3)} ${shortDate(date, todayISO)}`;
}

/** Lunes de la semana de una fecha. */
export function mondayOf(date: string): string {
  const d = localDate(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISODate(d);
}

/** Fecha que se envía a la API: mediodía UTC, inmune a la zona del servidor. */
export function apiDate(date: string): string {
  return `${date.slice(0, 10)}T12:00:00.000Z`;
}
