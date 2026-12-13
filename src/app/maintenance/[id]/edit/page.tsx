"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useStore } from "@/store/useStore";
import { ServiceForm } from "@/components/register/ServiceForm";

export default function EditServicePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const service = useStore((s) => s.services.find((x) => x.id === id));
  const ready = useStore((s) => s.isInitialized);

  useEffect(() => {
    if (ready && !service) router.replace("/maintenance");
  }, [ready, service, router]);

  if (!service) return null;
  return <ServiceForm key={service.id} service={service} />;
}
