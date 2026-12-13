"use client";

import { PencilSimpleIcon } from "@phosphor-icons/react";
import { Fit, TopBar } from "@/components/ui/kit";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { num, soles, longDate } from "@/lib/format";
import { Latest, QuickActions, ServiceRow, type Car } from "./shared";

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className={`min-w-0 truncate ${strong ? "t-heading" : "t-body"}`}>{label}</dt>
      <span aria-hidden className="mb-1 min-w-4 flex-1 border-b-2 border-dotted border-track" />
      <dd className={`shrink-0 whitespace-nowrap ${strong ? "n-sm" : "text-[15px] font-semibold"}`}>{value}</dd>
    </div>
  );
}

/**
 * Idea 3 · "Boleta". Todo lo que el auto te ha costado, como una boleta:
 * cada línea es un monto que registraste y la suma cierra a la vista.
 * Usa solo datos registrados (montos, kWh, galones, odómetro total).
 */
export function HomeBoleta({ car, onOdometer }: { car: Car; onOdometer: () => void }) {
  const { vehicle, charges, fuelUps, totals, eco } = car;
  const per100 = totals.kmDriven > 0 ? 100 / totals.kmDriven : 0;

  return (
    <main className="screen safe-top" style={{ paddingBottom: "var(--nav-space)" }}>
      <TopBar label={longDate(car.today)} />

      <div className="kv pt-2">
        <p className="t-label">Cada kilómetro te cuesta</p>
        <Fit className="n-hero">
          <RollingNumber text={soles(totals.costPerKm)} />
        </Fit>
      </div>

      {/* La boleta */}
      <section className="relative">
        <div className="card" style={{ borderRadius: "var(--r-card) var(--r-card) 0 0", paddingBottom: 28 }}>
          <button type="button" onClick={onOdometer} className="flex w-full items-baseline justify-between gap-3 text-left">
            <span className="t-label flex items-center gap-1.5">
              Odómetro <PencilSimpleIcon size={13} weight="bold" />
            </span>
            <span className="n-sm">{num(vehicle.currentOdometer)} km</span>
          </button>

          <dl className="mt-6 flex flex-col gap-3.5 border-t-2 border-dashed border-track pt-6">
            <Line label={`Energía · ${num(totals.kwh, 0)} kWh`} value={soles(totals.energy)} />
            <Line label={`Estacionamiento · ${charges.filter((c) => c.parkingCostPEN > 0).length} veces`} value={soles(totals.parking)} />
            <Line label={`Gasolina · ${num(totals.gallons, 1)} gal`} value={soles(totals.fuel)} />
            {totals.service > 0 && <Line label="Servicio" value={soles(totals.service)} />}
          </dl>
          <dl className="mt-6 flex flex-col gap-3.5 border-t-2 border-dashed border-track pt-6">
            <Line strong label="Total" value={soles(totals.total)} />
          </dl>

          {per100 > 0 && (
            <p className="t-caption mt-6" style={{ textWrap: "pretty" }}>
              Por cada 100 km registraste {num(totals.kwh * per100, 1)} kWh
              {fuelUps.length > 0 ? ` y ${num(totals.gallons * per100, 2)} galones` : ""}.
            </p>
          )}
        </div>
        {/* borde troquelado */}
        <div
          aria-hidden
          className="h-3 w-full"
          style={{
            background:
              "radial-gradient(circle at 8px 12px, transparent 7px, var(--surface) 7.5px) top left / 16px 12px repeat-x",
            transform: "scaleY(-1)",
          }}
        />
      </section>

      {eco.savedVsGasolinePEN > 0 && (
        <p className="card card-tint on-tint t-body" style={{ textWrap: "pretty" }}>
          Un SUV a gasolina habría costado unos{" "}
          <strong className="text-ink">{soles(eco.savedVsGasolinePEN, 0)} más</strong>. Es un estimado: asume{" "}
          {num(car.settings.evConsumptionKwh100km, 1)} kWh cada 100 km.
        </p>
      )}

      <QuickActions />
      <ServiceRow car={car} />
      <Latest car={car} />
    </main>
  );
}
