import { NextResponse } from "next/server";
import prisma, { FIRST_VEHICLE } from "@/lib/prisma";
import { latestOdometer } from "@/lib/latestOdometer";

/**
 * Une filas de vehículo duplicadas en la más antigua, sin perder registros.
 * Todo ocurre en una transacción: mueve los registros, verifica que los totales
 * no cambiaron y que el duplicado quedó vacío, y recién entonces lo borra
 * (el borrado es en cascada, por eso la verificación va antes).
 * Si algo no cuadra, lanza error y la base queda como estaba.
 * Es idempotente y no recibe parámetros: con una sola fila no hace nada.
 */
export async function POST() {
  try {
    const report = await prisma.$transaction(async (tx) => {
      const vehicles = await tx.vehicle.findMany(FIRST_VEHICLE);
      if (vehicles.length <= 1) {
        return { merged: false, vehicles: vehicles.length, message: "No hay duplicados" };
      }
      const [keep, ...dupes] = vehicles;
      const dupeIds = dupes.map((d) => d.id);

      const count = async () => ({
        charges: await tx.charge.count(),
        fuelUps: await tx.fuelUp.count(),
        services: await tx.service.count(),
        trips: await tx.trip.count(),
        odometerLogs: await tx.odometerLog.count(),
      });
      const before = await count();

      const where = { vehicleId: { in: dupeIds } };
      const data = { vehicleId: keep.id };
      const moved = {
        charges: (await tx.charge.updateMany({ where, data })).count,
        fuelUps: (await tx.fuelUp.updateMany({ where, data })).count,
        services: (await tx.service.updateMany({ where, data })).count,
        trips: (await tx.trip.updateMany({ where, data })).count,
        odometerLogs: (await tx.odometerLog.updateMany({ where, data })).count,
      };

      const left =
        (await tx.charge.count({ where })) +
        (await tx.fuelUp.count({ where })) +
        (await tx.service.count({ where })) +
        (await tx.trip.count({ where })) +
        (await tx.odometerLog.count({ where }));
      if (left !== 0) throw new Error(`Quedaron ${left} registros en el duplicado`);

      const vin = keep.vin ?? dupes.find((d) => d.vin)?.vin ?? null;
      await tx.vehicle.deleteMany({ where: { id: { in: dupeIds } } });

      const after = await count();
      if (JSON.stringify(before) !== JSON.stringify(after)) {
        throw new Error(`Los totales cambiaron: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
      }
      if (vin !== keep.vin) await tx.vehicle.update({ where: { id: keep.id }, data: { vin } });

      return { merged: true, kept: keep, removed: dupes, moved, before, after };
    }, { maxWait: 10000, timeout: 30000 });

    if (report.merged) {
      const latest = await latestOdometer();
      const keptId = (report as { kept: { id: string } }).kept.id;
      if (latest !== null) {
        await prisma.vehicle.update({ where: { id: keptId }, data: { currentOdometer: latest } });
      }
      return NextResponse.json({ ...report, currentOdometer: latest });
    }
    return NextResponse.json(report);
  } catch (error) {
    console.error("Error merging vehicles:", error);
    return NextResponse.json(
      { error: "No se unieron los vehículos; la base quedó como estaba", detail: String(error) },
      { status: 500 }
    );
  }
}
