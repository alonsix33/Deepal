"use client";

import { PencilSimpleIcon } from "@phosphor-icons/react";
import { Fit, TopBar } from "@/components/ui/kit";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { daysBetween, num, soles, longDate } from "@/lib/format";
import { Latest, QuickActions, SavedSpentTiles, ServiceRow, type Car } from "./shared";

// Arco de 240°: de 150° a 390° (sentido horario)
const R = 132;
const CX = 160;
const CY = 156;
const START = 150;
const SWEEP = 240;

function polar(deg: number, r = R) {
  const a = (deg * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const;
}
function arc(from: number, to: number) {
  const [x1, y1] = polar(from);
  const [x2, y2] = polar(to);
  return `M ${x1} ${y1} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

/**
 * Idea 1 · "Tablero". El Inicio es un instrumento del auto: un aro (como las
 * luces de anillo del S05) que marca cuánto del ciclo de servicio llevas.
 */
export function HomeTablero({ car, onOdometer }: { car: Car; onOdometer: () => void }) {
  const { vehicle, projection, totals } = car;
  const sinceCharge = car.lastChargeDate ? daysBetween(car.lastChargeDate, car.today) : null;
  const target = projection.nextServiceKm;
  const prev = target <= 5_000 ? 0 : target <= 10_000 ? 5_000 : target - 10_000;
  const frac = Math.min(1, Math.max(0, (vehicle.currentOdometer - prev) / (target - prev)));
  const len = (SWEEP / 360) * 2 * Math.PI * R;
  const ticks = Array.from({ length: 11 }, (_, i) => START + (SWEEP * i) / 10);

  return (
    <main className="screen safe-top" style={{ paddingBottom: "var(--nav-space)" }}>
      <TopBar label={longDate(car.today)} />

      <section className="on-brand card-brand" style={{ borderRadius: "var(--r-hero)", padding: "var(--pad-hero)" }}>
        <button
          type="button"
          onClick={onOdometer}
          className="relative mx-auto block w-full max-w-[340px]"
          aria-label={`Odómetro: ${num(vehicle.currentOdometer)} kilómetros. Toca para actualizar`}
        >
          <svg viewBox="0 0 320 250" className="block w-full" aria-hidden>
            {/* lo que falta: punteado = proyección */}
            <path d={arc(START, START + SWEEP)} fill="none" stroke="var(--brand-dark)" strokeWidth="18" strokeLinecap="round" />
            <path
              d={arc(START, START + SWEEP)}
              fill="none"
              stroke="color-mix(in srgb, var(--tint) 45%, transparent)"
              strokeWidth="3"
              strokeDasharray="2 9"
              strokeLinecap="round"
            />
            {/* lo recorrido */}
            <path
              d={arc(START, START + SWEEP)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="18"
              strokeLinecap="round"
              strokeDasharray={`${len} ${len}`}
              strokeDashoffset={len * (1 - frac)}
              style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(0.22,1,0.36,1) .15s" }}
            />
            {ticks.map((t, i) => {
              const [x1, y1] = polar(t, R - 22);
              const [x2, y2] = polar(t, R - (i % 5 === 0 ? 34 : 28));
              return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--tint)" strokeOpacity={i % 5 === 0 ? 0.9 : 0.4} strokeWidth="2" strokeLinecap="round" />;
            })}
          </svg>
          <span className="absolute inset-x-0 flex flex-col items-center" style={{ top: "30%", paddingInline: "22%" }}>
            <span className="t-label flex items-center gap-1.5">
              Odómetro <PencilSimpleIcon size={13} weight="bold" />
            </span>
            <Fit className="n-xl mt-1.5 text-center">
              <RollingNumber text={num(vehicle.currentOdometer)} />
            </Fit>
            <span className="n-unit mt-1 text-accent">km</span>
          </span>
          <span className="absolute inset-x-0 bottom-0 flex justify-between px-1">
            <span className="t-caption">{num(prev)}</span>
            <span className="t-body font-semibold">
              {projection.isOverdue ? "Servicio pendiente" : `Faltan ${num(projection.kmRemaining)} km`}
            </span>
            <span className="t-caption">{num(target)}</span>
          </span>
        </button>

        <dl
          className="mt-6 grid grid-cols-3 gap-3 border-t pt-5 text-center"
          style={{ borderColor: "color-mix(in srgb, var(--tint) 22%, transparent)" }}
        >
          {[
            ["Ritmo", projection.kmPerDayEwma > 0 ? num(projection.kmPerDayEwma, 1) : "—", "km al día"],
            ["Última carga", sinceCharge == null ? "—" : sinceCharge === 0 ? "Hoy" : `${sinceCharge} d`, sinceCharge ? "atrás" : "registrada"],
            ["Cada km", totals.kmDriven > 0 ? soles(totals.costPerKm) : "—", "te cuesta"],
          ].map(([label, value, unit]) => (
            <div key={label} className="kv min-w-0">
              <dt className="t-caption">{label}</dt>
              <dd className="n-sm"><Fit>{value}</Fit></dd>
              <dd className="t-caption">{unit}</dd>
            </div>
          ))}
        </dl>
      </section>

      <QuickActions />
      <ServiceRow car={car} />
      <SavedSpentTiles car={car} />
      <Latest car={car} />
    </main>
  );
}
