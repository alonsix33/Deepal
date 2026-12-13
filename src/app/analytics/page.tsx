"use client";

import { useMemo } from "react";
import { ChartBarIcon, HouseIcon, LeafIcon } from "@phosphor-icons/react";
import { useCar } from "@/lib/useCar";
import { StatsSkeleton } from "@/components/ui/skeletons";
import { computeMonthlySavings } from "@/lib/metrics";
import { chargePlaces, monthlySpend, odometerSeries, weeklyKm } from "@/lib/insights";
import { Card, EmptyState, Fit, Money, Pill, Screen, SectionTitle } from "@/components/ui/kit";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { LineChart, MonthBars, PlaceBars, StackBar } from "@/components/charts/charts";
import { num, soles } from "@/lib/format";

export default function StatsPage() {
  const car = useCar();
  const { vehicle, charges, fuelUps, services, odometerLogs, settings, totals, eco, projection, hasData, loading } = car;

  const weeks = useMemo(
    () => weeklyKm(odometerSeries(vehicle, charges, fuelUps, services, odometerLogs), 6),
    [vehicle, charges, fuelUps, services, odometerLogs]
  );
  const months = useMemo(() => monthlySpend(charges, fuelUps, services), [charges, fuelUps, services]);
  const savings = useMemo(() => computeMonthlySavings(charges, fuelUps, settings), [charges, fuelUps, settings]);
  const places = useMemo(() => chargePlaces(charges).slice(0, 5), [charges]);
  const realPerKwh = totals.kwh > 0 ? (totals.energy + totals.parking) / totals.kwh : 0;

  if (loading) return <StatsSkeleton />;

  if (!hasData) {
    return (
      <Screen title="Stats">
        <EmptyState
          icon={<ChartBarIcon size={30} weight="fill" />}
          title="Aún no hay nada que contar"
          body="Con tu primera carga empiezo a calcular cuánto te cuesta cada kilómetro."
        />
      </Screen>
    );
  }

  return (
    <Screen title="Stats">
      {/* ── Costo por km ── */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="kv min-w-0">
            <p className="t-label">Costo por km</p>
            <Fit className="n-lg">
              <RollingNumber text={soles(totals.costPerKm)} />
            </Fit>
          </div>
          <Pill tone={eco.savedVsGasolinePEN >= 0 ? "ok" : "danger"}>
            {eco.savedVsGasolinePEN >= 0 ? "Ahorro est." : "Sobrecosto est."} {soles(Math.abs(eco.savedVsGasolinePEN), 0)}
          </Pill>
        </div>
        <p className="t-caption mt-2">
          {soles(totals.running)} en energía, estacionamiento y gasolina ÷ {num(totals.kmDriven)} km
        </p>
        <div className="mt-6">
          <StackBar values={{ energy: totals.energy, fuel: totals.fuel, parking: totals.parking, service: totals.service }} />
        </div>
        <div className="mt-5 flex items-baseline justify-between border-t border-track pt-4">
          <span className="t-label">{totals.service > 0 ? "Total con servicio" : "Total"}</span>
          <span className="n-sm">{soles(totals.total)}</span>
        </div>
      </Card>

      {/* ── Ritmo ── */}
      {weeks.length >= 3 && (
        <Card>
          <div className="kv">
            <p className="t-label">Ritmo</p>
            <p className="flex items-baseline gap-2">
              <span className="n-md">{num(projection.kmPerDayEwma, 1)}</span>
              <span className="n-unit text-muted">km al día</span>
            </p>
          </div>
          <div className="mt-5">
            <LineChart
              points={weeks.map((w) => ({ label: w.label, value: Math.round(w.km) }))}
              projected={
                projection.kmPerDayEwma > 0
                  ? { label: "Próxima semana", value: Math.round(projection.kmPerDayEwma * 7) }
                  : undefined
              }
              format={(v) => `${num(v)} km`}
            />
          </div>
          <p className="t-caption mt-4">Km por semana. El último punto es proyección.</p>
        </Card>
      )}

      {/* ── Por mes ── */}
      {months.length > 0 && (
        <section className="section">
          <SectionTitle>Gasto por mes</SectionTitle>
          <Card>
            <MonthBars months={months} />
          </Card>
        </section>
      )}

      {/* ── Ahorro ── */}
      {savings.length >= 2 && (
        <section className="section">
          <SectionTitle>Ahorro acumulado</SectionTitle>
          <Card>
            <LineChart
              points={savings.slice(-7).map((s) => ({ label: s.month.split(" ")[0].replace(".", ""), value: Math.round(s.cumulativeSavings) }))}
              format={(v) => soles(v, 0)}
            />
            <p className="t-caption mt-4">
              Frente a un SUV de {num(settings.gasolineRefConsumptionL100km, 1)} L/100 km con gasolina a{" "}
              {soles(eco.effectiveGasolinePricePEN * 3.785411784)} el galón.
            </p>
          </Card>
        </section>
      )}

      {/* ── Electricidad ── */}
      <section className="section">
        <SectionTitle>Tu electricidad</SectionTitle>
        <div className="card card-tint on-tint flex items-center justify-between gap-4">
          <div className="kv min-w-0">
            <p className="t-label">En casa pagas</p>
            <p className="flex items-baseline gap-2 text-ink">
              <span className="n-md">{soles(settings.electricityRateKwh, 4)}</span>
              <span className="n-unit">por kWh</span>
            </p>
          </div>
          <HouseIcon size={32} weight="fill" className="shrink-0 text-ink" />
        </div>
        <div className="cluster">
          <Card className="kv min-w-0 flex-1">
            <p className="t-label">Costo real por kWh</p>
            <Money value={realPerKwh} className="n-sm" />
            <p className="t-caption">con estacionamiento incluido</p>
          </Card>
          <Card className="kv min-w-0 flex-1">
            <p className="t-label">Energía cargada</p>
            <Fit className="n-sm">{num(totals.kwh, 1)} <span className="text-[15px]">kWh</span></Fit>
            <p className="t-caption">en {num(charges.length)} cargas</p>
          </Card>
        </div>
      </section>

      {places.length > 0 && (
        <section className="section">
          <SectionTitle>Dónde cargas</SectionTitle>
          <Card>
            <PlaceBars
              rows={places.map((p) => ({
                name: p.name,
                value: p.kwh,
                note: `${num(p.kwh, 0)} kWh · ${p.count} ${p.count === 1 ? "vez" : "veces"}`,
              }))}
            />
          </Card>
        </section>
      )}

      <section className="section">
        <SectionTitle>Huella</SectionTitle>
        <Card className="flex items-center gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ok-bg text-ok-fg">
            <LeafIcon size={24} weight="fill" />
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">{num(eco.co2AvoidedKg)} kg de CO₂ evitados</p>
            <p className="t-caption">
              Lo que absorben {num(eco.equivalentTrees, 1)} árboles en un año
            </p>
          </div>
        </Card>
      </section>
    </Screen>
  );
}
