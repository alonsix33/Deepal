import type { ServiceAppointment } from "@/types";
import type { ServiceProjection } from "@/lib/serviceProjection";
import { dayMonth, daysBetween, longDate, mondayOf, num } from "@/lib/format";
import { addDays, dayLong, dayShort, serviceView, whenFor } from "@/lib/serviceWhen";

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
  /** Subtítulo de «Agendar la cita» cuando aún no hay cita */
  appointmentHint: string;
  /** Con cita: km con los que llegarías */
  kmAtAppointment: number | null;
  appointmentDays: number | null;
}

const DEFAULT_HINT = "Anota fecha, hora y taller para tenerla a la vista";

/**
 * Convierte la proyección en una recomendación. La garantía acepta el servicio
 * dentro de un margen (± km fijos), así que la pregunta útil no es
 * "¿cuándo llego a 5,000?" sino "¿entre qué días puedo ir?". Las fechas salen
 * de `serviceView`, la misma vista que dibuja la tarjeta «Cuándo ir».
 */
export function serviceAdvice(
  p: ServiceProjection,
  appt: ServiceAppointment | null | undefined,
  today: string
): ServiceAdvice {
  const w = p.next;
  const v = serviceView(p, today);
  const days = appt ? daysBetween(today, appt.date) : null;
  const active = appt != null && days != null && days >= 0;
  const untilOpen = w?.opens ? daysBetween(today, w.opens) : null;
  // Con el estimado dentro del margen, opens ya es hoy: entra por untilOpen.
  const soon = !!w && (w.status !== "before" || (untilOpen != null && untilOpen <= 45));
  const base = {
    soon, suggestedDate: w?.target ?? null, appointmentHint: DEFAULT_HINT,
    kmAtAppointment: null, appointmentDays: active ? days : null,
  };

  if (!w || !v) return { ...base, headline: "Sin servicios pendientes", brief: "", detail: "", tone: "ok" };
  const range = `${num(w.fromKm)} a ${num(w.toKm)} km`;
  // Lectura vieja, o el margen solo se cruza por el estimado: se dice por qué.
  const staleNote = v.stale || (v.inside && !v.insideConfirmed && v.age > 0)
    ? ` Tu última lectura es de hace ${v.age} ${v.age === 1 ? "día" : "días"}; hoy irías por unos ${num(p.estimatedOdometer)} km. Anota el odómetro para afinarlo.`
    : "";
  // Día seguro, inclusive: «a más tardar el …».
  const safe = v.safeBy;
  const safeIsPast = safe != null && safe <= today;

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
        detail: `Llegarías con unos ${num(km)} km, pasado el margen (${range}).${
          days === 0 ? " Es lo más pronto posible: ve hoy."
          : w.closes ? w.closes <= today ? " Conviene adelantarla lo antes posible." : ` Conviene adelantarla antes del ${dayMonth(w.closes, today)}.`
          : ""}`,
      };
    }
    // Dentro por km al ritmo de hoy, pero después del día seguro: si aceleras, los 5,500 llegan antes.
    // El día seguro nunca es anterior a hoy, así que una cita para hoy no cae aquí.
    if (safe && appt!.date > safe) {
      return {
        ...at, headline, tone: "warn", brief: `Llegarías con ${num(km)} km: puede quedar tarde`,
        detail: `A tu ritmo llegarías con unos ${num(km)} km, pero los ${num(w.toKm)} km pueden adelantarse. Para ir seguro, muévela ${safeIsPast ? "lo antes posible" : `a más tardar al ${dayLong(safe, today)}`}.`,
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
  // La lectura no lo confirma, pero al ritmo de siempre ya habrías pasado el margen.
  if (v.probablyLate) {
    return {
      ...base, suggestedDate: today, tone: "danger",
      headline: "Quizás ya pasaste el margen",
      brief: `Irías por unos ${num(p.estimatedOdometer)} km: anota el odómetro`,
      detail: `Tu última lectura es de hace ${v.age} días; al ritmo de siempre irías por unos ${num(p.estimatedOdometer)} km, pasado el margen (${range}). Anota el odómetro y agenda cuanto antes.`,
      appointmentHint: "Anota el odómetro y agenda cuanto antes",
    };
  }
  if (v.inside) {
    const headline = v.insideConfirmed ? "Ya puedes ir al servicio" : "Quizás ya puedes ir al servicio";
    const ideal = v.rows[1];
    const hasta = v.rows[2];
    const closesPart = hasta.state === "date" && hasta.when
      ? safe
        ? safeIsPast
          ? ` Los ${num(w.toKm)} km llegan pronto: ve cuanto antes.`
          : ideal.state === "date" && safe === w.target
            ? ` Para ir seguro, no lo dejes para después de ese día.`
            : ` Para ir seguro, a más tardar el ${dayLong(safe, today)}.`
        : ` Pasarías los ${num(w.toKm)} km ${hasta.when.phrase}.`
      : "";
    if (ideal.state === "date" && ideal.when) {
      return {
        ...base, tone: "ok", headline,
        brief: `Lo ideal: ${ideal.when.strong ? "" : "hacia el "}${ideal.when.short}`,
        detail: `Llegas a los ${num(w.km)} km ${ideal.when.phrase}.${closesPart}${staleNote}`,
        appointmentHint: `Sugerida: ${ideal.when.short}`,
      };
    }
    // Ya pasaste (o probablemente pasaste) el ideal: lo que importa es hasta cuándo.
    return {
      ...base, tone: safeIsPast ? "warn" : "ok", headline,
      // Se prellena con holgura (a mitad de camino), no en el límite del aviso.
      suggestedDate: safe && !safeIsPast ? addDays(today, Math.floor(daysBetween(today, safe) / 2)) : today,
      brief: safe
        ? safeIsPast ? "Ve cuanto antes" : `Ve a más tardar el ${dayShort(safe, today)}`
        : hasta.state === "date" && hasta.when ? `Los ${num(w.toKm)} km, ${hasta.when.phrase}` : `Dentro del margen de los ${num(w.km)} km`,
      detail: `Estás dentro del margen (${range}).${closesPart}${staleNote}`,
      appointmentHint: safe
        ? safeIsPast ? "Mejor cuanto antes" : `A más tardar el ${dayLong(safe, today)}`
        : DEFAULT_HINT,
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
  const t = whenFor(w.target, today, p.confidence, v.age);
  // Falta mucho: no tiene sentido pedir que agende con meses de anticipación.
  if (!soon) {
    return {
      ...base, tone: "ok",
      headline: `Vas bien: faltan ${num(p.kmRemaining)} km`,
      brief: `Próximo servicio ${t.phrase}`,
      detail: `Llegas a los ${num(w.km)} km ${t.phrase}. Cuando pases los ${num(w.fromKm)} km te doy el día.${staleNote}`,
    };
  }
  // Ya toca moverse pero aún no entras al margen: la fecha va con la exactitud que da la distancia.
  if (t.tier === "months" || t.tier === "twoHalves") {
    return {
      ...base, tone: "info",
      headline: "Ya puedes ir viendo tu cita",
      brief: `Llegas a los ${num(w.km)} km ${t.phrase}`,
      detail: `Llegas a los ${num(w.km)} km ${t.phrase}. Cuando pases los ${num(w.fromKm)} km te doy el día.${staleNote}`,
    };
  }
  const monday = mondayOf(w.target);
  return {
    ...base, tone: "info",
    brief: `Llegas a los ${num(w.km)} km ${t.phrase}`,
    headline: t.tier === "half"
      ? `Agenda para la ${t.short}`
      : monday <= today ? "Agenda para esta semana" : `Agenda para la semana del ${dayMonth(monday, today)}`,
    detail: `Llegas a los ${num(w.km)} km ${t.phrase}.${w.opens ? ` Puedes ir desde el ${dayMonth(w.opens, today)}.` : ""}${staleNote}`,
    appointmentHint: t.tier === "half" ? `Sugerida: la ${t.short}` : `Sugerida: ${t.short}`,
  };
}
