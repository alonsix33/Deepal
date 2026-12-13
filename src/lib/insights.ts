import type { Charge, FuelUp, OdometerLog, Service, Vehicle } from "@/types";
import { CHARGE_LOCATIONS } from "@/types";
import { daysBetween, localDate, toISODate } from "@/lib/format";

// ─── Costos ───
// Charge.totalCost YA incluye el estacionamiento. Para mostrar partes que
// sumen al total, la energía se obtiene restándolo.
export interface Totals {
  energy: number; // electricidad pagada, sin estacionamiento
  parking: number;
  fuel: number;
  service: number;
  running: number; // energía + estacionamiento + gasolina (lo que cuesta rodar)
  total: number; // running + servicio
  kwh: number;
  gallons: number;
  kmDriven: number;
  costPerKm: number; // running / km
}

export function computeTotals(
  vehicle: Vehicle,
  charges: Charge[],
  fuelUps: FuelUp[],
  services: Service[]
): Totals {
  const parking = charges.reduce((s, c) => s + (c.parkingCostPEN || 0), 0);
  const chargeTotal = charges.reduce((s, c) => s + (c.totalCost || 0), 0);
  const energy = Math.max(0, chargeTotal - parking);
  const fuel = fuelUps.reduce((s, f) => s + f.costPEN, 0);
  const service = services.reduce((s, x) => s + x.costPEN, 0);
  const running = energy + parking + fuel;
  const kmDriven = Math.max(0, vehicle.currentOdometer - vehicle.odometerStart);
  return {
    energy,
    parking,
    fuel,
    service,
    running,
    total: running + service,
    kwh: charges.reduce((s, c) => s + c.kwhCharged, 0),
    gallons: fuelUps.reduce((s, f) => s + f.gallons, 0),
    kmDriven,
    costPerKm: kmDriven > 0 ? running / kmDriven : 0,
  };
}

// ─── Lugares ───
// En la base conviven claves ("la_rambla") y nombres ("Casa").
export function locationLabel(location: string | undefined | null): string {
  if (!location) return "Sin lugar";
  if (location in CHARGE_LOCATIONS) {
    return CHARGE_LOCATIONS[location as keyof typeof CHARGE_LOCATIONS];
  }
  return location;
}

export function isHomeLocation(location: string | undefined | null): boolean {
  return location === "home" || location === CHARGE_LOCATIONS.home;
}

/** Lugares escritos a mano antes, del más usado al menos usado. */
export function customLocations(charges: Charge[]): string[] {
  const presets = new Set<string>([
    ...Object.keys(CHARGE_LOCATIONS),
    ...Object.values(CHARGE_LOCATIONS),
  ]);
  const count = new Map<string, number>();
  for (const c of charges) {
    if (!c.location || presets.has(c.location)) continue;
    count.set(c.location, (count.get(c.location) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

// ─── Odómetro en el tiempo ───
export interface OdoPoint {
  date: string;
  odometer: number;
}

export function odometerSeries(
  vehicle: Vehicle,
  charges: Charge[],
  fuelUps: FuelUp[],
  services: Service[],
  logs: OdometerLog[]
): OdoPoint[] {
  const raw: OdoPoint[] = [
    { date: vehicle.purchaseDate.slice(0, 10), odometer: vehicle.odometerStart },
    ...charges
      .filter((c) => (c.odometerEnd ?? 0) > 0)
      .map((c) => ({ date: c.date, odometer: c.odometerEnd! })),
    ...fuelUps.filter((f) => f.odometer > 0).map((f) => ({ date: f.date, odometer: f.odometer })),
    ...services.filter((s) => s.odometer > 0).map((s) => ({ date: s.date, odometer: s.odometer })),
    ...logs.filter((l) => l.odometer > 0).map((l) => ({ date: l.date, odometer: l.odometer })),
  ].sort((a, b) => (a.date === b.date ? a.odometer - b.odometer : a.date < b.date ? -1 : 1));

  // Un punto por día (el mayor) y siempre creciente
  const out: OdoPoint[] = [];
  for (const p of raw) {
    const last = out[out.length - 1];
    if (last && p.odometer < last.odometer) continue;
    if (last && last.date === p.date) last.odometer = p.odometer;
    else out.push({ ...p });
  }
  return out;
}

function odometerAt(series: OdoPoint[], date: string): number | null {
  if (series.length === 0 || date < series[0].date) return null;
  const last = series[series.length - 1];
  if (date >= last.date) return last.odometer;
  for (let i = 1; i < series.length; i++) {
    if (date <= series[i].date) {
      const a = series[i - 1];
      const b = series[i];
      const span = daysBetween(a.date, b.date) || 1;
      return a.odometer + ((b.odometer - a.odometer) * daysBetween(a.date, date)) / span;
    }
  }
  return last.odometer;
}

export interface WeekPoint {
  label: string; // "7 dic"
  end: string;
  km: number;
}

/** Km por semana de las últimas `weeks` semanas, hasta la última lectura. */
export function weeklyKm(series: OdoPoint[], weeks = 8): WeekPoint[] {
  if (series.length < 2) return [];
  const lastDate = series[series.length - 1].date;
  const out: WeekPoint[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const end = localDate(lastDate);
    end.setDate(end.getDate() - w * 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 7);
    const a = odometerAt(series, toISODate(start));
    const b = odometerAt(series, toISODate(end));
    if (a == null || b == null) continue;
    out.push({
      label: `${end.getDate()}/${end.getMonth() + 1}`,
      end: toISODate(end),
      km: Math.max(0, b - a),
    });
  }
  return out;
}

// ─── Gasto por mes ───
export interface MonthSpend {
  key: string; // "YYYY-MM"
  energy: number;
  parking: number;
  fuel: number;
  service: number;
  total: number;
  kwh: number;
}

export function monthlySpend(
  charges: Charge[],
  fuelUps: FuelUp[],
  services: Service[]
): MonthSpend[] {
  const map = new Map<string, MonthSpend>();
  const get = (date: string) => {
    const key = date.slice(0, 7);
    let m = map.get(key);
    if (!m) {
      m = { key, energy: 0, parking: 0, fuel: 0, service: 0, total: 0, kwh: 0 };
      map.set(key, m);
    }
    return m;
  };
  for (const c of charges) {
    const m = get(c.date);
    const parking = c.parkingCostPEN || 0;
    m.parking += parking;
    m.energy += Math.max(0, (c.totalCost || 0) - parking);
    m.kwh += c.kwhCharged;
  }
  for (const f of fuelUps) get(f.date).fuel += f.costPEN;
  for (const s of services) get(s.date).service += s.costPEN;
  const out = [...map.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
  for (const m of out) m.total = m.energy + m.parking + m.fuel + m.service;
  return out;
}

// ─── Dónde cargas ───
export interface PlaceStat {
  name: string;
  count: number;
  kwh: number;
  cost: number;
}

export function chargePlaces(charges: Charge[]): PlaceStat[] {
  const map = new Map<string, PlaceStat>();
  for (const c of charges) {
    const name = locationLabel(c.location);
    const p = map.get(name) ?? { name, count: 0, kwh: 0, cost: 0 };
    p.count += 1;
    p.kwh += c.kwhCharged;
    p.cost += c.totalCost || 0;
    map.set(name, p);
  }
  return [...map.values()].sort((a, b) => b.kwh - a.kwh);
}

// ─── Últimos días ───
export function spentSince(
  fromISO: string,
  charges: Charge[],
  fuelUps: FuelUp[],
  services: Service[]
): number {
  return (
    charges.filter((c) => c.date >= fromISO).reduce((s, c) => s + (c.totalCost || 0), 0) +
    fuelUps.filter((f) => f.date >= fromISO).reduce((s, f) => s + f.costPEN, 0) +
    services.filter((x) => x.date >= fromISO).reduce((s, x) => s + x.costPEN, 0)
  );
}

export function kmSince(series: OdoPoint[], fromISO: string): number | null {
  if (series.length < 2) return null;
  const a = odometerAt(series, fromISO);
  if (a == null) return null;
  return Math.max(0, series[series.length - 1].odometer - a);
}
