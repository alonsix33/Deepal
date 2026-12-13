"use client";

import { QuickActions } from "@/components/home/shared";
import { Screen, Segmented, TopBar, cx } from "@/components/ui/kit";
import { longDate } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";

/**
 * Pantallas de carga. Regla: lo que no depende de datos (títulos, botones,
 * filtros) se dibuja de verdad y ya funciona; solo los datos son "huesos".
 * Cada hueso ocupa el lugar y el alto de lo que va a aparecer, para que al
 * llegar los datos nada salte de sitio.
 */

function Bone({ w, h, className, r = 8 }: { w: number | string; h: number; className?: string; r?: number }) {
  return <span className={cx("skeleton block", className)} style={{ width: w, height: h, borderRadius: r }} />;
}

/** Misma caja que <Row>: círculo, dos líneas y un dato a la derecha. */
export function RowBone({ trailing = true }: { trailing?: boolean }) {
  return (
    <div className="flex min-h-[72px] w-full items-center gap-3.5 rounded-3xl bg-surface px-4 py-3" aria-hidden>
      <Bone w={44} h={44} r={22} className="shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <Bone w="62%" h={14} />
        <Bone w="44%" h={11} />
      </span>
      {trailing && <Bone w={58} h={14} className="shrink-0" />}
    </div>
  );
}

function CardBone({ h, children }: { h: number; children?: React.ReactNode }) {
  // basis automático: dentro de una columna respeta su alto, en fila reparte el ancho
  return (
    <div className="card flex min-w-0 shrink-0 grow basis-0 flex-col gap-3" style={{ height: h, minHeight: h }} aria-hidden>
      {children}
    </div>
  );
}

function HeroBone({ h, children }: { h: number; children?: React.ReactNode }) {
  return (
    <section
      className="on-brand card-brand flex flex-col"
      style={{ borderRadius: "var(--r-hero)", padding: "var(--pad-hero)", height: h, minHeight: h, flexShrink: 0 }}
      aria-hidden
    >
      {children}
    </section>
  );
}

function Busy() {
  return <span className="sr-only" role="status">Cargando tus datos</span>;
}

/** Inicio (Tablero): aro vacío, tres lecturas, servicio, dos tarjetas y lo último. */
export function HomeSkeleton() {
  return (
    <main className="screen safe-top" style={{ paddingBottom: "var(--nav-space)" }}>
      <TopBar label={longDate(todayLocalISO())} />
      <Busy />
      <HeroBone h={400}>
        <div className="relative mx-auto w-full max-w-[340px]">
          <svg viewBox="0 0 320 250" className="block w-full">
            <path
              d="M 45.7 222 A 132 132 0 1 1 274.3 222"
              fill="none"
              stroke="var(--brand-dark)"
              strokeWidth="18"
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute inset-x-0 flex flex-col items-center gap-3" style={{ top: "34%" }}>
            <Bone w={84} h={12} />
            <Bone w={150} h={44} r={12} />
            <Bone w={36} h={14} />
          </span>
        </div>
        <div
          className="mt-6 grid grid-cols-3 gap-3 border-t pt-5"
          style={{ borderColor: "color-mix(in srgb, var(--tint) 22%, transparent)" }}
        >
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex flex-col items-center gap-2">
              <Bone w={52} h={11} />
              <Bone w={64} h={22} />
              <Bone w={44} h={11} />
            </span>
          ))}
        </div>
      </HeroBone>
      <QuickActions />
      <RowBone trailing={false} />
      <div className="cluster">
        {[0, 1].map((i) => (
          <CardBone key={i} h={135}>
            <Bone w="55%" h={12} />
            <Bone w="80%" h={24} />
            <Bone w="65%" h={11} />
          </CardBone>
        ))}
      </div>
      <section className="section">
        <Bone w={96} h={18} />
        <div className="list">
          <RowBone />
          <RowBone />
          <RowBone />
        </div>
      </section>
    </main>
  );
}

/** Cargas: el filtro ya funciona; resumen y lista por mes en huesos. */
export function ChargesSkeleton() {
  return (
    <Screen title="Cargas">
      <Busy />
      <Segmented
        label="Tipo de registro"
        value="all"
        onChange={() => {}}
        options={[
          { value: "all", label: "Todas" },
          { value: "charge", label: "Carga" },
          { value: "fuel", label: "Gasolina" },
        ]}
      />
      <HeroBone h={207}>
        <Bone w={60} h={12} />
        <Bone w={210} h={50} r={12} className="mt-3" />
        <Bone w={170} h={13} className="mt-5" />
        <Bone w="88%" h={11} className="mt-4" />
      </HeroBone>
      {[2, 4].map((n) => (
        <section key={n} className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between pt-2" style={{ minHeight: 34 }}>
            <Bone w={128} h={18} />
            <Bone w={64} h={13} />
          </div>
          <div className="list">
            {Array.from({ length: n }, (_, i) => (
              <RowBone key={i} />
            ))}
          </div>
        </section>
      ))}
    </Screen>
  );
}

/** Servicio: tarjeta principal, cita, cuándo ir y plan. */
export function ServiceSkeleton() {
  return (
    <Screen title="Servicio">
      <Busy />
      <HeroBone h={314}>
        <Bone w={150} h={13} />
        <Bone w={200} h={52} r={12} className="mt-3" />
        <Bone w="100%" h={20} r={10} className="mt-6" />
        <div className="mt-3 flex justify-between">
          <Bone w={60} h={12} />
          <Bone w={60} h={12} />
        </div>
        <Bone w="62%" h={15} className="mt-6" />
        <Bone w="92%" h={12} className="mt-3" />
        <Bone w="70%" h={12} className="mt-2" />
      </HeroBone>
      <RowBone trailing={false} />
      <CardBone h={348}>
        <Bone w={96} h={17} />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between border-t border-track pt-4 first-of-type:border-0">
            <span className="flex flex-col gap-2">
              <Bone w={44} h={11} />
              <Bone w={68} h={14} />
            </span>
            <Bone w={i === 1 ? 150 : 120} h={i === 1 ? 22 : 16} />
          </div>
        ))}
        <Bone w="94%" h={11} className="mt-3" />
        <Bone w="60%" h={11} />
      </CardBone>
      <Bone w={150} h={18} />
      <div className="list">
        <RowBone />
        <RowBone />
        <RowBone />
        <RowBone />
      </div>
    </Screen>
  );
}

/** Stats: costo por km con su barra, ritmo con su gráfico y gasto por mes. */
export function StatsSkeleton() {
  return (
    <Screen title="Stats">
      <Busy />
      <CardBone h={372}>
        <Bone w={90} h={12} />
        <Bone w={150} h={40} r={12} />
        <Bone w="86%" h={11} />
        <Bone w="100%" h={20} r={10} className="mt-4" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between">
            <Bone w={120} h={14} />
            <Bone w={76} h={14} />
          </div>
        ))}
        <div className="mt-auto flex items-center justify-between border-t border-track pt-4">
          <Bone w={48} h={13} />
          <Bone w={120} h={22} />
        </div>
      </CardBone>
      <CardBone h={331}>
        <Bone w={48} h={12} />
        <Bone w={170} h={30} r={10} />
        <Bone w="100%" h={170} r={16} className="mt-auto" />
      </CardBone>
      <section className="section">
        <Bone w={130} h={18} />
        <CardBone h={300}>
          <Bone w="100%" h={150} r={16} />
          <Bone w={150} h={18} className="mt-4" />
          <Bone w="70%" h={13} />
        </CardBone>
      </section>
    </Screen>
  );
}
