import prisma from "@/lib/prisma";

/**
 * Odómetro vigente: la lectura más reciente por fecha entre todas las fuentes
 * (lecturas, cargas, gasolina, servicios); si hay empate de fecha, la mayor.
 * No filtra por vehículo: la app es de un solo carro y la base tiene registros
 * repartidos entre dos filas de vehículo duplicadas.
 */
export async function latestOdometer(): Promise<number | null> {
  const [log, charge, fuel, service] = await Promise.all([
    prisma.odometerLog.findFirst({ orderBy: [{ date: "desc" }, { odometer: "desc" }] }),
    prisma.charge.findFirst({ where: { odometerEnd: { gt: 0 } }, orderBy: [{ date: "desc" }, { odometerEnd: "desc" }] }),
    prisma.fuelUp.findFirst({ where: { odometer: { gt: 0 } }, orderBy: [{ date: "desc" }, { odometer: "desc" }] }),
    prisma.service.findFirst({ where: { odometer: { gt: 0 } }, orderBy: [{ date: "desc" }, { odometer: "desc" }] }),
  ]);
  const candidates = [
    log && { date: log.date, odometer: log.odometer },
    charge && { date: charge.date, odometer: charge.odometerEnd ?? 0 },
    fuel && { date: fuel.date, odometer: fuel.odometer },
    service && { date: service.date, odometer: service.odometer },
  ].filter(Boolean) as { date: Date; odometer: number }[];
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.date.getTime() - a.date.getTime() || b.odometer - a.odometer);
  return candidates[0].odometer;
}
