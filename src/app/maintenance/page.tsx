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
import { longDate, monthName, num, shortDate, soles } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { dayShort, rowText, serviceCycle, serviceView } from "@/lib/serviceWhen";
import { toast } from "@/lib/toast";
import type { ServiceAppointment } from "@/types";

const ORDINALS = ["Primer", "Segundo", "Tercer", "Cuarto", "Quinto", "Sexto", "Séptimo", "Octavo", "Noveno", "Décimo"];
const ordinal = (n: number) => ORDINALS[n - 1] ?? `${n}.º`;
const monthYear = (iso: string) => `${monthName(+iso.slice(5, 7))} de ${iso.slice(0, 4)}`;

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

  // Lo mismo que el aviso: filas, día seguro y si la lectura está vieja.
  const view = serviceView(proj, today);
  const cycle = serviceCycle(proj, today);
  const byTime = next?.reason === "time";
  const byKm = view?.rows[1];
  // Los hechos más recientes, el que toca y los que siguen.
  const planFrom = Math.max(0, proj.windows.findIndex((w) => !w.done) - 2);
  const plan = proj.windows.slice(planFrom, planFrom + 5);

  if (loading) return <ServiceSkeleton />;

  return (
    <Screen title="Servicio">
      {/* ── Hero ── */}
      <section className="on-brand card-brand" style={{ borderRadius: "var(--r-hero)", padding: "var(--pad-hero)" }}>
        <p className="text-[15px]" style={{ color: "var(--tint)" }}>
          {cycle?.reason === "time" ? `Próximo servicio · ${proj.intervalMonths} meses` : `Próximo servicio · ${num(proj.nextServiceKm)} km`}
        </p>
        <p className="mt-1.5 flex items-baseline gap-2">
          <RollingNumber text={cycle?.amount ?? "0"} className="n-xl" />
          <span className="display text-xl text-accent">{cycle?.unit}</span>
        </p>
        <div className="mt-5">
          <ProjectionBar onBrand done={(cycle?.done ?? 0) * 100} total={100} label="Avance hacia el próximo servicio" />
        </div>
        <div className="mt-2.5 flex justify-between text-sm" style={{ color: "var(--tint)" }}>
          <span>{cycle?.start}{cycle?.reason === "km" ? " km" : ""}</span>
          <span>{cycle?.end}{cycle?.reason === "km" ? " km" : ""}</span>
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
          subtitle={advice.appointmentHint}
        />
      )}

      {/* ── Cuándo ir ── */}
      {next && view && (byTime || (proj.confidence !== "none" && next.target)) && (
        <Card>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="t-heading">Cuándo ir</h2>
            <span className="t-label">{byTime ? "Lo que llegue primero" : `Garantía: ${num(next.fromKm)} – ${num(next.toKm)} km`}</span>
          </div>
          <ol className="mt-5 flex flex-col">
            {/* El plazo en meses: fecha fija. Va primero cuando manda y al final, como tope, cuando mandan los km. */}
            <li className={`flex items-center gap-4 py-3 ${byTime ? "" : "order-last border-t border-track"}`}>
              <span className="shrink-0 whitespace-nowrap">
                <span className="t-label block">{byTime ? "Por tiempo" : "Tope por tiempo"}</span>
                <span className="block text-[15px] font-semibold">{proj.intervalMonths} meses</span>
              </span>
              <span className="min-w-0 flex-1 text-right">
                <span className={`block first-letter:uppercase ${byTime ? "n-sm" : "text-[17px] font-medium leading-snug"}`}>{dayShort(next.dueDate, today)}</span>
                <span className={`t-label mt-0.5 block ${byTime ? "text-ink" : ""}`}>Fecha fija</span>
              </span>
            </li>
            {byTime && byKm && (
              <li className="flex items-center gap-4 border-t border-track py-3">
                <span className="shrink-0 whitespace-nowrap">
                  <span className="t-label block">Por kilómetros</span>
                  <span className="block text-[15px] font-semibold">{num(next.km)} km</span>
                </span>
                <span className="min-w-0 flex-1 text-right">
                  <span className="block text-[17px] font-medium leading-snug first-letter:uppercase">
                    {rowText(byKm, proj.kmPerDayEwma > 0)}
                  </span>
                  {byKm.when && <span className="t-label mt-0.5 block">{byKm.when.label}</span>}
                </span>
              </li>
            )}
            {!byTime && view.rows.map(({ name, km, state, when }, i) => {
              // La fila Ideal se agranda cuando dice un día.
              const big = i === 1 && (state !== "date" || when?.tier === "day");
              return (
                <li key={name} className={`flex items-center gap-4 py-3 ${i > 0 ? "border-t border-track" : ""}`}>
                  <span className="shrink-0 whitespace-nowrap">
                    <span className="t-label block">{name}</span>
                    <span className="block text-[15px] font-semibold">{num(km)} km</span>
                  </span>
                  <span className="min-w-0 flex-1 text-right">
                    <span
                      className={`block first-letter:uppercase ${big ? "n-sm" : i === 1 ? "text-[17px] font-semibold leading-snug" : "text-[17px] font-medium leading-snug"}`}
                    >
                      {rowText({ state, when }, proj.kmPerDayEwma > 0)}
                    </span>
                    {state === "probable" && <span className="t-label mt-0.5 block">Anota el odómetro</span>}
                    {state === "date" && when && (
                      <span className={`t-label mt-0.5 block ${when.strong ? "text-ink" : ""}`}>{when.label}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="t-caption mt-4">
            A {num(proj.kmPerDayEwma, 1)} km al día, con {proj.dataPoints} lecturas.
            {!byTime && view.rows.some((r) => r.when?.marginDays != null) ? " El ± es cuánto suele moverse la fecha, según tus lecturas." : ""}
          </p>
          {/* Si el aviso de arriba ya lo dice, no se repite. */}
          {view.stale && !advice.detail.includes("Tu última lectura") && (
            <p className="t-caption mt-2 font-semibold text-ink">
              Tu última lectura es de hace {view.age} días; hoy irías por unos {num(proj.estimatedOdometer)} km.
              Actualiza el odómetro para afinar la fecha.
            </p>
          )}
        </Card>
      )}

      {/* ── Plan ── */}
      <SectionTitle>Plan de servicios</SectionTitle>
      <div className="list">
        {plan.map((w, i) => {
          const isNext = w === next;
          // Con lectura vieja el estimado puede haber pasado el margen aunque la lectura no.
          const late = isNext && (w.status === "late" || !!view?.probablyLate);
          const tone: Tone = w.done ? "ok" : late ? "danger" : isNext ? "warn" : "info";
          const label = w.done
            ? "Hecho"
            : late
              ? w.status === "late" ? "Atrasado" : "Revisa"
              : isNext && w.status === "open"
                ? "Ya puedes"
                : isNext
                  ? "Próximo"
                  : "Después";
          return (
            <Row
              key={`${w.since.date}-${w.km}`}
              href={w.doneBy ? `/maintenance/${w.doneBy.id}/edit` : undefined}
              icon={
                <IconCircle tone={tone}>
                  {w.done ? <CheckCircleIcon size={24} weight="fill" /> : <WrenchIcon size={24} weight="fill" />}
                </IconCircle>
              }
              title={`${ordinal(planFrom + i + 1)} servicio`}
              subtitle={
                w.doneBy
                  ? [shortDate(w.doneBy.date, "0000"), w.doneBy.odometer > 0 && `${num(w.doneBy.odometer)} km`]
                      .filter(Boolean)
                      .join(" · ")
                  : !isNext
                    // Dependen de cuándo hagas el anterior: solo el mes.
                    ? `Hacia ${monthYear(w.reason === "km" ? w.target ?? w.dueDate : w.dueDate)}`
                    : byTime
                      ? `${dayShort(w.dueDate, today)} · por tiempo`
                      : current >= w.km
                        ? `Llegaste a los ${num(w.km)} km`
                        : byKm?.when
                          ? `${num(w.km)} km · ${byKm.when.compact}`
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
