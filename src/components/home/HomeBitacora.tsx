"use client";

import { useMemo } from "react";
import { Fit, TopBar } from "@/components/ui/kit";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { kmSince, odometerSeries, spentSince } from "@/lib/insights";
import { localDate, longDate, num, soles, toISODate } from "@/lib/format";
import { serviceCycle } from "@/lib/serviceWhen";
import { Latest, QuickActions, SavedSpentTiles, ServiceRow, appointmentInfo, type Car } from "./shared";

function Mark({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="whitespace-nowrap"
      style={{
        backgroundImage: "linear-gradient(transparent 58%, var(--accent) 58%, var(--accent) 92%, transparent 92%)",
      }}
    >
      {children}
    </span>
  );
}

/**
 * Idea 2 · "Bitácora". El dato principal es una frase, no un tablero:
 * qué pasó esta semana y qué viene. Tipografía grande y mucho aire.
 */
export function HomeBitacora({ car, onOdometer }: { car: Car; onOdometer: () => void }) {
  const { vehicle, charges, fuelUps, services, odometerLogs, projection, today } = car;

  const week = useMemo(() => {
    const from = localDate(today);
    from.setDate(from.getDate() - 7);
    const fromISO = toISODate(from);
    const series = odometerSeries(vehicle, charges, fuelUps, services, odometerLogs);
    return {
      km: kmSince(series, fromISO),
      spent: spentSince(fromISO, charges, fuelUps, services),
      count: charges.filter((c) => c.date >= fromISO).length,
    };
  }, [vehicle, charges, fuelUps, services, odometerLogs, today]);

  const a = appointmentInfo(car);
  const cycle = serviceCycle(car.projection, car.today);

  return (
    <main className="screen safe-top" style={{ paddingBottom: "var(--nav-space)" }}>
      <TopBar label={longDate(car.today)} />

      <section style={{ paddingBlock: "var(--gap-block)" }}>
        <h1 className="display" style={{ fontSize: "clamp(32px, 9.6vw, 40px)", lineHeight: 1.12, letterSpacing: "-0.035em", textWrap: "balance" }}>
          {week.km != null && week.km > 0 ? (
            <>
              En 7 días rodaste <Mark>{num(week.km)} km</Mark>{" "}
              {week.spent > 0 ? (
                <>y pagaste <Mark>{soles(week.spent)}</Mark>.</>
              ) : (
                <>sin gastar <Mark>un sol</Mark>.</>
              )}
            </>
          ) : week.spent > 0 ? (
            <>Esta semana pagaste <Mark>{soles(week.spent)}</Mark> en {week.count === 1 ? "una carga" : "cargas"}.</>
          ) : (
            <>Semana tranquila: <Mark>nada nuevo</Mark> que anotar.</>
          )}
        </h1>
        <p className="t-body mt-4 text-muted" style={{ fontSize: 17, textWrap: "pretty" }}>
          {projection.isOverdue
            ? "Ya te toca el servicio."
            : `Para el servicio: ${(cycle?.left ?? "").toLowerCase()}`}
          {!projection.isOverdue && (a ? `; la cita es en ${a.days} ${a.days === 1 ? "día" : "días"}.` : ".")}
        </p>
      </section>

      <QuickActions />

      <button type="button" onClick={onOdometer} className="card pressable flex items-center justify-between gap-4 text-left">
        <span className="kv min-w-0">
          <span className="t-label block">Odómetro</span>
          <Fit className="n-md">
            <RollingNumber text={num(vehicle.currentOdometer)} />
            <span className="n-unit ml-1.5 text-muted">km</span>
          </Fit>
        </span>
        <span className="flex h-11 shrink-0 items-center rounded-full bg-bg px-4 text-sm font-semibold">Actualizar</span>
      </button>

      <ServiceRow car={car} />
      <SavedSpentTiles car={car} />
      <Latest car={car} count={4} />
    </main>
  );
}
