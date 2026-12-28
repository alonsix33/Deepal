import { compactDate, daysBetween, fullDate, monthName, monthShort, num, shortDate } from "@/lib/format";
import type { ServiceProjection, ServiceWindow } from "@/lib/serviceProjection";

/**
 * Cómo decir las fechas del servicio. Todo sale del backtest con las lecturas
 * reales del auto (mayo–diciembre 2026); cada margen se cumplió al menos 3 de
 * cada 4 veces.
 *
 * 1. Antes de entrar al margen (`whenFor`): mientras más lejos, menos exacta.
 *    ≤7 días el día (±3 días, 86 %); 8–14 la quincena (80 %); 15–45 dos
 *    quincenas (78 %); más lejos, dos meses (58 %; 93 % desde octubre).
 * 2. Dentro del margen (`exactFor`): siempre el día, para poder planificar,
 *    con un margen que es el peor de dos medidas, ambas desde la última lectura:
 *    - por km que faltan: ≤150 ±3 días (80 %), ≤300 ±1 semana (74–79 %),
 *      ≤500 ±2 semanas (79–80 %), ≤750 ±3 semanas (78–85 %);
 *    - por días de proyección: ≤7 ±3 días (90 %), ≤15 ±1 semana (90 %),
 *      ≤25 ±2 semanas (94 %), ≤37 ±3 semanas (97 %).
 *    Más allá, ningún margen corto se sostiene: «Aproximada».
 *
 * Los días se cuentan desde la última lectura, no desde hoy: con el odómetro
 * sin anotar hace semanas, la fecha es una proyección más larga y vale menos.
 */
export type Quality = "high" | "medium" | "low" | "none";
export type WhenTier = "day" | "half" | "twoHalves" | "months";

export interface When {
  tier: WhenTier;
  /** Para una fila: "sáb 26 dic", "Entre marzo y abril" */
  short: string;
  /** Para un subtítulo angosto: "sáb 26 dic", "Mar – abr" */
  compact: string;
  /** Para una frase: "el sábado 26 de diciembre", "hacia el sábado 2 de enero", "entre marzo y abril" */
  phrase: string;
  /** Etiqueta bajo la fecha */
  label: string;
  /** La fecha es firme: se resalta y se dice sin "hacia" */
  strong: boolean;
  /** Cuántos días puede moverse (dentro del margen); null si no hay un margen que se sostenga */
  marginDays: number | null;
}

const LOW_LABEL = "Pocas lecturas";

/**
 * A menos de 10 meses un nombre de mes solo puede ser el próximo, así que el año
 * sobra aunque cambie (en diciembre, "sáb 2 ene" o "entre julio y agosto" no confunden).
 */
const NEAR_DAYS = 300;
const refFor = (date: string, today: string) => (daysBetween(today, date) <= NEAR_DAYS ? date : today);

/** "sáb 26 dic"; con año solo si está a más de 10 meses y en otro año. */
export function dayShort(date: string, today: string): string {
  return compactDate(date, refFor(date, today));
}
/** "sábado 26 de diciembre"; mismo criterio de año. */
export function dayLong(date: string, today: string): string {
  return fullDate(date, refFor(date, today));
}
/** Suma días a una fecha ISO. */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// Mes absoluto (año·12 + mes 0–11) → nombre.
const nom = (k: number) => monthName((((k % 12) + 12) % 12) + 1);
const abr = (k: number) => monthShort((((k % 12) + 12) % 12) + 1);
const yearOf = (k: number) => Math.floor(k / 12);
const halfOf = (iso: string) => (+iso.slice(0, 4) * 12 + +iso.slice(5, 7) - 1) * 2 + (+iso.slice(8, 10) > 15 ? 1 : 0);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const tierFor = (days: number): WhenTier => (days <= 7 ? "day" : days <= 14 ? "half" : days <= 45 ? "twoHalves" : "months");
const TIER_RANK: Record<WhenTier, number> = { day: 0, half: 1, twoHalves: 1, months: 2 };
const TIER_LABEL = ["Confianza alta · ±3 días", "Confianza media", "Estimada"];

/**
 * Antes del margen. El formato sale de los días que faltan desde hoy; la
 * etiqueta, de los días de proyección desde la última lectura (`age` + días).
 */
export function whenFor(date: string, today: string, quality: Quality = "high", age = 0): When {
  const p = Math.max(0, daysBetween(today, date));
  const y = +date.slice(0, 4), d = +date.slice(8, 10);
  const mi = y * 12 + +date.slice(5, 7) - 1;
  const tier = tierFor(p);
  let rank = Math.max(TIER_RANK[tier], TIER_RANK[tierFor(p + Math.max(0, age))]);
  if (quality === "medium") rank = Math.max(rank, 1);
  const low = quality === "low" || quality === "none";
  const tag = { label: low ? LOW_LABEL : TIER_LABEL[rank], strong: !low && rank === 0, marginDays: null };

  if (tier === "day") {
    const short = dayShort(date, today);
    return { tier, short, compact: short, phrase: `${tag.strong ? "el" : "hacia el"} ${dayLong(date, today)}`, ...tag };
  }
  if (tier === "half") {
    const second = d > 15;
    const short = `${second ? "2.ª" : "1.ª"} quincena de ${nom(mi)}`;
    return { tier, short, compact: short, phrase: `la ${second ? "segunda" : "primera"} quincena de ${nom(mi)}`, ...tag };
  }
  if (tier === "twoHalves") {
    if (d > 15) return { tier, short: `En ${nom(mi)}`, compact: `En ${nom(mi)}`, phrase: `en ${nom(mi)}`, ...tag };
    // La quincena anterior ya empezó: el rango va desde hoy.
    if (halfOf(today) >= halfOf(date) - 1) {
      return { tier, short: `Antes de mediados de ${abr(mi)}`, compact: `Antes de mediados de ${abr(mi)}`, phrase: `antes de mediados de ${nom(mi)}`, ...tag };
    }
    const short = `Mediados ${abr(mi - 1)} – mediados ${abr(mi)}`;
    return { tier, short, compact: short, phrase: `entre mediados de ${nom(mi - 1)} y mediados de ${nom(mi)}`, ...tag };
  }
  // Dos meses: el anterior y el del objetivo. Muy lejos y en otro año va el año.
  const withYear = p > NEAR_DAYS && y !== +today.slice(0, 4);
  const crosses = yearOf(mi - 1) !== yearOf(mi);
  const range = !withYear
    ? `${nom(mi - 1)} y ${nom(mi)}`
    : crosses
      ? `${abr(mi - 1)} ${yearOf(mi - 1)} y ${abr(mi)} ${yearOf(mi)}`
      : `${nom(mi - 1)} y ${nom(mi)} de ${y}`;
  const compact = !withYear
    ? `${cap(abr(mi - 1))} – ${abr(mi)}`
    : crosses
      ? `${cap(abr(mi - 1))} ${yearOf(mi - 1)} – ${abr(mi)} ${yearOf(mi)}`
      : `${cap(abr(mi - 1))} – ${abr(mi)} ${y}`;
  return { tier, short: `Entre ${range}`, compact, phrase: `entre ${range}`, ...tag };
}

const EXACT = [
  { label: "Confianza alta · ±3 días", margin: 3 },
  { label: "Confianza media · ±1 semana", margin: 7 },
  { label: "Estimada · ±2 semanas", margin: 14 },
  { label: "Estimada · ±3 semanas", margin: 21 },
  { label: "Aproximada · más de ±3 semanas", margin: null },
] as const;
const kmRank = (km: number) => (km <= 150 ? 0 : km <= 300 ? 1 : km <= 500 ? 2 : km <= 750 ? 3 : 4);
const dayRank = (days: number) => (days <= 7 ? 0 : days <= 15 ? 1 : days <= 25 ? 2 : days <= 37 ? 3 : 4);

/**
 * Dentro del margen: siempre el día. `kmAway` son los km desde la última
 * lectura; `age`, los días desde esa lectura.
 */
export function exactFor(date: string, kmAway: number, today: string, quality: Quality = "high", age = 0): When {
  const short = dayShort(date, today);
  const base = { tier: "day" as const, short, compact: short };
  if (quality === "low" || quality === "none") {
    return { ...base, phrase: `hacia el ${dayLong(date, today)}`, label: LOW_LABEL, strong: false, marginDays: null };
  }
  const days = Math.max(0, daysBetween(today, date)) + Math.max(0, age);
  let rank = Math.max(kmRank(kmAway), dayRank(days));
  if (quality === "medium") rank = Math.max(rank, 1);
  const { label, margin } = EXACT[rank];
  const strong = rank === 0;
  return { ...base, phrase: `${strong ? "el" : "hacia el"} ${dayLong(date, today)}`, label, strong, marginDays: margin };
}

// ── Avance del ciclo, en la unidad que manda ──

export interface ServiceCycle {
  reason: "time" | "km";
  /** 0 a 1 */
  done: number;
  /** Lo que falta (o el atraso): "52" + "días por delante" */
  amount: string;
  unit: string;
  start: string;
  end: string;
  /** Faltan menos de 100 días (o ya se pasó): el Inicio lo dice */
  near: boolean;
  /** "Faltan 52 días" o, si mandan los km, "Faltan unos 26 días" */
  left: string;
}

const NEAR_CYCLE_DAYS = 100;

export function serviceCycle(p: ServiceProjection, today: string): ServiceCycle | null {
  const w = p.next;
  if (!w) return null;
  if (w.reason === "km") {
    const over = p.currentOdometer - w.km;
    // Los km mandan porque llegan antes del plazo, así que hay fecha.
    const kmDays = Math.max(1, daysBetween(today, w.target ?? w.dueDate));
    return {
      reason: "km",
      done: Math.min(1, Math.max(0, (p.currentOdometer - w.since.odometer) / (w.km - w.since.odometer))),
      amount: num(Math.abs(over)), unit: over > 0 ? "km de más" : "km por rodar",
      start: num(w.since.odometer), end: num(w.km),
      near: over >= 0 || kmDays < NEAR_CYCLE_DAYS,
      // También en días: es una proyección, por eso «unos».
      left: over >= 0 ? "Te toca ya"
        : p.estimatedOdometer >= w.km ? "Anota el odómetro"
        : kmDays === 1 ? "Falta 1 día" : `Faltan unos ${kmDays} días`,
    };
  }
  const d = daysBetween(today, w.dueDate);
  const n = Math.abs(d);
  const dias = n === 1 ? "día" : "días";
  return {
    reason: "time",
    done: Math.min(1, Math.max(0, daysBetween(w.since.date, today) / daysBetween(w.since.date, w.dueDate))),
    amount: String(n), unit: d < 0 ? `${dias} de atraso` : `${dias} por delante`,
    start: shortDate(w.since.date, "0000"), end: shortDate(w.dueDate, "0000"),
    near: d < NEAR_CYCLE_DAYS,
    left: d < 0 ? `${n} ${dias} de atraso` : d === 0 ? "Te toca hoy" : n === 1 ? "Falta 1 día" : `Faltan ${n} días`,
  };
}

/** Qué dice la fila, con o sin fecha */
export function rowText(r: Pick<RowView, "state" | "when">, hasRate: boolean): string {
  if (r.state === "reached") return "Ya llegaste";
  if (r.state === "probable") return "Quizás ya llegaste";
  if (r.when) return r.when.short;
  return hasRate ? "A más de 3 años" : "Faltan lecturas";
}

// ── La vista completa del próximo servicio: la usan la pantalla Servicio y el aviso ──

export interface RowView {
  name: "Desde" | "Ideal" | "Hasta";
  km: number;
  /** reached: la lectura ya pasó esos km · probable: el estimado de hoy ya los pasó · far: más de 3 años */
  state: "reached" | "probable" | "date" | "far";
  when: When | null;
}

export interface ServiceView {
  window: ServiceWindow;
  /** El estimado de hoy ya pasó el «Desde»: se dan días */
  inside: boolean;
  /** La lectura real ya pasó el «Desde» (si no, entrar es solo una estimación) */
  insideConfirmed: boolean;
  /** El estimado de hoy ya pasó el «Hasta» sin que la lectura lo confirme */
  probablyLate: boolean;
  /** Días desde la última lectura con la que se proyecta */
  age: number;
  /** Lectura vieja (una semana o más) con ritmo conocido */
  stale: boolean;
  rows: [RowView, RowView, RowView];
  /**
   * Para ir seguro: a más tardar este día (inclusive). Es el 40 % del tiempo
   * proyectado hasta el «Hasta» desde la última lectura. En el backtest los 5,500 km
   * llegaron después de ese día el 95–100 % de las veces (89–100 % desde octubre,
   * cuando el ritmo subió), a cualquier distancia. Una sola proporción: el día no
   * salta al cruzar ningún km. Nunca antes de hoy ni del día ideal.
   */
  safeBy: string | null;
}

const SAFE_SHARE = 0.4;

export function serviceView(proj: ServiceProjection, today: string): ServiceView | null {
  const w = proj.next;
  if (!w) return null;
  const current = proj.currentOdometer;
  const last = proj.lastReading;
  // Se proyecta desde la última lectura, salvo que el odómetro del vehículo vaya por delante.
  const fromReading = !!last && last.odometer >= current;
  const anchorKm = fromReading ? last!.odometer : current;
  const age = fromReading ? proj.daysSinceReading : 0;
  const est = Math.max(current, proj.estimatedOdometer);
  const inside = est >= w.fromKm;
  const quality = proj.confidence;

  const row = (name: RowView["name"], km: number, date: string | null): RowView => {
    if (current >= km) return { name, km, state: "reached", when: null };
    if (est >= km) return { name, km, state: "probable", when: null };
    if (!date) return { name, km, state: "far", when: null };
    return {
      name, km, state: "date",
      when: inside ? exactFor(date, km - anchorKm, today, quality, age) : whenFor(date, today, quality, age),
    };
  };
  const rows: ServiceView["rows"] = [row("Desde", w.fromKm, w.opens), row("Ideal", w.km, w.target), row("Hasta", w.toKm, w.closes)];
  const hasta = rows[2];
  let safeBy: string | null = null;
  if (inside && hasta.state === "date" && w.closes) {
    const from = fromReading ? last!.date : today;
    const days = Math.max(0, daysBetween(from, w.closes));
    safeBy = addDays(from, Math.floor(days * SAFE_SHARE));
    if (safeBy < today) safeBy = today;
    // No se pasan los 5,500 antes de los 5,000: el día seguro no va antes del ideal.
    if (rows[1].state === "date" && w.target && safeBy < w.target) safeBy = w.target;
    // El plazo en meses también manda, y ese es fijo.
    if (safeBy > w.dueDate) safeBy = w.dueDate;
  }

  return {
    window: w,
    inside,
    insideConfirmed: current >= w.fromKm,
    // Solo por estimado: con la lectura de hoy, 5,500 justos siguen dentro del margen.
    probablyLate: w.status !== "late" && age > 0 && est >= w.toKm,
    age,
    stale: age >= 7 && proj.kmPerDayEwma > 0,
    rows,
    safeBy,
  };
}
