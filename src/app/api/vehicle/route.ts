import { NextRequest, NextResponse } from "next/server";
import prisma, { FIRST_VEHICLE } from "@/lib/prisma";
import { latestOdometer } from "@/lib/latestOdometer";

// GET - Get or create vehicle
export async function GET() {
  try {
    let vehicle = await prisma.vehicle.findFirst(FIRST_VEHICLE);

    if (!vehicle) {
      vehicle = await prisma.vehicle.create({
        data: {
          make: "Deepal",
          model: "S05",
          year: 2026,
          trim: "REEV",
          color: "Eclipse Black",
          purchaseDate: new Date("2026-02-18T12:00:00Z"),
          odometerStart: 0,
          currentOdometer: 0,
        },
      });
    }

    // Se corrige solo si quedó atrasado respecto a la última lectura registrada.
    const latest = await latestOdometer();
    if (latest !== null && latest !== vehicle.currentOdometer) {
      vehicle = await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: { currentOdometer: latest },
      });
    }

    return NextResponse.json(vehicle);
  } catch (error) {
    console.error("Error fetching vehicle:", error);
    return NextResponse.json(
      { error: "Error fetching vehicle" },
      { status: 500 }
    );
  }
}

// PATCH - Update vehicle
export async function PATCH(request: NextRequest) {
  try {
    const data = await request.json();
    let vehicle = await prisma.vehicle.findFirst(FIRST_VEHICLE);

    if (!vehicle) {
      vehicle = await prisma.vehicle.create({ data });
    } else {
      vehicle = await prisma.vehicle.update({
        where: { id: vehicle.id },
        data,
      });
    }

    return NextResponse.json(vehicle);
  } catch (error) {
    console.error("Error updating vehicle:", error);
    return NextResponse.json(
      { error: "Error updating vehicle" },
      { status: 500 }
    );
  }
}
