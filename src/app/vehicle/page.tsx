"use client";

import { useStore } from "@/store/useStore";
import { Card, SectionTitle, SubScreen } from "@/components/ui/kit";
import { longDate, num } from "@/lib/format";

// Ficha técnica oficial de Deepal Perú (noviembre 2025).
const SPECS: Array<{ title: string; rows: Array<[string, string]> }> = [
  {
    title: "Tren motriz",
    rows: [
      ["Tipo", "Eléctrico de rango extendido"],
      ["Motor eléctrico", "160 kW · 320 Nm, tracción trasera"],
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
  return (
    <SubScreen title={`${vehicle.make} ${vehicle.model}`} backHref="/settings">
      <section className="on-brand card-brand" style={{ borderRadius: "var(--r-hero)", padding: "var(--pad-hero)" }}>
        <p className="t-label">{vehicle.trim} · {vehicle.year}</p>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="n-xl">{num(vehicle.currentOdometer)}</span>
          <span className="n-unit text-accent">km</span>
        </p>
        <p className="t-body mt-5">
          Contigo desde el {longDate(vehicle.purchaseDate.slice(0, 10))} de {vehicle.purchaseDate.slice(0, 4)}.
        </p>
      </section>

      <Card>
        <Rows
          rows={[
            ["Color", vehicle.color],
            ["VIN", vehicle.vin || "Sin registrar"],
            ["Odómetro inicial", `${num(vehicle.odometerStart)} km`],
          ]}
        />
      </Card>

      {SPECS.map((g) => (
        <section key={g.title} className="section">
          <SectionTitle>{g.title}</SectionTitle>
          <Card>
            <Rows rows={g.rows} />
          </Card>
        </section>
      ))}
      <p className="t-caption">Datos de la ficha técnica de Deepal Perú, noviembre de 2025.</p>
    </SubScreen>
  );
}
