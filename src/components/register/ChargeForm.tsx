"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { TrashIcon } from "@phosphor-icons/react";
import { useStore } from "@/store/useStore";
import { CHARGE_LOCATIONS, type Charge } from "@/types";
import {
  Button, Card, Field, Picker, Segmented, Sheet, SubScreen, SwitchRow,
} from "@/components/ui/kit";
import { BatteryScrubber } from "./BatteryScrubber";
import { customLocations, locationLabel } from "@/lib/insights";
import { apiDate, num, parseDecimal, soles } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { revealFirstError, toast } from "@/lib/toast";

const HOME = CHARGE_LOCATIONS.home;
const CHARGERS: Array<{ value: Charge["chargeType"]; label: string }> = [
  { value: "AC_7kW", label: "AC 7 kW" },
  { value: "AC_22kW", label: "AC 22 kW" },
  { value: "DC_50kW", label: "DC rápida" },
];

const reveal = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
};

export function ChargeForm({ charge }: { charge?: Charge }) {
  const router = useRouter();
  const editing = !!charge;
  const { charges, vehicle, settings, addChargeAsync, updateChargeAsync, deleteChargeAsync } =
    useStore();

  const capacity = settings.batteryCapacity || 27.28;
  const efficiency = settings.chargingEfficiency || 0.9;
  const homeRate = settings.electricityRateKwh || 0.6861;

  // Por defecto: el último lugar donde cargó
  const lastPlace = useMemo(() => {
    const last = [...charges].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    return last ? locationLabel(last.location) : HOME;
  }, [charges]);

  // Lugares ordenados por uso: el más frecuente arriba, con cuántas veces cargaste ahí.
  const placeOptions = useMemo(() => {
    const presets = Object.values(CHARGE_LOCATIONS).filter((l) => l !== CHARGE_LOCATIONS.other);
    const uses = new Map<string, number>();
    for (const c of charges) {
      const name = locationLabel(c.location);
      uses.set(name, (uses.get(name) ?? 0) + 1);
    }
    return [...new Set([HOME, ...customLocations(charges), ...presets])]
      .map((name) => ({ name, n: uses.get(name) ?? 0 }))
      .sort((x, y) => y.n - x.n)
      .map(({ name, n }) => ({ value: name, hint: n > 0 ? `${n} ${n === 1 ? "carga" : "cargas"}` : undefined }));
  }, [charges]);

  const [start, setStart] = useState(charge?.batteryStartPercent ?? 20);
  const [end, setEnd] = useState(charge?.batteryEndPercent ?? 100);
  const [batteryTouched, setBatteryTouched] = useState(false);
  const [place, setPlace] = useState(charge ? locationLabel(charge.location) : lastPlace);
  const [charger, setCharger] = useState<Charge["chargeType"]>(charge?.chargeType ?? "AC_7kW");
  const [isFree, setIsFree] = useState(charge?.isFree ?? false);
  const [paidParking, setPaidParking] = useState((charge?.parkingCostPEN ?? 0) > 0);
  const [parking, setParking] = useState(charge?.parkingCostPEN ? String(charge.parkingCostPEN) : "");
  const [rate, setRate] = useState(String(charge?.kwhRate ?? ""));
  const [date, setDate] = useState(charge?.date ?? todayLocalISO());
  const [odometer, setOdometer] = useState(charge?.odometerEnd ? String(charge.odometerEnd) : "");
  const [duration, setDuration] = useState(charge?.durationMinutes ? String(charge.durationMinutes) : "");
  const [notes, setNotes] = useState(charge?.notes ?? "");
  // Costo de energía escrito a mano (null = lo calcula la app)
  const [costOverride, setCostOverride] = useState<string | null>(() => {
    if (!charge || charge.isFree) return null;
    return (Math.max(0, charge.totalCost - (charge.parkingCostPEN || 0))).toFixed(2);
  });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isHome = place === HOME;
  const isDC = charger === "DC_50kW";
  const placeName = place.trim();

  // Misma fórmula de siempre: kWh de batería, costo sobre kWh de red
  const kwhFromBattery = end > start ? ((end - start) / 100) * capacity : 0;
  const keepStoredKwh = editing && !batteryTouched;
  const kwh = keepStoredKwh ? charge!.kwhCharged : Math.round(kwhFromBattery * 100) / 100;
  const kwhGrid = kwh / efficiency;
  const unitRate = isDC ? parseDecimal(rate) || homeRate : homeRate;
  const computedEnergy = kwhGrid * unitRate;
  const energyCost = isFree ? 0 : costOverride != null ? parseDecimal(costOverride) : computedEnergy;
  const parkingCost = isHome || !paidParking ? 0 : parseDecimal(parking);
  const total = Math.round((energyCost + parkingCost) * 100) / 100;

  const onBattery = (s: number, e: number) => {
    setStart(s);
    setEnd(e);
    setBatteryTouched(true);
    setCostOverride(null);
  };

  const choosePlace = (p: string) => {
    setPlace(p);
    setCostOverride(null);
    if (p === HOME) {
      setIsFree(false);
      setPaidParking(false);
    }
  };

  const save = async () => {
    const errs: Record<string, string> = {};
    if (kwh <= 0) errs.battery = "La batería tiene que haber subido";
    if (!placeName) errs.place = "Escribe el nombre del lugar";
    if (!isHome && paidParking && parkingCost <= 0) errs.parking = "¿Cuánto pagaste?";
    const odo = parseInt(odometer, 10) || 0;
    // Odómetro opcional: vacío = no se anota lectura (anotar el valor anterior con fecha nueva
    // le diría a la proyección que el auto no se movió).
    if (odo > 0 && date >= todayLocalISO() && odo < vehicle.currentOdometer) {
      errs.odometer = `Menor que el último (${num(vehicle.currentOdometer)})`;
    }
    setErrors(errs);
    if (Object.keys(errs).length) return revealFirstError();

    const payload = {
      date: apiDate(date),
      location: placeName,
      chargeType: charger,
      batteryStartPercent: start,
      batteryEndPercent: end,
      kwhCharged: kwh,
      isFree,
      parkingCostPEN: parkingCost,
      totalCost: total,
      kwhRate: isDC && !isFree ? parseDecimal(rate) || undefined : undefined,
      odometerEnd: odo || undefined,
      durationMinutes: parseInt(duration, 10) || undefined,
      notes: notes.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateChargeAsync(charge!.id, payload);
        toast.ok("Carga actualizada");
      } else {
        await addChargeAsync(payload);
        toast.ok(`Carga guardada · +${num(kwh, 1)} kWh`);
      }
      router.replace("/charges");
    } catch {
      toast.error("No se pudo guardar. Revisa tu conexión");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await deleteChargeAsync(charge!.id);
      toast.ok("Carga eliminada");
      router.replace("/charges");
    } catch {
      toast.error("No se pudo eliminar. Revisa tu conexión");
      setSaving(false);
    }
  };

  return (
    <SubScreen
      title={editing ? "Editar carga" : "Registrar"}
      backHref="/charges"
      trailing={
        editing ? (
          <button
            type="button"
            aria-label="Eliminar carga"
            onClick={() => setConfirmDelete(true)}
            className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-danger-bg text-danger-fg"
          >
            <TrashIcon size={22} />
          </button>
        ) : undefined
      }
      footer={
        <Button size="lg" className="w-full" onClick={save} loading={saving}>
          {editing ? "Guardar cambios" : "Guardar carga"}
          <span className="opacity-60">·</span>
          {total === 0 ? "Gratis" : soles(total)}
        </Button>
      }
    >
      {!editing && (
        <Segmented
          label="Tipo de registro"
          value="charge"
          onChange={(v) => v === "fuel" && router.replace("/fuel/new")}
          options={[
            { value: "charge", label: "Carga" },
            { value: "fuel", label: "Gasolina" },
          ]}
        />
      )}

      <Card className={errors.battery ? "outline-2 outline-danger-line" : undefined}>
        <BatteryScrubber start={start} end={end} onChange={onBattery} />
        {errors.battery && <p className="mt-3 text-[13px] text-danger-fg">{errors.battery}</p>}
      </Card>

      <div className="flex gap-3">
        <div className="flex min-w-0 flex-1 flex-col rounded-[28px] bg-surface p-[18px]">
          <span className="text-sm text-muted">Energía (kWh)</span>
          <span className="display mt-2.5 text-[44px]">{num(kwh, 1)}</span>
          <span className="mt-1 text-[13px] text-muted">{num(kwhGrid, 1)} desde la red</span>
        </div>
        <Field
          big
          kind="decimal"
          label="Costo (S/)"
          value={isFree ? "0.00" : costOverride ?? computedEnergy.toFixed(2)}
          onChange={setCostOverride}
          disabled={isFree}
          auto={!isFree && costOverride == null}
          hint={isFree ? "Energía gratis" : `a ${soles(unitRate, 4)} por kWh`}
        />
      </div>

      <Picker
        label="Dónde cargaste"
        value={place}
        onChange={choosePlace}
        options={placeOptions}
        allowCustom="Buscar o escribir un lugar"
        error={errors.place}
      />

      <Segmented
        label="Cargador"
        value={charger}
        onChange={(v) => {
          setCharger(v);
          setCostOverride(null);
        }}
        options={CHARGERS}
      />

      <AnimatePresence initial={false}>
        {!isHome && (
          <motion.div {...reveal} className="overflow-hidden">
            <div className="flex flex-col gap-3">
              <SwitchRow
                label="La energía fue gratis"
                hint="Como en el parque o en un centro comercial"
                checked={isFree}
                onChange={(v) => {
                  setIsFree(v);
                  setCostOverride(null);
                }}
              />
              <SwitchRow label="Pagué estacionamiento" checked={paidParking} onChange={setPaidParking} />
              <AnimatePresence initial={false}>
                {paidParking && (
                  <motion.div {...reveal} className="overflow-hidden">
                    <Field
                      kind="decimal"
                      label="Estacionamiento (S/)"
                      value={parking}
                      onChange={setParking}
                      placeholder="0.00"
                      error={errors.parking}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence initial={false}>
                {isDC && !isFree && (
                  <motion.div {...reveal} className="overflow-hidden">
                    <Field
                      kind="decimal"
                      label="Precio por kWh (S/)"
                      value={rate}
                      onChange={(v) => {
                        setRate(v);
                        setCostOverride(null);
                      }}
                      placeholder={homeRate.toFixed(2)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex gap-3">
        <Field kind="date" label="Fecha" value={date} onChange={setDate} required />
<Field
          kind="integer"
          label="Odómetro (km)"
          value={odometer}
          onChange={setOdometer}
          placeholder={vehicle.currentOdometer ? num(vehicle.currentOdometer) : "Opcional"}
          hint="Opcional"
          error={errors.odometer}
        />
      </div>
      <div className="flex gap-3">
        <Field kind="integer" label="Duración (min)" value={duration} onChange={setDuration} placeholder="Opcional" />
        <Field label="Nota" value={notes} onChange={setNotes} placeholder="Opcional" />
      </div>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="¿Eliminar esta carga?">
        <p className="mb-5 text-[15px] text-muted">
          Se borra del historial y los totales se recalculan. No se puede deshacer.
        </p>
        <div className="flex flex-col gap-2.5">
          <Button variant="danger" onClick={remove} loading={saving} className="w-full">
            Sí, eliminar
          </Button>
          <Button variant="quiet" onClick={() => setConfirmDelete(false)} className="w-full">
            Conservar
          </Button>
        </div>
      </Sheet>
    </SubScreen>
  );
}
