"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useStore } from "@/store/useStore";
import { ChargeForm } from "@/components/register/ChargeForm";

export default function EditChargePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const charge = useStore((s) => s.charges.find((c) => c.id === id));
  const ready = useStore((s) => s.isInitialized);

  useEffect(() => {
    if (ready && !charge) router.replace("/charges");
  }, [ready, charge, router]);

  if (!charge) return null;
  return <ChargeForm key={charge.id} charge={charge} />;
}
