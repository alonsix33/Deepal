"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarCheckIcon,
  CalendarPlusIcon,
  CheckCircleIcon,
  PlusIcon,
  ReceiptIcon,
  WrenchIcon,
} from "@phosphor-icons/react";
import { useStore } from "@/store/useStore";
import { useCar } from "@/lib/useCar";
import { getAllServiceMilestones } from "@/lib/serviceProjection";
import {
  Button, Card, Field, IconCircle, Pill, ProjectionBar, Row, Screen, SectionTitle, Sheet,
  buttonClass, type Tone,
} from "@/components/ui/kit";
import { RollingNumber } from "@/components/ui/RollingNumber";
import {
  daysBetween, longDate, monthShort, monthYear, num, shortDate, soles,
} from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { toast } from "@/lib/toast";
import type { ServiceAppointment } from "@/types";

const CONFIDENCE = {
  high: "confianza alta",
  medium: "confianza media",
  low: "pocos datos",
  none: "sin datos",
} as const;

function shortMonthYear(d: Date | null): string {
  return d ? `${monthShort(d.getMonth() + 1)} ${d.getFullYear()}` : "—";
}

export default function ServicePage() {
  const { vehicle, services, settings, projection: proj, totals, today } = useCar();
  const updateSettings = useStore((s) => s.updateSettings);
  const [apptOpen, setApptOpen] = useState(false);

  const appt = settings.serviceAppointment ?? null;
  const apptDays = appt ? daysBetween(today, appt.date) : null;
  const apptActive = appt != null && apptDays != null && apptDays >= 0;
  const kmAtAppt =
    apptActive && proj.kmPerDayEwma > 0
      ? Math.round(vehicle.currentOdometer + proj.kmPerDayEwma * apptDays!)
      : null;

  const current = vehicle.currentOdometer;
  const milestones = getAllServiceMilestones(Math.max(30_000, current + 20_000));
  const isDone = (m: number) => services.some((s) => Math.abs(s.odometer - m) <= 1_500);
  const nextPending = milestones.find((m) => !isDone(m));
  const sorted = [...services].sort((a, b) => (a.date < b.date ? 1 : -1));

  // Rango entre el escenario más temprano y el más tardío
  const dates = [proj.earlyDate, proj.expectedDate, proj.lateDate]
    .filter((d): d is Date => d != null)
    .sort((a, b) => a.getTime() - b.getTime());
  const range =
    dates.length >= 2 && shortMonthYear(dates[0]) !== shortMonthYear(dates[dates.length - 1])
      ? ([dates[0], dates[dates.length - 1]] as const)
      : null;

  let heroNote: string;
  if (apptActive) {
    heroNote =
      apptDays === 0
        ? "Hoy es la cita."
        : `Tu cita es en ${apptDays} ${apptDays === 1 ? "día" : "días"}${
            kmAtAppt ? `; llegarías con unos ${num(kmAtAppt)} km.` : "."
          }`;
  } else if (proj.isOverdue) {
    heroNote = "Ya llegaste al kilometraje. Agenda la cita.";
  } else if (proj.expectedDate) {
    heroNote = `Llegas hacia ${monthYear(proj.expectedDate)} a ${num(proj.kmPerDayEwma, 1)} km al día.`;
  } else {
    heroNote = "Con más lecturas del odómetro te proyecto la fecha.";
  }

  return (
    <Screen title="Servicio">
      {/* ── Hero ── */}
      <section className="on-brand card-brand" style={{ borderRadius: "var(--r-hero)", padding: "var(--pad-hero)" }}>
        <p className="text-[15px]" style={{ color: "var(--tint)" }}>
          Próximo servicio
        </p>
        <p className="mt-1.5 flex items-baseline gap-2">
          <RollingNumber text={num(proj.kmRemaining)} className="n-xl" />
          <span className="display text-xl text-accent">km por rodar</span>
        </p>
        <div className="mt-5">
          <ProjectionBar onBrand done={current} total={proj.nextServiceKm} label="Avance hacia el próximo servicio" />
        </div>
        <div className="mt-2.5 flex justify-between text-sm" style={{ color: "var(--tint)" }}>
          <span>{num(current)} km</span>
          <span>{num(proj.nextServiceKm)} km</span>
        </div>
        <p className="t-body mt-5">{heroNote}</p>
      </section>

      {/* ── Cita ── */}
      {apptActive ? (
        <Card tone="tint" className="flex items-center gap-4">
          <CalendarCheckIcon size={32} weight="fill" className="shrink-0 text-ink" />
          <div className="min-w-0 flex-1">
            <p className="text-sm">Cita agendada</p>
            <p className="display mt-0.5 text-[22px] text-ink first-letter:uppercase">
              {longDate(appt!.date)}
            </p>
            <p className="mt-0.5 truncate text-sm">
              {[appt!.time, appt!.place].filter(Boolean).join(" · ") || "Sin hora ni lugar"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setApptOpen(true)}
            className="pressable h-11 shrink-0 rounded-full bg-surface px-4 text-sm font-semibold text-ink"
          >
            Cambiar
          </button>
        </Card>
      ) : (
        <Row
          onClick={() => setApptOpen(true)}
          icon={
            <IconCircle tone="tint">
              <CalendarPlusIcon size={24} weight="fill" />
            </IconCircle>
          }
          title="Agendar la cita"
          subtitle="Anota fecha, hora y taller para tenerla a la vista"
        />
      )}

      {/* ── Proyección ── */}
      {proj.confidence !== "none" && !proj.isOverdue && (
        <Card>
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-semibold">Cuándo llegarías</h2>
            <span className="text-sm text-muted">{CONFIDENCE[proj.confidence]}</span>
          </div>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="n-md first-letter:uppercase">{shortMonthYear(proj.expectedDate)}</span>
            <span className="t-label">a {num(proj.kmPerDayEwma, 1)} km al día</span>
          </p>
          {range && (
            <div className="mt-5">
              <div className="hatch h-5 rounded-full" />
              <div className="mt-2 flex justify-between text-sm">
                <span>{shortMonthYear(range[0])}</span>
                <span className="t-label">rango probable</span>
                <span>{shortMonthYear(range[1])}</span>
              </div>
            </div>
          )}
          <p className="t-caption mt-4">
            Calculado con {proj.dataPoints} lecturas en {num(proj.windowDays)} días. Lo rayado es proyección.
          </p>
        </Card>
      )}

      {/* ── Plan ── */}
      <SectionTitle>Plan de servicios</SectionTitle>
      <div className="flex flex-col gap-2.5">
        {milestones.slice(0, 5).map((m) => {
          const done = isDone(m);
          const isNext = m === nextPending;
          const overdue = isNext && current >= m;
          const tone: Tone = done ? "ok" : overdue ? "danger" : isNext ? "warn" : "info";
          const label = done ? "Hecho" : overdue ? "Revisar" : isNext ? "Próximo" : "Después";
          return (
            <Row
              key={m}
              icon={
                <IconCircle tone={tone}>
                  {done ? <CheckCircleIcon size={24} weight="fill" /> : <WrenchIcon size={24} weight="fill" />}
                </IconCircle>
              }
              title={`Servicio de ${num(m)} km`}
              subtitle={
                done
                  ? "Registrado"
                  : overdue
                    ? `Pasado por ${num(current - m)} km`
                    : `Faltan ${num(m - current)} km`
              }
              trailing={<Pill tone={tone}>{label}</Pill>}
            />
          );
        })}
      </div>

      {/* ── Historial ── */}
      <SectionTitle
        trailing={sorted.length > 0 ? <span className="text-sm text-muted">{soles(totals.service)}</span> : undefined}
      >
        Historial
      </SectionTitle>
      {sorted.length === 0 ? (
        <p className="rounded-3xl bg-surface px-5 py-4 text-sm text-muted">
          Todavía no registras ningún servicio. Cuando salgas del taller, anótalo con el botón de abajo.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {sorted.map((s) => (
            <Row
              key={s.id}
              href={`/maintenance/${s.id}/edit`}
              icon={
                <IconCircle tone="bg">
                  <ReceiptIcon size={24} weight="fill" />
                </IconCircle>
              }
              title={s.serviceType}
              subtitle={[shortDate(s.date, today), `${num(s.odometer)} km`, s.provider].filter(Boolean).join(" · ")}
              trailing={<span className="shrink-0 text-[15px] font-semibold">{soles(s.costPEN)}</span>}
            />
          ))}
        </div>
      )}
      <Link href="/maintenance/new" className={`${buttonClass("secondary", "md")} mt-1`}>
        <PlusIcon size={20} weight="bold" />
        Registrar servicio
      </Link>

      <AppointmentSheet
        open={apptOpen}
        onClose={() => setApptOpen(false)}
        value={appt}
        onSave={(v) => {
          updateSettings({ serviceAppointment: v });
          toast.ok(v ? "Cita guardada" : "Cita quitada");
          setApptOpen(false);
        }}
      />
    </Screen>
  );
}

function AppointmentSheet({
  open,
  onClose,
  value,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  value: ServiceAppointment | null;
  onSave: (v: ServiceAppointment | null) => void;
}) {
  const [date, setDate] = useState(value?.date ?? todayLocalISO());
  const [time, setTime] = useState(value?.time ?? "09:00");
  const [place, setPlace] = useState(value?.place ?? "");

  return (
    <Sheet open={open} onClose={onClose} title="Cita en el taller">
      <div className="flex flex-col gap-3">
        <div className="flex gap-3">
          <Field kind="date" label="Fecha" value={date} onChange={setDate} />
          <Field kind="time" label="Hora" value={time} onChange={setTime} />
        </div>
        <Field label="Taller" value={place} onChange={setPlace} placeholder="DercoCenter Surco" />
        <Button
          size="lg"
          className="mt-1 w-full"
          disabled={!date}
          onClick={() => onSave({ date, time: time || undefined, place: place.trim() || undefined })}
        >
          Guardar cita
        </Button>
        {value && (
          <Button variant="quiet" className="w-full" onClick={() => onSave(null)}>
            Quitar cita
          </Button>
        )}
      </div>
    </Sheet>
  );
}
