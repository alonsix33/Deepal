"use client";

import { useStore } from "@/store/useStore";
import { ChargeForm } from "@/components/register/ChargeForm";
import { SubScreen } from "@/components/ui/kit";

export default function NewChargePage() {
  // El formulario toma sus valores iniciales (odómetro, última batería, tarifa) del store;
  // montarlo antes de que cargue los dejaría vacíos.
  const ready = useStore((s) => s.isInitialized);
  if (!ready) {
    return (
      <SubScreen title="Registrar" backHref="/">
        <div className="skeleton h-40" style={{ borderRadius: "var(--r-card)" }} />
        <div className="skeleton h-24" style={{ borderRadius: "var(--r-card)" }} />
      </SubScreen>
    );
  }
  return <ChargeForm />;
}
