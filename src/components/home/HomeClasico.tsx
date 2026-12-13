"use client";

import { LightningIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { Fit, ProjectionBar, TopBar } from "@/components/ui/kit";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { daysBetween, num, longDate } from "@/lib/format";
import { Latest, QuickActions, SavedSpentTiles, serviceSentence, type Car } from "./shared";

/** Home B del handoff: "Estado del auto". */
export function HomeClasico({ car, onOdometer }: { car: Car; onOdometer: () => void }) {
  const { vehicle, projection } = car;
  const sinceCharge = car.lastChargeDate ? daysBetween(car.lastChargeDate, car.today) : null;
  return (
    <main style={{ paddingBottom: "var(--nav-space)" }}>
      <section
        className="on-brand safe-top bg-brand text-white"
        style={{ borderRadius: "0 0 40px 40px", paddingInline: "var(--gutter)", paddingBottom: "var(--pad-hero)" }}
      >
        <TopBar onBrand label={longDate(car.today)} />
        <button
          type="button"
          onClick={onOdometer}
          className="mt-8 block w-full text-left"
          aria-label={`Odómetro: ${num(vehicle.currentOdometer)} kilómetros. Toca para actualizar`}
        >
          <span className="t-body flex items-center gap-2" style={{ color: "var(--tint)" }}>
            Odómetro <PencilSimpleIcon size={15} weight="bold" className="opacity-70" />
          </span>
          <Fit className="n-hero mt-2">
            <RollingNumber text={num(vehicle.currentOdometer)} />
            <span className="n-md ml-2 text-accent">km</span>
          </Fit>
        </button>
        <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5">
          <span className="flex h-8 shrink-0 items-center rounded-full bg-brand-dark px-3.5 text-sm font-medium">
            {projection.kmPerDayEwma > 0 ? `Ritmo: ${num(projection.kmPerDayEwma, 1)} km al día` : "Ritmo: aún sin datos"}
          </span>
          {sinceCharge != null && (
            <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-brand-dark px-3.5 text-sm font-medium">
              <LightningIcon size={15} weight="fill" className="text-accent" />
              {sinceCharge === 0 ? "Cargaste hoy" : `Última carga: hace ${sinceCharge} ${sinceCharge === 1 ? "día" : "días"}`}
            </span>
          )}
        </div>
        <div className="mt-7">
          <QuickActions onBrand />
        </div>
      </section>

      <div className="screen" style={{ paddingTop: "var(--gutter)" }}>
        <Link href="/maintenance" className="card pressable block">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="t-heading">Próximo servicio</h2>
            <span className="t-label">a los {num(projection.nextServiceKm)} km</span>
          </div>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="n-lg">{num(projection.kmRemaining)}</span>
            <span className="n-unit text-muted">km por rodar</span>
          </p>
          <div className="mt-4">
            <ProjectionBar from={projection.cycleStartKm} done={vehicle.currentOdometer} total={projection.nextServiceKm} label="Avance hacia el próximo servicio" />
          </div>
          <p className="t-label mt-4">{serviceSentence(car)} La parte rayada es proyección.</p>
        </Link>
        <SavedSpentTiles car={car} />
        <Latest car={car} />
      </div>
    </main>
  );
}
