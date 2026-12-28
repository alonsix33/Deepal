import type { Charge, FuelUp, OdometerLog, Service, Vehicle } from "@/types";

/**
 * Proyección del próximo servicio.
 *
 * Modelo: ritmo = km recientes ÷ días recientes, donde cada tramo entre dos
 * lecturas pesa menos cuanto más antiguo es (a los 45 días pesa la mitad).
 *
 * Por qué así (y no el promedio móvil por lectura que había antes):
 * - Un tramo de 1 día y otro de 30 ya no pesan igual: cada uno pesa por lo que duró.
 * - Dos lecturas el mismo día ya no pierden km: se toma la mayor del día.
 * - La fecha se cuenta desde la última lectura, no desde hoy: si llevas diez días
 *   sin anotar, el auto igual rodó esos diez días.
 *
 * Todas las fechas son "YYYY-MM-DD" (hora local), nunca objetos Date hacia afuera.
 */

export interface Reading {
  date: string;
  odometer: number;
}

export interface ServiceWindow {
  /** Kilometraje en que toca por km: el del servicio anterior (o la compra) + 10,000 */
  km: number;
  /** Día en que toca por tiempo: el del servicio anterior (o la compra) + los meses del plan */
  dueDate: string;
  /** Cuál de los dos llega primero */
  reason: "time" | "km";
  /** De dónde se cuenta este ciclo */
  since: { date: string; odometer: number };
  /** Desde y hasta qué km lo acepta la garantía (± margen) */
  fromKm: number;
  toKm: number;
  /** Día proyectado para cada uno; null si no hay ritmo o cae a más de 3 años */
  opens: string | null;
  target: string | null;
  closes: string | null;
  /** Rango probable del día objetivo según qué tan parejo ruedas */
  targetEarly: string | null;
  targetLate: string | null;
  /** before: aún no entras al margen · open: ya puedes ir · late: te pasaste */
  status: "before" | "open" | "late";
  done: boolean;
  /** El servicio registrado que lo cumple */
  doneBy: { id: string; date: string; odometer: number } | null;
}

export interface ServiceProjection {
  nextServiceKm: number;
  /** Odómetro del vehículo con el que se calculó (la última lectura conocida). */
  currentOdometer: number;
  /** Dónde empezó el ciclo actual: el km del servicio anterior (el real, si se hizo antes o después). */
  cycleStartKm: number;
  kmRemaining: number;
  /** km por día (se conserva el nombre por compatibilidad) */
  kmPerDayEwma: number;
  kmPerDayLow: number;
  kmPerDayHigh: number;
  /** Día proyectado en que llegas al km del próximo servicio */
  expectedDate: string | null;
  next: ServiceWindow | null;
  windows: ServiceWindow[];
  lastReading: Reading | null;
  /** Días desde la última lectura y odómetro estimado hoy */
  daysSinceReading: number;
  estimatedOdometer: number;
  /** Meses entre servicios programados */
  intervalMonths: number;
  toleranceKm: number;
  confidence: "high" | "medium" | "low" | "none";
  dataPoints: number;
  windowDays: number;
  isOverdue: boolean;
}

/** Margen de la libreta de mantenimiento: cada servicio vale 500 km antes o después. */
export const SERVICE_TOLERANCE_KM = 500;
const HALF_LIFE_DAYS = 45;
const MAX_PROJECTION_DAYS = 365 * 3;
const DAY = 86_400_000;

/** Plan confirmado por el taller (28-dic-2026): cada 10,000 km o 12 meses, lo que llegue primero. */
export const SERVICE_INTERVAL_KM = 10_000;
export const SERVICE_INTERVAL_MONTHS = 12;
const UPCOMING = 4;

/**
 * Solo el servicio programado reinicia la cuenta. Nombre exacto: el campo acepta texto
 * libre y «Rotación de llantas (10,000 km)» no puede correr el plazo de la garantía.
 */
const PLAN_NAMES = new Set([
  "servicio programado",
  // Nombres de antes del 28-dic-2026
  "primer servicio (5,000 km)", "segundo servicio (10,000 km)", "tercer servicio (20,000 km)",
  "cuarto servicio (30,000 km)", "quinto servicio (40,000 km)",
]);
export const isPlanService = (type: string) => PLAN_NAMES.has(type.trim().toLowerCase());

/** Misma fecha, `n` meses después; si el mes no tiene ese día (31, 29 feb), el último del mes. */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

const toDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
};
const fromDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

/** Una lectura por día (la mayor) y siempre creciente: descarta errores de tipeo hacia abajo. */
export function cleanReadings(raw: Reading[]): Array<{ day: number; odometer: number }> {
  const byDay = new Map<number, number>();
  for (const r of raw) {
    if (!r.date || !(r.odometer >= 0)) continue;
    const day = toDay(r.date);
    byDay.set(day, Math.max(byDay.get(day) ?? 0, r.odometer));
  }
  const out: Array<{ day: number; odometer: number }> = [];
  for (const [day, odometer] of [...byDay].sort((a, b) => a[0] - b[0])) {
    if (out.length === 0 || odometer >= out[out.length - 1].odometer) out.push({ day, odometer });
  }
  return out;
}

/** Ritmo con decaimiento: Σ(peso × km) ÷ Σ(peso × días). */
export function decayedRate(points: Array<{ day: number; odometer: number }>, halfLife = HALF_LIFE_DAYS): number {
  if (points.length < 2) return 0;
  const end = points[points.length - 1].day;
  let km = 0;
  let days = 0;
  for (let i = 1; i < points.length; i++) {
    const span = points[i].day - points[i - 1].day;
    if (span <= 0) continue;
    const age = end - (points[i].day + points[i - 1].day) / 2;
    const w = Math.pow(0.5, age / halfLife);
    km += w * (points[i].odometer - points[i - 1].odometer);
    days += w * span;
  }
  return days > 0 ? km / days : 0;
}

/** Odómetro interpolado en un día cualquiera dentro del historial. */
function odometerAt(points: Array<{ day: number; odometer: number }>, day: number): number {
  if (day <= points[0].day) return points[0].odometer;
  for (let i = 1; i < points.length; i++) {
    if (day <= points[i].day) {
      const a = points[i - 1];
      const b = points[i];
      return a.odometer + ((b.odometer - a.odometer) * (day - a.day)) / (b.day - a.day);
    }
  }
  return points[points.length - 1].odometer;
}

/** Qué tan parejo ruedas: ritmo de cada una de las últimas semanas (cuartiles). */
function weeklySpread(points: Array<{ day: number; odometer: number }>, rate: number): [number, number] {
  const end = points[points.length - 1].day;
  const weeks = Math.min(12, Math.floor((end - points[0].day) / 7));
  if (weeks < 4) return [rate * 0.75, rate * 1.25];
  const rates: number[] = [];
  for (let w = 0; w < weeks; w++) {
    rates.push((odometerAt(points, end - 7 * w) - odometerAt(points, end - 7 * (w + 1))) / 7);
  }
  rates.sort((a, b) => a - b);
  const q = (p: number) => {
    const idx = p * (rates.length - 1);
    const lo = Math.floor(idx);
    return rates[lo] + (rates[Math.ceil(idx)] - rates[lo]) * (idx - lo);
  };
  // El rango siempre contiene al ritmo central.
  return [Math.min(q(0.25), rate), Math.max(q(0.75), rate)];
}

export function computeServiceProjection(
  vehicle: Vehicle,
  charges: Charge[],
  fuelUps: FuelUp[],
  services: Service[],
  odometerLogs: OdometerLog[] = [],
  today: string = new Date().toISOString().slice(0, 10),
  months: number = SERVICE_INTERVAL_MONTHS,
  intervalKm: number = SERVICE_INTERVAL_KM
): ServiceProjection {
  const raw: Reading[] = [
    ...charges.filter((c) => (c.odometerEnd ?? 0) > 0).map((c) => ({ date: c.date, odometer: c.odometerEnd! })),
    ...fuelUps.filter((f) => f.odometer > 0).map((f) => ({ date: f.date, odometer: f.odometer })),
    ...services.filter((s) => s.odometer > 0).map((s) => ({ date: s.date, odometer: s.odometer })),
    ...odometerLogs.filter((l) => l.odometer > 0).map((l) => ({ date: l.date, odometer: l.odometer })),
  ];
  if (vehicle.purchaseDate && vehicle.odometerStart >= 0) {
    raw.push({ date: vehicle.purchaseDate, odometer: vehicle.odometerStart });
  }
  const points = cleanReadings(raw);
  const current = vehicle.currentOdometer;
  const tol = SERVICE_TOLERANCE_KM;
  const todayDay = toDay(today);

  const rate = decayedRate(points);
  const [low, high] = rate > 0 ? weeklySpread(points, rate) : [0, 0];
  const last = points.length ? points[points.length - 1] : null;
  // Si el odómetro del vehículo va por delante de la última lectura fechada, se ancla en hoy.
  const anchor = last && last.odometer >= current ? last : { day: todayDay, odometer: current };

  const dateFor = (km: number, r: number): string | null => {
    if (r <= 0) return null;
    if (km <= anchor.odometer) return fromDay(Math.min(anchor.day, todayDay));
    const days = (km - anchor.odometer) / r;
    if (days > MAX_PROJECTION_DAYS) return null;
    // Nunca una fecha pasada para algo que aún no ocurre.
    return fromDay(Math.max(todayDay, anchor.day + Math.round(days)));
  };

  // Un servicio anotado sin odómetro toma la última lectura hasta ese día.
  const kmOf = (s: Service) =>
    s.odometer > 0 ? s.odometer : points.filter((p) => p.day <= toDay(s.date)).at(-1)?.odometer ?? vehicle.odometerStart;
  const estAt = (iso: string) => Math.round(Math.max(current, anchor.odometer + rate * Math.max(0, toDay(iso) - anchor.day)));

  const makeWindow = (since: ServiceWindow["since"], doneBy: ServiceWindow["doneBy"]): ServiceWindow => {
    const km = since.odometer + intervalKm;
    const fromKm = km - tol;
    const toKm = km + tol;
    const dueDate = addMonths(since.date, months);
    const target = dateFor(km, rate);
    return {
      km, fromKm, toKm, dueDate, since,
      // Pasado el plazo en meses manda el tiempo, salvo que también se haya pasado el margen de km.
      reason: current > toKm || (today <= dueDate && (current >= km || (target !== null && target < dueDate))) ? "km" : "time",
      opens: dateFor(fromKm, rate),
      target,
      closes: dateFor(toKm, rate),
      targetEarly: dateFor(km, high),
      targetLate: dateFor(km, low),
      status: current > toKm || today > dueDate ? "late" : current >= fromKm ? "open" : "before",
      done: !!doneBy,
      doneBy,
    };
  };

  // Una fecha futura o anterior a la compra es un error de tipeo: no mueve el plazo.
  const bought = vehicle.purchaseDate.slice(0, 10);
  const plan = services.filter((s) => isPlanService(s.serviceType) && s.date.slice(0, 10) <= today && s.date.slice(0, 10) >= bought);
  const windows: ServiceWindow[] = [];
  let since = { date: bought, odometer: Math.max(0, vehicle.odometerStart) };
  for (const s of plan.sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const at = { date: s.date.slice(0, 10), odometer: kmOf(s) };
    windows.push(makeWindow(since, { id: s.id, ...at }));
    since = at;
  }
  // Los que vienen: cada uno se cuenta desde el día en que tocaría el anterior.
  for (let i = 0; i < UPCOMING; i++) {
    const w = makeWindow(since, null);
    windows.push(w);
    const day = w.reason === "km" ? w.target ?? today : w.dueDate;
    since = { date: day < today ? today : day, odometer: w.reason === "km" ? Math.max(w.km, estAt(day)) : estAt(day) };
  }

  const next = windows.find((w) => !w.done)!;
  const nextServiceKm = next.km;
  const cycleStartKm = Math.min(current, next.since.odometer);
  const daysSinceReading = last ? Math.max(0, todayDay - last.day) : 0;

  const recent60 = points.filter((p) => todayDay - p.day <= 60).length;
  const span = points.length >= 2 ? points[points.length - 1].day - points[0].day : 0;
  const confidence: ServiceProjection["confidence"] =
    rate <= 0 ? "none" : recent60 >= 5 && span >= 28 ? "high" : recent60 >= 2 && span >= 14 ? "medium" : "low";

  return {
    nextServiceKm,
    currentOdometer: current,
    cycleStartKm,
    kmRemaining: Math.max(0, nextServiceKm - current),
    kmPerDayEwma: Math.round(rate * 10) / 10,
    kmPerDayLow: Math.round(low * 10) / 10,
    kmPerDayHigh: Math.round(high * 10) / 10,
    expectedDate: next.reason === "time" ? next.dueDate : next.target,
    next,
    windows,
    lastReading: last ? { date: fromDay(last.day), odometer: last.odometer } : null,
    daysSinceReading,
    estimatedOdometer: Math.round(anchor.odometer + rate * Math.max(0, todayDay - anchor.day)),
    intervalMonths: months,
    toleranceKm: tol,
    confidence,
    dataPoints: points.length,
    windowDays: span,
    isOverdue: next.status === "late",
  };
}
