"use client";

import { useStore } from "@/store/useStore";
import { useState } from "react";
import { Button, Card, Field, SectionTitle, Sheet, SubScreen } from "@/components/ui/kit";
import { vehicleAPI } from "@/lib/api";
import { apiDate, longDate, num } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { VinRow } from "@/components/VinRow";

// Ficha técnica oficial de Deepal Perú (noviembre 2025).
const SPECS: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: "Tren motriz",
    rows: [
      ["Tipo", "Eléctrico de rango extendido"],
      ["Potencia", "214 HP (160 kW)"],
      ["Torque", "320 Nm"],
      ["Tracción", "Trasera, motor eléctrico"],
      ["0 a 100 km/h", "7.9 s"],
      ["Generador", "1.5 L · 94 HP · 122 Nm"],
    ],
  },
  {
    title: "Batería",
    rows: [
      ["Capacidad", "27.28 kWh LFP"],
      ["Autonomía eléctrica", "158 km (NEDC)"],
      ["Puerto de carga", "Tipo 2"],
    ],
  },
  {
    title: "Medidas",
    rows: [
      ["Largo × ancho × alto", "4,620 × 1,900 × 1,600 mm"],
      ["Entre ejes", "2,880 mm"],
      ["Maletera", "464 L"],
      ["Peso en vacío", "1,847 kg"],
      ["Aros", "20 pulgadas"],
    ],
  },
  {
    title: "Garantía",
    rows: [
      ["Vehículo", "5 años o 150,000 km"],
      ["Sistema de alto voltaje", "8 años o 150,000 km"],
    ],
  },
];

function Rows({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl className="flex flex-col gap-3.5">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4">
          <dt className="t-label shrink-0">{k}</dt>
          <dd className="text-right text-[15px] font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function VehiclePage() {
  const vehicle = useStore((s) => s.vehicle);
  const updateVehicle = useStore((s) => s.updateVehicle);
  const updateVehicleAsync = useStore((s) => s.updateVehicleAsync);
  const since = vehicle.purchaseDate.slice(0, 10);
  const [editingDate, setEditingDate] = useState(false);
  const [date, setDate] = useState(since);
  const [dateError, setDateError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const saveDate = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setDateError("Elige una fecha");
    if (date > todayLocalISO()) return setDateError("La fecha no puede ser futura");
    setSaving(true);
    try {
      // a la base va a mediodía UTC; en el teléfono queda como día local
      await vehicleAPI.update({ purchaseDate: apiDate(date) });
      updateVehicle({ purchaseDate: date });
      setEditingDate(false);
    } catch {
      setDateError("No se pudo guardar. Revisa tu conexión");
    } finally {
      setSaving(false);
    }
  };
  return (
    <SubScreen title={`${vehicle.make} ${vehicle.model}`} backHref="/settings">
      <section className="on-brand card-brand" style={{ borderRadius: "var(--r-hero)", padding: "var(--pad-hero)" }}>
        <p className="t-label">{vehicle.trim} · {vehicle.year}</p>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="n-xl">{num(vehicle.currentOdometer)}</span>
          <span className="n-unit text-accent">km</span>
        </p>
        <button
          type="button"
          onClick={() => { setDate(since); setDateError(null); setEditingDate(true); }}
          className="pressable t-body -mx-2 mt-4 rounded-[12px] px-2 py-1 text-left"
          aria-label={`Contigo desde el ${longDate(since)} de ${since.slice(0, 4)}. Toca para corregir`}
        >
          Contigo desde el {longDate(since)} de {since.slice(0, 4)}.
        </button>
      </section>

      <Card>
        <dl className="flex flex-col gap-3.5">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="t-label shrink-0">Color</dt>
            <dd className="text-right text-[15px] font-medium">{vehicle.color}</dd>
          </div>
          <VinRow vin={vehicle.vin ?? undefined} onSave={(vin) => updateVehicleAsync({ vin })} />
        </dl>
      </Card>

      {SPECS.map((g) => (
        <section key={g.title} className="section">
          <SectionTitle>{g.title}</SectionTitle>
          <Card>
            <Rows rows={g.rows} />
          </Card>
        </section>
      ))}
      <Sheet open={editingDate} onClose={() => setEditingDate(false)} title="Contigo desde">
        <div className="flex flex-col gap-4">
          <Field kind="date" label="Fecha de entrega" value={date} onChange={(v) => { setDate(v); setDateError(null); }} error={dateError ?? undefined} />
          <Button size="lg" className="w-full" onClick={saveDate} loading={saving}>
            Guardar
          </Button>
        </div>
      </Sheet>
      <p className="t-caption">Datos de la ficha técnica de Deepal Perú, noviembre de 2025.</p>
    </SubScreen>
  );
}
