"use client";

import Link from "next/link";
import { CalendarCheckIcon, CaretRightIcon, GasPumpIcon, PlusIcon, WrenchIcon } from "@phosphor-icons/react";
import { useCar } from "@/lib/useCar";
import { IconCircle, Money, Row, SectionTitle, buttonClass, cx } from "@/components/ui/kit";
import { RecordRow, mergeRecords } from "@/components/RecordRow";
import { daysBetween, longDate, monthYear, num, soles } from "@/lib/format";

export type Car = ReturnType<typeof useCar>;

/** La acción principal siempre a un toque, igual en todos los Inicios. */
export function QuickActions({ onBrand = false }: { onBrand?: boolean }) {
  return (
    <div className="cluster">
      <Link href="/charges/new" className={cx(buttonClass("primary", "md"), "flex-1")}>
        <PlusIcon size={22} weight="bold" />
        Registrar carga
      </Link>
      <Link
        href="/fuel/new"
        aria-label="Registrar gasolina"
        className={cx(
          "pressable flex h-14 w-14 shrink-0 items-center justify-center rounded-full",
          onBrand ? "bg-brand-dark text-white" : "bg-brand text-white"
        )}
      >
        <GasPumpIcon size={24} />
      </Link>
    </div>
  );
}

export function appointmentInfo(car: Car) {
  const appt = car.settings.serviceAppointment ?? null;
  const days = appt ? daysBetween(car.today, appt.date) : null;
  return appt && days != null && days >= 0 ? { appt, days } : null;
}

/** Una frase sobre el servicio: cita si existe; si no, proyección. */
export function serviceSentence(car: Car): string {
  const a = appointmentInfo(car);
  const p = car.projection;
  if (a) {
    const when = a.days === 0 ? "hoy" : a.days === 1 ? "mañana" : `el ${longDate(a.appt.date)}`;
    return `Cita ${when}${a.appt.time ? `, ${a.appt.time}` : ""}${a.appt.place ? ` en ${a.appt.place}` : ""}.`;
  }
  if (p.isOverdue) return "Ya llegaste al kilometraje del servicio. Toca agendarlo.";
  if (p.expectedDate) return `Al ritmo actual llegas hacia ${monthYear(p.expectedDate)}.`;
  return "Con un par de lecturas más del odómetro te proyecto la fecha.";
}

export function ServiceRow({ car }: { car: Car }) {
  const a = appointmentInfo(car);
  const p = car.projection;
  return (
    <Row
      href="/maintenance"
      icon={
        <IconCircle tone={p.isOverdue ? "danger" : a ? "tint" : "warn"}>
          {a ? <CalendarCheckIcon size={24} weight="fill" /> : <WrenchIcon size={24} weight="fill" />}
        </IconCircle>
      }
      title={
        p.isOverdue
          ? `Servicio de ${num(p.nextServiceKm)} km pendiente`
          : `Faltan ${num(p.kmRemaining)} km para el servicio`
      }
      subtitle={serviceSentence(car)}
      trailing={<CaretRightIcon size={16} weight="bold" className="shrink-0 text-muted" />}
    />
  );
}

export function SavedSpentTiles({ car }: { car: Car }) {
  const { eco, totals } = car;
  return (
    <div className="cluster">
      <Link href="/analytics" className="card card-tint on-tint pressable min-w-0 flex-1 kv">
        <p className="t-label">{eco.savedVsGasolinePEN >= 0 ? "Ahorraste" : "Pagaste de más"}</p>
        <Money value={Math.abs(eco.savedVsGasolinePEN)} className="n-sm text-ink" />
        <p className="t-caption">vs. SUV a gasolina, estimado</p>
      </Link>
      <Link href="/analytics" className="card pressable min-w-0 flex-1 kv">
        <p className="t-label">Gastaste</p>
        <Money value={totals.total} className="n-sm" />
        <p className="t-caption">
          {totals.kmDriven > 0 ? `${soles(totals.costPerKm)} por km` : "aún sin km"}
        </p>
      </Link>
    </div>
  );
}

export function Latest({ car, count = 3 }: { car: Car; count?: number }) {
  const recent = mergeRecords(car.charges, car.fuelUps).slice(0, count);
  if (recent.length === 0) return null;
  return (
    <section className="section">
      <SectionTitle
        trailing={
          <Link href="/charges" className="flex h-11 items-center gap-0.5 text-sm font-semibold text-tint-text">
            Ver todo <CaretRightIcon size={14} weight="bold" />
          </Link>
        }
      >
        Lo último
      </SectionTitle>
      <div className="list">
        {recent.map((item) => (
          <RecordRow key={`${item.kind}-${item.data.id}`} item={item} today={car.today} />
        ))}
      </div>
    </section>
  );
}
