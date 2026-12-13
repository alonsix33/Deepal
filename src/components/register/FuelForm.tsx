"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TrashIcon } from "@phosphor-icons/react";
import { useStore } from "@/store/useStore";
import type { FuelUp } from "@/types";
import { Button, Field, Picker, Segmented, Sheet, SubScreen } from "@/components/ui/kit";
import { apiDate, num, parseDecimal, soles } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { revealFirstError, toast } from "@/lib/toast";

type Key = "cost" | "gallons" | "price";

export function FuelForm({ fuelUp }: { fuelUp?: FuelUp }) {
  const router = useRouter();
  const editing = !!fuelUp;
  const { fuelUps, vehicle, addFuelUpAsync, updateFuelUpAsync, deleteFuelUpAsync } = useStore();

  const last = useMemo(
    () => [...fuelUps].sort((a, b) => (a.date < b.date ? 1 : -1)).find((f) => f.id !== fuelUp?.id),
    [fuelUps, fuelUp?.id]
  );
  const stations = useMemo(
    () => [...new Set(fuelUps.map((f) => f.location).filter((l): l is string => !!l))].slice(0, 12),
    [fuelUps]
  );

  const [vals, setVals] = useState<Record<Key, string>>({
    cost: fuelUp ? String(fuelUp.costPEN) : "",
    gallons: fuelUp ? String(fuelUp.gallons) : "",
    price: fuelUp ? String(fuelUp.costPerGallon) : "",
  });
  // Los dos últimos campos escritos a mano; el tercero se calcula solo
  const manual = useRef<Key[]>(editing ? ["gallons", "cost"] : []);
  const [autoKey, setAutoKey] = useState<Key | null>(editing ? "price" : null);
  const [date, setDate] = useState(fuelUp?.date ?? todayLocalISO());
  const [odometer, setOdometer] = useState(fuelUp?.odometer ? String(fuelUp.odometer) : "");
  const [station, setStation] = useState(fuelUp?.location ?? "");
  const [notes, setNotes] = useState(fuelUp?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const edit = (key: Key, value: string) => {
    const queue = manual.current.filter((k) => k !== key);
    queue.push(key);
    if (queue.length > 2) queue.shift();
    manual.current = queue;

    const next = { ...vals, [key]: value };
    const auto = (["cost", "gallons", "price"] as Key[]).find((k) => !queue.includes(k)) ?? null;
    if (queue.length === 2 && auto) {
      const c = parseDecimal(next.cost);
      const g = parseDecimal(next.gallons);
      const p = parseDecimal(next.price);
      if (auto === "cost" && g > 0 && p > 0) next.cost = (g * p).toFixed(2);
      if (auto === "gallons" && c > 0 && p > 0) next.gallons = (c / p).toFixed(3);
      if (auto === "price" && c > 0 && g > 0) next.price = (c / g).toFixed(2);
      setAutoKey(auto);
    }
    setVals(next);
  };

  const cost = parseDecimal(vals.cost);
  const gallons = parseDecimal(vals.gallons);
  const price = parseDecimal(vals.price);

  const save = async () => {
    const errs: Record<string, string> = {};
    if (cost <= 0) errs.cost = "¿Cuánto pagaste?";
    if (gallons <= 0) errs.gallons = "¿Cuántos galones?";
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
      odometer: odo,
      gallons,
      costPEN: cost,
      costPerGallon: price > 0 ? price : Math.round((cost / gallons) * 100) / 100,
      location: station.trim() || undefined,
      notes: notes.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateFuelUpAsync(fuelUp!.id, payload);
        toast.ok("Recarga actualizada");
      } else {
        await addFuelUpAsync(payload);
        toast.ok(`Gasolina guardada · ${num(gallons, 1)} gal`);
      }
      router.replace("/charges#gasolina");
    } catch {
      toast.error("No se pudo guardar. Revisa tu conexión");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await deleteFuelUpAsync(fuelUp!.id);
      toast.ok("Recarga eliminada");
      router.replace("/charges#gasolina");
    } catch {
      toast.error("No se pudo eliminar. Revisa tu conexión");
      setSaving(false);
    }
  };

  return (
    <SubScreen
      title={editing ? "Editar gasolina" : "Registrar"}
      backHref="/charges"
      trailing={
        editing ? (
          <button
            type="button"
            aria-label="Eliminar recarga"
            onClick={() => setConfirmDelete(true)}
            className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-danger-bg text-danger-fg"
          >
            <TrashIcon size={22} />
          </button>
        ) : undefined
      }
      footer={
        <Button size="lg" className="w-full" onClick={save} loading={saving}>
          {editing ? "Guardar cambios" : "Guardar gasolina"}
          {cost > 0 && (
            <>
              <span className="opacity-60">·</span>
              {soles(cost)}
            </>
          )}
        </Button>
      }
    >
      {!editing && (
        <Segmented
          label="Tipo de registro"
          value="fuel"
          onChange={(v) => v === "charge" && router.replace("/charges/new")}
          options={[
            { value: "charge", label: "Carga" },
            { value: "fuel", label: "Gasolina" },
          ]}
        />
      )}

      <div className="flex gap-3">
        <Field
          big
          kind="decimal"
          label="Pagaste (S/)"
          value={vals.cost}
          onChange={(v) => edit("cost", v)}
          placeholder="0.00"
          error={errors.cost}
          auto={autoKey === "cost"}
        />
        <Field
          big
          kind="decimal"
          label="Galones"
          value={vals.gallons}
          onChange={(v) => edit("gallons", v)}
          placeholder="0.0"
          error={errors.gallons}
          auto={autoKey === "gallons"}
        />
      </div>

      <Field
        kind="decimal"
        label="Precio por galón (S/)"
        value={vals.price}
        onChange={(v) => edit("price", v)}
        placeholder={last ? last.costPerGallon.toFixed(2) : "0.00"}
        auto={autoKey === "price"}
        hint={
          last
            ? `La vez pasada: ${soles(last.costPerGallon)}. Escribe dos datos y el tercero sale solo.`
            : "Escribe dos datos y el tercero sale solo."
        }
      />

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

      <Picker
        label="Grifo"
        value={station}
        onChange={setStation}
        options={stations.map((x) => ({ value: x }))}
        placeholder="Opcional"
        allowCustom="Buscar o escribir el grifo"
        clearable
      />

      <Field label="Nota" value={notes} onChange={setNotes} placeholder="Opcional" />

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="¿Eliminar esta recarga?">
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
