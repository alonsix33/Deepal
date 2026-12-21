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
import { ServiceSkeleton } from "@/components/ui/skeletons";
import { serviceAdvice } from "@/lib/serviceAdvice";
import {
  Button, Card, Field, IconCircle, Pill, ProjectionBar, Row, Screen, SectionTitle, Sheet,
  buttonClass, type Tone,
} from "@/components/ui/kit";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { longDate, num, shortDate, soles } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { dayLong, dayShort, exactFor, whenFor } from "@/lib/serviceWhen";
import { toast } from "@/lib/toast";
import type { ServiceAppointment } from "@/types";

export default function ServicePage() {
  const { vehicle, services, settings, projection: proj, totals, today, loading } = useCar();
  const updateSettings = useStore((s) => s.updateSettings);
  const [apptOpen, setApptOpen] = useState(false);

  const appt = settings.serviceAppointment ?? null;
  const advice = serviceAdvice(proj, appt, today);
  const apptActive = advice.appointmentDays != null;
  const next = proj.next;
  const current = vehicle.currentOdometer;
  const sorted = [...services].sort((a, b) => (a.date < b.date ? 1 : -1));
  const stale = proj.daysSinceReading >= 7 && proj.kmPerDayEwma > 0;

  // Qué sugerir para la cita: dentro del margen, el día ideal; antes, solo si ya se sabe la quincena.
  const suggested = next?.status === "before" && advice.suggestedDate && advice.soon
    ? whenFor(advice.suggestedDate, today, proj.confidence)
    : null;
  const apptHint =
    suggested?.tier === "day" ? `Sugerida: ${suggested.phrase.replace(/^el /, "")}`
    : suggested?.tier === "half" ? `Sugerida: la ${suggested.short}`
    : next?.status === "open" && next.target && current < next.km
      ? `Sugerida: ${dayLong(next.target, today)}, cuando llegas a los ${num(next.km)} km`
      : next?.status === "open" && next.closes
        ? `Cualquier día hasta el ${dayLong(next.closes, today)}`
        : "Anota fecha, hora y taller para tenerla a la vista";

  if (loading) return <ServiceSkeleton />;

  return (
    <Screen title="Servicio">
      {/* ── Hero ── */}
      <section className="on-brand card-brand" style={{ borderRadius: "var(--r-hero)", padding: "var(--pad-hero)" }}>
        <p className="text-[15px]" style={{ color: "var(--tint)" }}>
          Servicio de los {num(proj.nextServiceKm)} km
        </p>
        <p className="mt-1.5 flex items-baseline gap-2">
          <RollingNumber text={num(proj.kmRemaining)} className="n-xl" />
          <span className="display text-xl text-accent">km por rodar</span>
        </p>
        <div className="mt-5">
          <ProjectionBar onBrand from={proj.cycleStartKm} done={current} total={proj.nextServiceKm} label="Avance hacia el próximo servicio" />
        </div>
        <div className="mt-2.5 flex justify-between text-sm" style={{ color: "var(--tint)" }}>
          <span>{num(current)} km</span>
          <span>{num(proj.nextServiceKm)} km</span>
        </div>
        <p className="t-body mt-5 font-semibold">{advice.headline}</p>
        {advice.detail && <p className="t-body mt-1.5" style={{ color: "var(--tint)" }}>{advice.detail}</p>}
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
          subtitle={apptHint}
        />
      )}

      {/* ── Cuándo ir ── */}
      {next && proj.confidence !== "none" && next.target && (
        <Card>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="t-heading">Cuándo ir</h2>
            <span className="t-label">Servicio de {num(next.km)} km</span>
          </div>
          <ol className="mt-5 flex flex-col">
            {(
              [
                ["Desde", next.fromKm, next.opens, current >= next.fromKm],
                ["Ideal", next.km, next.target, current >= next.km],
                ["Hasta", next.toKm, next.closes, current >= next.toKm],
              ] as const
            ).map(([label, km, date, reached], i) => (
              <li key={label} className={`flex items-center gap-4 py-3 ${i > 0 ? "border-t border-track" : ""}`}>
                <span className="shrink-0 whitespace-nowrap">
                  <span className="t-label block">{label}</span>
                  <span className="block text-[15px] font-semibold">{num(km)} km</span>
                </span>
                {(() => {
                  // Dentro del margen, siempre el día; antes, con la exactitud que da la distancia.
                  const when = reached || !date
                    ? null
                    : current >= next.fromKm
                      ? exactFor(date, km - current, today, proj.confidence)
                      : whenFor(date, today, proj.confidence);
                  const big = i === 1 && (!when || when.tier === "day");
                  return (
                    <span className="min-w-0 flex-1 text-right">
                      <span
                        className={`block first-letter:uppercase ${big ? "n-sm" : i === 1 ? "text-[17px] font-semibold leading-snug" : "text-[17px] font-medium leading-snug"}`}
                      >
                        {reached ? "Ya llegaste" : when ? when.short : "A más de 3 años"}
                      </span>
                      {when && (
                        <span className={`t-label mt-0.5 block ${when.strong ? "text-ink" : ""}`}>{when.label}</span>
                      )}
                    </span>
                  );
                })()}
              </li>
            ))}
          </ol>
          <p className="t-caption mt-4">
            A {num(proj.kmPerDayEwma, 1)} km al día, con {proj.dataPoints} lecturas. Mientras más cerca, más exacta la
            fecha: al entrar al margen te doy el día, con su margen de error. Margen del servicio: ±{num(proj.toleranceKm)} km.
          </p>
          {stale && (
            <p className="t-caption mt-2 font-semibold text-ink">
              Tu última lectura es de hace {proj.daysSinceReading} días; hoy irías por unos {num(proj.estimatedOdometer)} km.
              Actualiza el odómetro para afinar la fecha.
            </p>
          )}
        </Card>
      )}

      {/* ── Plan ── */}
      <SectionTitle>Plan de servicios</SectionTitle>
      <div className="list">
        {proj.windows.slice(0, 5).map((w) => {
          const isNext = w.km === next?.km;
          const tone: Tone = w.done ? "ok" : isNext && w.status === "late" ? "danger" : isNext ? "warn" : "info";
          const label = w.done
            ? "Hecho"
            : isNext && w.status === "late"
              ? "Atrasado"
              : isNext && w.status === "open"
                ? "Ya puedes"
                : isNext
                  ? "Próximo"
                  : "Después";
          return (
            <Row
              key={w.km}
              href={w.doneBy ? `/maintenance/${w.doneBy.id}/edit` : undefined}
              icon={
                <IconCircle tone={tone}>
                  {w.done ? <CheckCircleIcon size={24} weight="fill" /> : <WrenchIcon size={24} weight="fill" />}
                </IconCircle>
              }
              title={`Servicio de ${num(w.km)} km`}
              subtitle={
                w.doneBy
                  ? [shortDate(w.doneBy.date, "0000"), w.doneBy.odometer > 0 && `${num(w.doneBy.odometer)} km`]
                      .filter(Boolean)
                      .join(" · ")
                  : current >= w.km
                    ? `Pasaste por ${num(current - w.km)} km`
                    : w.target
                      ? current >= w.fromKm
                        ? dayShort(w.target, today)
                        : whenFor(w.target, today).short
                      : `Faltan ${num(w.km - current)} km`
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
              subtitle={[shortDate(s.date, today), s.odometer > 0 && `${num(s.odometer)} km`, s.provider].filter(Boolean).join(" · ")}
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
        key={`${appt?.date ?? ""}|${advice.suggestedDate ?? ""}`}
        suggested={advice.suggestedDate}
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
  suggested,
}: {
  open: boolean;
  onClose: () => void;
  value: ServiceAppointment | null;
  onSave: (v: ServiceAppointment | null) => void;
  suggested: string | null;
}) {
  // Sin cita previa, arranca en la fecha recomendada por la proyección.
  const [date, setDate] = useState(value?.date ?? suggested ?? todayLocalISO());
  const [time, setTime] = useState(value?.time ?? "09:00");
  const [place, setPlace] = useState(value?.place ?? "");

  return (
    <Sheet open={open} onClose={onClose} title="Cita en el taller">
      <div className="flex flex-col gap-3">
        <div className="flex gap-3">
          <Field kind="date" label="Fecha" value={date} onChange={setDate} />
          <Field kind="time" label="Hora" value={time} onChange={setTime} />
        </div>
        <Field label="Taller" value={place} onChange={setPlace} placeholder="Opcional" />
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
