"use client";

import { useState } from "react";
import { useCar } from "@/lib/useCar";
import { OdometerSheet } from "@/components/OdometerSheet";
import { HomeClasico } from "@/components/home/HomeClasico";
import { HomeTablero } from "@/components/home/HomeTablero";
import { HomeBitacora } from "@/components/home/HomeBitacora";
import { HomeBoleta } from "@/components/home/HomeBoleta";
import { HomeSkeleton } from "@/components/ui/skeletons";

const VARIANTS = {
  tablero: HomeTablero,
  bitacora: HomeBitacora,
  boleta: HomeBoleta,
  clasico: HomeClasico,
};

export default function HomePage() {
  const car = useCar();
  const [odoOpen, setOdoOpen] = useState(false);
  const Home = VARIANTS[car.settings.homeVariant ?? "tablero"] ?? HomeTablero;

  if (car.loading) return <HomeSkeleton />;

  return (
    <>
      <Home car={car} onOdometer={() => setOdoOpen(true)} />
      <OdometerSheet open={odoOpen} onClose={() => setOdoOpen(false)} />
    </>
  );
}
