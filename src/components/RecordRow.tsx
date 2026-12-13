"use client";

import { GasPumpIcon, HouseIcon, PlugChargingIcon } from "@phosphor-icons/react";
import type { Charge, FuelUp } from "@/types";
import { IconCircle, Row } from "@/components/ui/kit";
import { isHomeLocation, locationLabel } from "@/lib/insights";
import { num, relativeDay, soles } from "@/lib/format";

export type RecordItem =
  | { kind: "charge"; date: string; createdAt: string; data: Charge }
  | { kind: "fuel"; date: string; createdAt: string; data: FuelUp };

export function mergeRecords(charges: Charge[], fuelUps: FuelUp[]): RecordItem[] {
  return [
    ...charges.map((c) => ({ kind: "charge" as const, date: c.date, createdAt: c.createdAt, data: c })),
    ...fuelUps.map((f) => ({ kind: "fuel" as const, date: f.date, createdAt: f.createdAt, data: f })),
  ].sort((a, b) =>
    a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1
  );
}

function Amount({ value, free }: { value: number; free?: boolean }) {
  return (
    <span className="shrink-0 text-right text-[15px] font-semibold">
      {free && value === 0 ? <span className="text-ok-fg">Gratis</span> : soles(value)}
    </span>
  );
}

export function RecordRow({ item, today }: { item: RecordItem; today: string }) {
  if (item.kind === "fuel") {
    const f = item.data;
    return (
      <Row
        href={`/fuel/${f.id}/edit`}
        icon={
          <IconCircle tone="fuel">
            <GasPumpIcon size={24} weight="fill" />
          </IconCircle>
        }
        title="Gasolina"
        subtitle={[relativeDay(f.date, today), `${num(f.gallons, 1)} gal`, f.location].filter(Boolean).join(" · ")}
        trailing={<Amount value={f.costPEN} />}
      />
    );
  }
  const c = item.data;
  const home = isHomeLocation(c.location);
  const extras = [
    relativeDay(c.date, today),
    `${num(c.kwhCharged, 1)} kWh`,
    c.parkingCostPEN > 0 && c.isFree ? "energía gratis" : null,
  ].filter(Boolean);
  return (
    <Row
      href={`/charges/${c.id}/edit`}
      icon={
        <IconCircle tone={home ? "tint" : "accent"}>
          {home ? <HouseIcon size={24} weight="fill" /> : <PlugChargingIcon size={24} weight="fill" />}
        </IconCircle>
      }
      title={locationLabel(c.location)}
      subtitle={extras.join(" · ")}
      trailing={<Amount value={c.totalCost} free={c.isFree} />}
    />
  );
}
