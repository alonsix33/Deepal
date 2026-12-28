import type { ServiceAppointment } from "@/types";
import type { ServiceProjection, ServiceWindow } from "@/lib/serviceProjection";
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

/** Criterio nuestro, no del taller: con más de un mes de anticipación el aviso pasa a ámbar. */
const EARLY_DAYS = 30;
/** Desde cuándo conviene ir separando la cita */
const SOON_DAYS = 45;

/** El plazo en meses llega antes que los km: la fecha es fija, no una proyección. */
function timeAdvice(
  p: ServiceProjection, w: ServiceWindow, base: Pick<ServiceAdvice, "soon" | "suggestedDate" | "appointmentHint" | "kmAtAppointment" | "appointmentDays">,
  appt: ServiceAppointment | null, today: string, staleNote: string
): ServiceAdvice {
  const left = daysBetween(today, w.dueDate);
  const plural = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
  const due = dayLong(w.dueDate, today);
  const kmAt = (days: number) => Math.round(p.estimatedOdometer + p.kmPerDayEwma * Math.max(0, days));
  // Los talleres no atienden domingo: se sugiere el sábado anterior.
  const sunday = new Date(`${w.dueDate}T12:00:00Z`).getUTCDay() === 0;
  const suggested = sunday && left > 0 ? addDays(w.dueDate, -1) : w.dueDate;
  const b = { ...base, soon: left <= SOON_DAYS || w.status !== "before", suggestedDate: left < 0 ? today : suggested };

  if (appt) {
    const days = daysBetween(today, appt.date);
    const headline = `Cita ${days === 0 ? "hoy" : days === 1 ? "mañana" : `el ${longDate(appt.date)}`}${appt.time ? `, ${appt.time}` : ""}`;
    const km = kmAt(days);
    const at = { ...b, headline, kmAtAppointment: p.kmPerDayEwma > 0 ? km : null };
    const before = daysBetween(appt.date, w.dueDate);
    if (before < 0) {
      return {
        ...at, tone: left < 0 ? "danger" : "warn", brief: `${plural(-before)} después de tu fecha límite`,
        detail: `Los ${p.intervalMonths} meses se cumplen el ${due}.${days === 0 ? " Es lo más pronto posible: ve hoy." : left < 0 ? " Conviene adelantarla lo antes posible." : " Adelántala para no pasarte."}`,
      };
    }
    if (before > EARLY_DAYS && km < w.fromKm) {
      return {
        ...at, tone: "warn", brief: "Puede ser muy pronto: confirma con el taller",
        detail: `Irías ${plural(before)} antes de cumplir los ${p.intervalMonths} meses y con unos ${num(km)} km. Pregunta si ya te lo hacen.`,
      };
    }
    return {
      ...at, tone: "ok", brief: before === 0 ? "Justo en tu fecha" : `${plural(before)} antes de tu fecha límite`,
      // Cuántos días antes lo aceptan no está en el papel: se dice.
      detail: `Llegas a tiempo: los ${p.intervalMonths} meses se cumplen el ${due}.${before > 0 && km < w.fromKm ? " Al agendar, confirma que te lo hacen antes de esa fecha." : ""}`,
    };
  }
  if (left < 0) {
    return {
      ...b, tone: "danger", headline: "Agenda el servicio cuanto antes",
      brief: `Te tocaba el ${dayShort(w.dueDate, today)}`,
      detail: `Los ${p.intervalMonths} meses se cumplieron el ${due}, hace ${plural(-left)}.`,
      appointmentHint: "Mejor cuanto antes",
    };
  }
  const reach = p.kmPerDayEwma > 0 && kmAt(left) < w.km ? ` A tu ritmo llegarías con unos ${num(Math.floor(kmAt(left) / 100) * 100)} km, antes de los ${num(w.km)}.` : "";
  const detail = `Te toca por tiempo: cumples ${p.intervalMonths} meses el ${due}.${reach}${staleNote}`;
  return {
    ...b, detail, brief: left === 0 ? `Hoy cumples los ${p.intervalMonths} meses` : `Te toca el ${dayShort(w.dueDate, today)}`,
    tone: left <= 7 ? "warn" : b.soon ? "info" : "ok",
    headline: left === 0 ? "Te toca hoy" : left <= 7 ? `${left === 1 ? "Falta 1 día" : `Faltan ${left} días`} para tu servicio` : b.soon ? "Ya puedes agendar tu cita" : `Vas bien: faltan ${left} días`,
    appointmentHint: b.soon ? `A más tardar el ${due}` : base.appointmentHint,
  };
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
  const a = adviceFor(p, appt, today);
  const w = p.next;
  const left = w ? daysBetween(today, w.dueDate) : null;
  // Mandan los km, pero el plazo en meses también está cerca: se nombra.
  if (w?.reason === "km" && left != null && left >= 0 && left <= SOON_DAYS && a.tone !== "danger" && !a.detail.includes("meses")) {
    return { ...a, detail: `${a.detail} Tope: cumples ${p.intervalMonths} meses el ${dayLong(w.dueDate, today)}.` };
  }
  return a;
}

function adviceFor(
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

  if (w.reason === "time") return timeAdvice(p, w, base, active ? appt! : null, today, staleNote);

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
      const limit = w.closes && w.closes < w.dueDate ? w.closes : w.dueDate;
      return {
        ...at, headline, tone: "danger", brief: `Llegarías con ${num(km)} km: pasado el margen`,
        detail: `Llegarías con unos ${num(km)} km, pasado el margen (${range}).${
          days === 0 ? " Es lo más pronto posible: ve hoy."
          : limit <= today ? " Conviene adelantarla lo antes posible."
          : limit === w.dueDate ? ` Además, los ${p.intervalMonths} meses se cumplen el ${dayMonth(limit, today)}: adelántala a más tardar a ese día.`
          : ` Conviene adelantarla antes del ${dayMonth(limit, today)}.`}`,
      };
    }
    // Dentro por km, pero después de cumplirse los meses.
    if (appt!.date > w.dueDate) return timeAdvice(p, w, base, appt!, today, staleNote);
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
