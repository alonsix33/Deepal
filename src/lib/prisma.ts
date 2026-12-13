import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;

// La base de producción tiene dos filas de vehículo (se crearon a la vez el primer día).
// Sin orden, findFirst puede devolver una u otra según cuál se actualizó último.
// Con este orden siempre se lee y se escribe la misma: la más antigua.
export const FIRST_VEHICLE = { orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }] };
