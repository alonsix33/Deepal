"use client";

import { useState } from "react";
import { useStore } from "@/store/useStore";
import { Button, Field, Sheet } from "@/components/ui/kit";
import { apiDate, num } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { toast } from "@/lib/toast";

export function OdometerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const current = useStore((s) => s.vehicle.currentOdometer);
  const addOdometerLogAsync = useStore((s) => s.addOdometerLogAsync);
  const [value, setValue] = useState("");
  const [date, setDate] = useState(todayLocalISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kmValue = parseInt(value, 10) || 0;
  const delta = kmValue - current;

  const save = async () => {
    if (kmValue <= 0) return setError("Escribe los km del tablero");
    if (date === todayLocalISO() && kmValue < current)
      return setError(`Hoy no puede ser menos de ${num(current)} km`);
    setSaving(true);
    setError(null);
    try {
      await addOdometerLogAsync({ date: apiDate(date), odometer: kmValue });
      toast.ok(`Odómetro en ${num(kmValue)} km`);
      setValue("");
      onClose();
    } catch {
      setError("No se pudo guardar. Revisa tu conexión");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Actualizar odómetro">
      <div className="flex flex-col gap-3">
        <Field
          big
          kind="integer"
          label="Km en el tablero"
          value={value}
          onChange={(v) => {
            setValue(v);
            setError(null);
          }}
          placeholder={num(current)}
          suffix="km"
          error={error}
          hint={
            kmValue > current && current > 0
              ? `${num(delta)} km desde la última lectura`
              : undefined
          }
        />
        <Field kind="date" label="Fecha de la lectura" value={date} onChange={setDate} />
        <Button size="lg" onClick={save} loading={saving} className="mt-1 w-full">
          Guardar lectura
        </Button>
      </div>
    </Sheet>
  );
}
