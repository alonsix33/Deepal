import { compactDate, daysBetween, fullDate } from "@/lib/format";

/**
 * Cómo decir una fecha proyectada del servicio. Dos reglas, medidas con el
 * backtest de las lecturas reales del auto (mayo–diciembre 2026):
 *
 * 1. Antes de entrar al margen (`whenFor`): mientras más lejos, menos exacta.
 *    ≤7 días el día (±3 días, 86 %); 8–14 la quincena (80 %); 15–45 dos
 *    quincenas (78 %); más lejos, dos meses (58 %).
 * 2. Dentro del margen (`exactFor`): siempre el día, para poder planificar la
 *    cita, con un margen de error según los km que faltan. Cada margen se
 *    cumplió al menos 3 de cada 4 veces: ≤150 km ±3 días (80 %), 150–300
 *    ±1 semana (74–79 %), 300–500 ±2 semanas (79–80 %), 500–750 ±3 semanas
 *    (78–85 %). Con más de 750 km ningún margen corto se sostiene.
 *
 * `quality` es la confianza de la proyección (lecturas recientes): con pocas
 * lecturas los márgenes del backtest no aplican y la etiqueta baja.
 */
export type Quality = "high" | "medium" | "low" | "none";
export type WhenTier = "day" | "half" | "twoHalves" | "months";

export interface When {
  tier: WhenTier;
  /** Para una fila: "sáb 26 dic", "Entre marzo y abril" */
  short: string;
  /** Para una frase: "el sábado 26 de diciembre", "entre marzo y abril" */
  phrase: string;
  /** Etiqueta bajo la fecha */
  label: string;
  /** La fecha es firme: se resalta */
  strong: boolean;
}

const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
const ABR = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const nom = (k: number) => MES[((k % 12) + 12) % 12];
const abr = (k: number) => ABR[((k % 12) + 12) % 12];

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

const LOW_LABEL = "Aproximada · pocas lecturas";

export function whenFor(date: string, today: string, quality: Quality = "high"): When {
  const p = Math.max(0, daysBetween(today, date));
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1, d = +date.slice(8, 10);
  const mi = y * 12 + m;
  const low = quality === "low" || quality === "none";
  const cap = (label: string, strong: boolean) =>
    low ? { label: LOW_LABEL, strong: false } : quality === "medium" && strong ? { label: "Confianza media", strong: false } : { label, strong };

  if (p <= 7) {
    return { tier: "day", short: dayShort(date, today), phrase: `el ${dayLong(date, today)}`, ...cap("Confianza alta", true) };
  }
  if (p <= 14) {
    const second = d > 15;
    return {
      tier: "half",
      short: `${second ? "2.ª" : "1.ª"} quincena de ${nom(mi)}`,
      phrase: `la ${second ? "segunda" : "primera"} quincena de ${nom(mi)}`,
      ...cap("Confianza media", false),
    };
  }
  if (p <= 45) {
    if (d > 15) return { tier: "twoHalves", short: `En ${nom(mi)}`, phrase: `en ${nom(mi)}`, ...cap("Confianza media", false) };
    return {
      tier: "twoHalves",
      short: `Mediados ${abr(mi - 1)} – mediados ${abr(mi)}`,
      phrase: `entre mediados de ${nom(mi - 1)} y mediados de ${nom(mi)}`,
      ...cap("Confianza media", false),
    };
  }
  // Muy lejos (más de 10 meses y en otro año) va el año: "entre noviembre y diciembre de 2028".
  const year = p > NEAR_DAYS && y !== +today.slice(0, 4) ? ` de ${y}` : "";
  const range = `${nom(mi - 1)} y ${nom(mi)}${year}`;
  return { tier: "months", short: `Entre ${range}`, phrase: `entre ${range}`, ...cap("Estimada", false) };
}

export function exactFor(date: string, kmAway: number, today: string, quality: Quality = "high"): When {
  const base = { tier: "day" as const, short: dayShort(date, today), phrase: `el ${dayLong(date, today)}` };
  if (quality === "low" || quality === "none") return { ...base, label: LOW_LABEL, strong: false };
  let label =
    kmAway <= 150 ? "Confianza alta · ±3 días"
    : kmAway <= 300 ? "Confianza media · ±1 semana"
    : kmAway <= 500 ? "Estimada · ±2 semanas"
    : kmAway <= 750 ? "Estimada · ±3 semanas"
    : "Aproximada";
  // Con lecturas medianas no se promete «alta».
  if (quality === "medium" && kmAway <= 150) label = "Confianza media · ±1 semana";
  return { ...base, label, strong: quality === "high" && kmAway <= 150 };
}
