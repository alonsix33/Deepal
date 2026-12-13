"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { LightningIcon, PlusIcon } from "@phosphor-icons/react";
import { useCar } from "@/lib/useCar";
import { Button, Card, EmptyState, Fit, Screen, Segmented, buttonClass } from "@/components/ui/kit";
import { RecordRow, mergeRecords, type RecordItem } from "@/components/RecordRow";
import { monthHeading, num, soles } from "@/lib/format";

type Filter = "all" | "charge" | "fuel";
const PAGE = 20;

function itemCost(item: RecordItem): number {
  return item.kind === "charge" ? item.data.totalCost || 0 : item.data.costPEN;
}

export default function ChargesPage() {
  const { charges, fuelUps, totals, today, ready } = useCar();
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    // El hash solo existe en el navegador: leerlo al montar evita un desajuste de hidratación.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.location.hash === "#gasolina") setFilter("fuel");
  }, []);

  const records = useMemo(() => mergeRecords(charges, fuelUps), [charges, fuelUps]);
  const filtered = useMemo(
    () => (filter === "all" ? records : records.filter((r) => r.kind === filter)),
    [records, filter]
  );

  // Agrupar por mes lo visible
  const groups = useMemo(() => {
    const out: Array<{ key: string; items: RecordItem[]; total: number }> = [];
    for (const item of filtered.slice(0, limit)) {
      const key = item.date.slice(0, 7);
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, items: [], total: 0 };
        out.push(g);
      }
      g.items.push(item);
    }
    // El subtotal es del mes completo, no solo de lo paginado
    for (const g of out) {
      g.total = filtered.filter((r) => r.date.startsWith(g.key)).reduce((s, r) => s + itemCost(r), 0);
    }
    return out;
  }, [filtered, limit]);

  // Resumen: lo que dice "Pagado" es exactamente la suma de la lista filtrada
  const summary =
    filter === "fuel"
      ? {
          a: ["Recargas", num(fuelUps.length)],
          b: ["Gasolina", num(totals.gallons, 1), "gal"],
          paid: totals.fuel,
          note:
            totals.gallons > 0
              ? `Promedio ${soles(totals.fuel / totals.gallons)} por galón`
              : "Sin recargas todavía",
        }
      : filter === "charge"
        ? {
            a: ["Cargas", num(charges.length)],
            b: ["Energía", num(totals.kwh, 1), "kWh"],
            paid: totals.energy + totals.parking,
            note: `${soles(totals.energy)} de energía + ${soles(totals.parking)} de estacionamiento`,
          }
        : {
            a: ["Registros", num(records.length)],
            b: ["Energía", num(totals.kwh, 1), "kWh"],
            paid: totals.running,
            note: `Energía ${soles(totals.energy)} · Estac. ${soles(totals.parking)} · Gasolina ${soles(totals.fuel)}`,
          };

  const newHref = filter === "fuel" ? "/fuel/new" : "/charges/new";

  return (
    <Screen title="Cargas">
      <Segmented
        label="Tipo de registro"
        value={filter}
        onChange={(f) => {
          setFilter(f);
          setLimit(PAGE);
        }}
        options={[
          { value: "all", label: "Todas" },
          { value: "charge", label: "Carga" },
          { value: "fuel", label: "Gasolina" },
        ]}
      />

      <Card tone="brand" className="px-5 py-[18px]">
        <p className="t-label" style={{ color: "var(--tint)" }}>Pagado</p>
        <Fit className="n-xl mt-1 text-accent">
          <span className="n-unit">S/&nbsp;</span>
          {num(summary.paid, 2)}
        </Fit>
        <dl className="mt-4 flex gap-6 text-sm">
          <div>
            <dd className="inline font-semibold">{summary.a[1]}</dd>{" "}
            <dt className="inline lowercase" style={{ color: "var(--tint)" }}>{summary.a[0]}</dt>
          </div>
          <div>
            <dd className="inline font-semibold">{summary.b[1]}</dd>{" "}
            <dt className="inline" style={{ color: "var(--tint)" }}>{summary.b[2]}</dt>
          </div>
        </dl>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={filter}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="mt-3 text-[13px]"
            style={{ color: "var(--tint)" }}
          >
            {summary.note}
          </motion.p>
        </AnimatePresence>
      </Card>

      {!ready && records.length === 0 ? (
        <div className="flex flex-col gap-2.5 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-[72px] rounded-3xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<LightningIcon size={30} weight="fill" />}
          title={filter === "fuel" ? "Cero gasolina hasta ahora" : "Aún no hay registros"}
          body={
            filter === "fuel"
              ? "Todo lo que has rodado salió del enchufe. Cuando tanquees, regístralo aquí."
              : "Registra tu primera carga y empiezo a calcular cuánto te cuesta rodar."
          }
          action={
            <Link href={newHref} className={buttonClass("primary", "sm")}>
              <PlusIcon size={18} weight="bold" />
              {filter === "fuel" ? "Registrar gasolina" : "Registrar carga"}
            </Link>
          }
        />
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.key} className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between pt-2">
                <h2 className="text-[17px] font-semibold">{monthHeading(g.key)}</h2>
                <span className="text-sm text-muted">{soles(g.total)}</span>
              </div>
              {g.items.map((item) => (
                <RecordRow key={`${item.kind}-${item.data.id}`} item={item} today={today} />
              ))}
            </section>
          ))}
          {filtered.length > limit && (
            <Button variant="quiet" size="sm" className="mt-1 self-center" onClick={() => setLimit((l) => l + PAGE)}>
              Ver {Math.min(PAGE, filtered.length - limit)} más
            </Button>
          )}
        </>
      )}

      <Link
        href={newHref}
        aria-label={filter === "fuel" ? "Registrar gasolina" : "Registrar carga"}
        className="pressable fixed z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-ink"
        style={{
          right: "max(20px, calc(50vw - 220px))",
          bottom: "calc(var(--nav-bottom) + var(--nav-h) + 16px)",
          boxShadow: "0 10px 24px -10px color-mix(in srgb, var(--ink) 60%, transparent)",
        }}
      >
        <PlusIcon size={24} weight="bold" />
      </Link>
    </Screen>
  );
}
