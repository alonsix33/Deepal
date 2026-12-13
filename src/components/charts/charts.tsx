"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { monthHeading, monthShort, num, soles } from "@/lib/format";
import type { MonthSpend } from "@/lib/insights";

export const SERIES = [
  { key: "energy", label: "Energía", color: "var(--series-energy)" },
  { key: "fuel", label: "Gasolina", color: "var(--series-fuel)" },
  { key: "parking", label: "Estacionamiento", color: "var(--series-parking)" },
  { key: "service", label: "Servicio", color: "var(--series-service)" },
] as const;
type SeriesKey = (typeof SERIES)[number]["key"];

/** Barra apilada cuyas partes suman exactamente el total mostrado. */
export function StackBar({ values }: { values: Record<SeriesKey, number> }) {
  const parts = SERIES.filter((s) => values[s.key] > 0);
  const total = parts.reduce((s, p) => s + values[p.key], 0);
  return (
    <div>
      <div className="flex h-5 gap-1" role="img" aria-label="Reparto del gasto">
        {parts.map((p, i) => (
          <motion.span
            key={p.key}
            className="rounded-full"
            style={{ background: p.color, flexBasis: 0, minWidth: 10 }}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: values[p.key] }}
            transition={{ duration: 0.9, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
        {parts.length === 0 && <span className="flex-1 rounded-full bg-track" />}
      </div>
      <dl className="mt-5 flex flex-col gap-3">
        {(parts.length ? parts : SERIES).map((s) => (
          <div key={s.key} className="flex items-baseline gap-2">
            <dt className="t-body flex flex-1 items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              {s.label}
            </dt>
            <dd className="t-label w-11 text-right">
              {total > 0 ? `${Math.round((values[s.key] / total) * 100)} %` : "—"}
            </dd>
            <dd className="min-w-[92px] shrink-0 text-right text-[15px] font-semibold whitespace-nowrap">{soles(values[s.key])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Línea recta con puntos; el último tramo puede ser proyección (punteado). */
export function LineChart({
  points,
  projected,
  format = (v) => num(v),
}: {
  points: Array<{ label: string; value: number }>;
  projected?: { label: string; value: number };
  format?: (v: number) => string;
}) {
  const all = projected ? [...points, projected] : points;
  const [active, setActive] = useState<number | null>(null);
  const W = 320;
  const H = 132;
  const padX = 12;
  const padY = 14;
  const max = Math.max(...all.map((p) => p.value), 1);
  const lo = Math.min(...all.map((p) => p.value));
  const min = Math.max(0, lo - (max - lo) * 0.35);
  const x = (i: number) => padX + (i * (W - padX * 2)) / Math.max(1, all.length - 1);
  const y = (v: number) => padY + (1 - (v - min) / (max - min || 1)) * (H - padY * 2);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.value)}`).join(" ");
  const shown = active ?? all.length - 1;

  return (
    <div>
      <p className="t-caption mb-2 text-right" aria-live="polite">
        {all[shown].label}: <strong className="text-ink">{format(all[shown].value)}</strong>
        {projected && shown === all.length - 1 ? " (proyección)" : ""}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full touch-pan-y select-none"
        role="img"
        aria-label="Gráfico de línea"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const rel = ((e.clientX - r.left) / r.width) * W;
          setActive(Math.round(Math.min(all.length - 1, Math.max(0, ((rel - padX) / (W - padX * 2)) * (all.length - 1)))));
        }}
        onPointerLeave={() => setActive(null)}
      >
        <line x1={padX} x2={W - padX} y1={H - padY} y2={H - padY} stroke="var(--track)" strokeWidth="1" />
        <path
          d={path}
          fill="none"
          stroke="var(--brand)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          style={{ animation: "draw 1.2s cubic-bezier(0.22,1,0.36,1) both", ["--len" as string]: 1 }}
        />
        {projected && points.length > 0 && (
          <line
            x1={x(points.length - 1)}
            y1={y(points[points.length - 1].value)}
            x2={x(all.length - 1)}
            y2={y(projected.value)}
            stroke="var(--brand)"
            strokeWidth="2.5"
            strokeDasharray="3 6"
            strokeLinecap="round"
          />
        )}
        {all.map((p, i) => {
          const proj = projected && i === all.length - 1;
          return (
            <circle
              key={i}
              cx={x(i)}
              cy={y(p.value)}
              r={i === shown ? 6.5 : 4.5}
              fill={proj ? "var(--accent)" : "#fff"}
              stroke={proj ? "var(--ink)" : "var(--brand)"}
              strokeWidth="2.5"
              style={{ transition: "r .15s ease" }}
            />
          );
        })}
      </svg>
      <div className="mt-2 flex justify-between px-1">
        {all.map((p, i) => (
          <span
            key={i}
            className="text-[12px]"
            style={{
              fontWeight: i === shown ? 600 : 400,
              color: i === shown ? "var(--ink)" : "var(--muted)",
              visibility: i === shown || i === 0 || i === all.length - 1 || all.length <= 5 ? "visible" : "hidden",
            }}
          >
            {projected && i === all.length - 1 ? "Proyección" : p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Columnas apiladas por mes; tocar una muestra su detalle. */
export function MonthBars({ months }: { months: MonthSpend[] }) {
  const visible = months.slice(-8);
  const [sel, setSel] = useState(visible.length - 1);
  const max = Math.max(...visible.map((m) => m.total), 1);
  const m = visible[Math.min(sel, visible.length - 1)];
  if (!m) return null;

  return (
    <div>
      <div className="flex h-36 items-end gap-2">
        {visible.map((mo, i) => (
          <button
            key={mo.key}
            type="button"
            aria-pressed={i === sel}
            aria-label={`${monthShort(parseInt(mo.key.slice(5), 10))}: ${soles(mo.total)}`}
            onClick={() => setSel(i)}
            className="flex h-full min-w-0 flex-1 flex-col justify-end gap-0.5"
            style={{ opacity: i === sel ? 1 : 0.42, transition: "opacity .2s ease" }}
          >
            {SERIES.map((s) =>
              mo[s.key] > 0 ? (
                <motion.span
                  key={s.key}
                  className="w-full rounded-md"
                  style={{ background: s.color, minHeight: 3 }}
                  initial={{ height: 0 }}
                  animate={{ height: `${(mo[s.key] / max) * 100}%` }}
                  transition={{ duration: 0.7, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                />
              ) : null
            )}
            {mo.total === 0 && <span className="h-[3px] w-full rounded-md bg-track" />}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {visible.map((mo, i) => (
          <span
            key={mo.key}
            className="min-w-0 flex-1 text-center text-[12px]"
            style={{ color: i === sel ? "var(--ink)" : "var(--muted)", fontWeight: i === sel ? 600 : 400 }}
          >
            {monthShort(parseInt(mo.key.slice(5), 10))}
          </span>
        ))}
      </div>
      <dl className="mt-5 flex flex-col gap-3 border-t border-track pt-5">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="t-heading first-letter:uppercase">{monthHeading(m.key)}</dt>
          <dd className="n-sm">{soles(m.total)}</dd>
        </div>
        {SERIES.filter((s) => m[s.key] > 0).map((s) => (
          <div key={s.key} className="flex items-baseline justify-between gap-2">
            <dt className="t-body flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
              {s.label}
            </dt>
            <dd className="text-[15px] font-semibold">{soles(m[s.key])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Barras horizontales con etiqueta directa. */
export function PlaceBars({ rows }: { rows: Array<{ name: string; value: number; note: string }> }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="flex flex-col gap-4">
      {rows.map((r, i) => (
        <div key={r.name}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[15px] font-medium">{r.name}</span>
            <span className="t-caption shrink-0">{r.note}</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-bg">
            <motion.div
              className="h-full rounded-full bg-brand"
              initial={{ width: 0 }}
              animate={{ width: `${(r.value / max) * 100}%` }}
              transition={{ duration: 0.8, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
