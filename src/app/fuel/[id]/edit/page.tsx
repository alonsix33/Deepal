"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useStore } from "@/store/useStore";
import { FuelForm } from "@/components/register/FuelForm";

export default function EditFuelPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const fuelUp = useStore((s) => s.fuelUps.find((f) => f.id === id));
  const ready = useStore((s) => s.isInitialized);

  useEffect(() => {
    if (ready && !fuelUp) router.replace("/charges#gasolina");
  }, [ready, fuelUp, router]);

  if (!fuelUp) return null;
  return <FuelForm key={fuelUp.id} fuelUp={fuelUp} />;
}
