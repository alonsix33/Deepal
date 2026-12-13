"use client";

import { useRef } from "react";

type Thumb = "start" | "end";

/**
 * Batería que se arrastra: dos topes (cómo llegó y cómo quedó).
 * El tramo de acento es lo que entró en esta carga.
 */
export function BatteryScrubber({
  start,
  end,
  onChange,
}: {
  start: number;
  end: number;
  onChange: (start: number, end: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useRef<Thumb | null>(null);

  const pctFromEvent = (clientX: number) => {
    const rect = ref.current!.getBoundingClientRect();
    return Math.round(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  };

  const apply = (thumb: Thumb, value: number) => {
    if (thumb === "start") onChange(Math.min(value, 99), Math.max(end, Math.min(value, 99) + 1));
    else onChange(Math.min(start, Math.max(value, 1) - 1), Math.max(value, 1));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const v = pctFromEvent(e.clientX);
    const thumb: Thumb = Math.abs(v - start) <= Math.abs(v - end) ? "start" : "end";
    active.current = thumb;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    apply(thumb, v);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (active.current) apply(active.current, pctFromEvent(e.clientX));
  };
  const onPointerUp = () => {
    active.current = null;
  };

  const onKey = (thumb: Thumb) => (e: React.KeyboardEvent) => {
    const cur = thumb === "start" ? start : end;
    const step = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") apply(thumb, cur + step);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") apply(thumb, cur - step);
    else if (e.key === "Home") apply(thumb, thumb === "start" ? 0 : start + 1);
    else if (e.key === "End") apply(thumb, thumb === "start" ? end - 1 : 100);
    else return;
    e.preventDefault();
  };

  const handle = (thumb: Thumb, value: number, label: string) => (
    <span
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={`${value} por ciento`}
      onKeyDown={onKey(thumb)}
      className="absolute top-1/2 z-10 flex h-[72px] w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
      style={{ left: `${value}%` }}
    >
      <span
        className="h-12 w-2 rounded-full bg-white"
        style={{ boxShadow: "0 0 0 2px var(--ink)" }}
      />
    </span>
  );

  return (
    <div>
      <div className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-[13px] text-muted">Llegó con</p>
          <p className="display text-[28px]">{start} %</p>
        </div>
        <p className="display rounded-full bg-accent px-3 py-1.5 text-[17px] text-ink">
          +{Math.max(0, end - start)} %
        </p>
        <div className="text-right">
          <p className="text-[13px] text-muted">Quedó en</p>
          <p className="display text-[28px]">{end} %</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <div
          ref={ref}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="relative h-16 flex-1 cursor-ew-resize select-none"
          style={{ touchAction: "pan-y" }}
        >
          <div className="absolute inset-0 overflow-hidden rounded-[20px] bg-bg">
            {/* marcas cada 25 % */}
            {[25, 50, 75].map((m) => (
              <span
                key={m}
                className="absolute inset-y-0 w-px"
                style={{ left: `${m}%`, background: "color-mix(in srgb, var(--ink) 10%, transparent)" }}
              />
            ))}
            <span className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${start}%` }} />
            <span
              className="absolute inset-y-0 bg-accent"
              style={{ left: `${start}%`, width: `${Math.max(0, end - start)}%` }}
            />
          </div>
          {handle("start", start, "Batería al llegar")}
          {handle("end", end, "Batería al terminar")}
        </div>
        {/* borne de la batería */}
        <span className="h-7 w-1.5 rounded-r-full bg-track" aria-hidden />
      </div>
    </div>
  );
}
