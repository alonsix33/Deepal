import type { ServiceAppointment } from "@/types";
import type { ServiceProjection } from "@/lib/serviceProjection";
import { dayMonth, daysBetween, longDate, mondayOf, num } from "@/lib/format";
import { dayLong, dayShort, whenFor } from "@/lib/serviceWhen";

export interface ServiceAdvice {
  /** Una línea: qué hacer */
  headline: string;
  /** Versión de una línea para Inicio */
  brief: string;
  /** Una o dos frases de contexto */
  detail: string;
  tone: "ok" | "warn" | "danger" | "info";
  /** Ya toca moverse: dentro del margen, pasado, o a menos de 45 días de entrar */
  soon: boolean;
  /** Fecha sugerida para la cita (prellenar el formulario) */
  suggestedDate: string | null;
  /** Con cita: km con los que llegarías */
  kmAtAppointment: number | null;
  appointmentDays: number | null;
}

/**
 * Convierte la proyección en una recomendación. La garantía acepta el servicio
 * dentro de un margen (± km fijos), así que la pregunta útil no es
 * "¿cuándo llego a 5,000?" sino "¿entre qué días puedo ir?".
 */
export function serviceAdvice(
  p: ServiceProjection,
  appt: ServiceAppointment | null | undefined,
  today: string
): ServiceAdvice {
  const w = p.next;
  const days = appt ? daysBetween(today, appt.date) : null;
  const active = appt != null && days != null && days >= 0;
  const untilOpen = w?.opens ? daysBetween(today, w.opens) : null;
  const soon = !!w && (w.status !== "before" || (untilOpen != null && untilOpen <= 45));
  const base = { soon, suggestedDate: w?.target ?? null, kmAtAppointment: null, appointmentDays: active ? days : null };

  if (!w) return { ...base, headline: "Sin servicios pendientes", brief: "", detail: "", tone: "ok" };
  const range = `${num(w.fromKm)} a ${num(w.toKm)} km`;

  if (active) {
    const when = days === 0 ? "hoy" : days === 1 ? "mañana" : `el ${longDate(appt!.date)}`;
    const headline = `Cita ${when}${appt!.time ? `, ${appt!.time}` : ""}`;
    if (p.kmPerDayEwma <= 0) {
      return { ...base, headline, brief: appt!.place ?? "", detail: appt!.place ?? "", tone: "info" };
    }
    const km = Math.round(p.estimatedOdometer + p.kmPerDayEwma * days!);
    const at = { ...base, kmAtAppointment: km };
    if (km < w.fromKm) {
      return {
        ...at, headline, tone: "warn", brief: `Llegarías con ${num(km)} km: antes del margen`,
        detail: `Llegarías con unos ${num(km)} km, antes del margen (${range}).${w.opens ? ` Entras al margen hacia el ${dayMonth(w.opens, today)}.` : ""}`,
      };
    }
    if (km > w.toKm) {
      return {
        ...at, headline, tone: "danger", brief: `Llegarías con ${num(km)} km: pasado el margen`,
        detail: `Llegarías con unos ${num(km)} km, pasado el margen (${range}).${w.closes ? ` Conviene adelantarla antes del ${dayMonth(w.closes, today)}.` : ""}`,
      };
    }
    return { ...at, headline, tone: "ok", brief: `Llegarías con ${num(km)} km: dentro del margen`, detail: `Llegarías con unos ${num(km)} km, dentro del margen (${range}).` };
  }

  if (w.status === "late") {
    return {
      ...base, suggestedDate: today, tone: "danger",
      headline: "Agenda el servicio cuanto antes",
      brief: `Pasaste el margen de los ${num(w.km)} km`,
      detail: `Vas ${num(Math.max(0, p.estimatedOdometer - w.toKm))} km por encima del margen (${range}).`,
    };
  }
  if (w.status === "open") {
    const beforeIdeal = !!w.target && p.kmRemaining > 0;
    return {
      ...base, tone: "ok",
      headline: "Ya puedes ir al servicio",
      // Dentro del margen ya se da el día: lo ideal mientras no llegues a los km; después, hasta cuándo.
      brief: beforeIdeal
        ? `Lo ideal: ${dayShort(w.target!, today)}`
        : w.closes ? `Tienes hasta el ${dayShort(w.closes, today)}` : `Dentro del margen de los ${num(w.km)} km`,
      detail: beforeIdeal
        ? `Llegas a los ${num(w.km)} km el ${dayLong(w.target!, today)}${w.closes ? `; pasarías los ${num(w.toKm)} hacia el ${dayLong(w.closes, today)}` : ""}.`
        : w.closes
          ? `Estás dentro del margen (${range}). Pasarías los ${num(w.toKm)} hacia el ${dayLong(w.closes, today)}.`
          : `Estás dentro del margen (${range}).`,
    };
  }
  if (!w.target) {
    return {
      ...base, tone: "info",
      headline: `Faltan ${num(p.kmRemaining)} km`,
      brief: "Faltan lecturas para proyectar la fecha",
      detail: "Con un par de lecturas más del odómetro te digo qué día llegas.",
    };
  }
  // Falta mucho: no tiene sentido pedir que agende con meses de anticipación.
  if (!soon) {
    return {
      ...base, tone: "ok",
      headline: `Vas bien: faltan ${num(p.kmRemaining)} km`,
      brief: `Próximo servicio ${whenFor(w.target, today).phrase}`,
      detail: `Llegas a los ${num(w.km)} km ${whenFor(w.target, today).phrase}. Cuando pases los ${num(w.fromKm)} km te doy el día.`,
    };
  }
  // Ya toca moverse pero aún no entras al margen: la fecha va con la exactitud que da la distancia.
  const t = whenFor(w.target, today);
  if (t.tier === "months" || t.tier === "twoHalves") {
    return {
      ...base, tone: "info",
      headline: "Ya puedes ir viendo tu cita",
      brief: `Llegas a los ${num(w.km)} km ${t.phrase}`,
      detail: `Llegas a los ${num(w.km)} km ${t.phrase}. Cuando pases los ${num(w.fromKm)} km te doy el día.`,
    };
  }
  const monday = mondayOf(w.target);
  return {
    ...base, tone: "info",
    brief: `Llegas a los ${num(w.km)} km ${t.phrase}`,
    headline: monday <= today ? "Agenda para esta semana" : `Agenda para la semana del ${dayMonth(monday, today)}`,
    detail: `Llegas a los ${num(w.km)} km ${t.phrase}.${w.opens ? ` Puedes ir desde el ${dayMonth(w.opens, today)}.` : ""}`,
  };
}
