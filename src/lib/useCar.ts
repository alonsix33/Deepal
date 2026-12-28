"use client";

import { useMemo } from "react";
import { useStore } from "@/store/useStore";
import { computeEcoMetrics } from "@/lib/metrics";
import { computeServiceProjection } from "@/lib/serviceProjection";
import { computeTotals } from "@/lib/insights";
import { todayLocalISO } from "@/lib/utils";

/** Todo lo derivado que comparten las pantallas, calculado una sola vez. */
export function useCar() {
  const vehicle = useStore((s) => s.vehicle);
  const charges = useStore((s) => s.charges);
  const fuelUps = useStore((s) => s.fuelUps);
  const services = useStore((s) => s.services);
  const odometerLogs = useStore((s) => s.odometerLogs);
  const settings = useStore((s) => s.settings);
  const isInitialized = useStore((s) => s.isInitialized);

  return useMemo(() => {
    const totals = computeTotals(vehicle, charges, fuelUps, services);
    const eco = computeEcoMetrics(charges, fuelUps, settings);
    const today = todayLocalISO();
    const projection = computeServiceProjection(
      vehicle, charges, fuelUps, services, odometerLogs, today, settings.serviceMonths
    );
    return {
      vehicle,
      charges,
      fuelUps,
      services,
      odometerLogs,
      settings,
      totals,
      eco,
      projection,
      today,
      // Días desde el último registro de carga (dato real, no estimado)
      lastChargeDate: charges.reduce<string | null>((m, c) => (!m || c.date > m ? c.date : m), null),
      ready: isInitialized,
      // Primera carga sin nada guardado en el teléfono: se muestran los huesos, no ceros.
      loading:
        !isInitialized &&
        vehicle.currentOdometer === 0 &&
        charges.length + fuelUps.length + services.length + odometerLogs.length === 0,
      hasData: charges.length + fuelUps.length + services.length + odometerLogs.length > 0,
    };
  }, [vehicle, charges, fuelUps, services, odometerLogs, settings, isInitialized]);
}
