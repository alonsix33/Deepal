"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TrashIcon } from "@phosphor-icons/react";
import { useStore } from "@/store/useStore";
import { PLAN_SERVICE, SERVICE_TYPES, type Service } from "@/types";
import { Button, Field, Picker, Sheet, SubScreen, type PickerOption } from "@/components/ui/kit";
import { daysBetween, shortDate } from "@/lib/format";
import { isPlanService } from "@/lib/serviceProjection";
import { apiDate, num, parseDecimal, soles } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { revealFirstError, toast } from "@/lib/toast";

const OTHER = "Otro";

export function ServiceForm({ service }: { service?: Service }) {
  const router = useRouter();
  const editing = !!service;
  const { services, vehicle, settings, updateSettings, addServiceAsync, updateServiceAsync, deleteServiceAsync } = useStore();

  const providers = useMemo(
    () => [...new Set(services.map((s) => s.provider).filter((p): p is string => !!p))].slice(0, 12),
    [services]
  );

  // Cada tipo lleva su contexto: cuándo se hizo o si es el que toca ahora.
  const typeOptions = useMemo<PickerOption[]>(() => {
    const lastDone = (t: string) =>
      services.filter((x) => x.serviceType === t).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    const types = SERVICE_TYPES.filter((t) => t !== OTHER);
    return types.map((t) => {
      const done = lastDone(t);
      return {
        value: t,
        hint: done ? `Última vez: ${shortDate(done.date, todayLocalISO())}` : t === PLAN_SERVICE ? "Reinicia la cuenta de km y meses" : undefined,
      };
    });
  }, [services]);
  const suggested = PLAN_SERVICE;

  const [type, setType] = useState(service ? service.serviceType : suggested);
  const [cost, setCost] = useState(service ? String(service.costPEN) : "");
  const [date, setDate] = useState(service?.date ?? todayLocalISO());
  const [odometer, setOdometer] = useState(service?.odometer ? String(service.odometer) : "");
  const [provider, setProvider] = useState(service?.provider ?? "");
  const [notes, setNotes] = useState(service?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const typeName = type.trim();

  const save = async () => {
    const errs: Record<string, string> = {};
    if (!typeName) errs.type = "Elige qué servicio fue";
    // El plazo de la garantía se cuenta desde esta fecha: un año mal tecleado lo mueve entero.
    if (date > todayLocalISO()) errs.date = "Aún no llega ese día";
    else if (date < vehicle.purchaseDate.slice(0, 10)) errs.date = "Es antes de comprar el auto";
    const odo = parseInt(odometer, 10) || 0;
    // Odómetro opcional: vacío = no se anota lectura (anotar el valor anterior con fecha nueva
    // le diría a la proyección que el auto no se movió).
    if (odo > 0 && date >= todayLocalISO() && odo < vehicle.currentOdometer) {
      errs.odometer = `Menor que el último (${num(vehicle.currentOdometer)})`;
    }
    setErrors(errs);
    if (Object.keys(errs).length) return revealFirstError();

    const payload = {
      date: apiDate(date),
      odometer: odo,
      serviceType: typeName,
      costPEN: parseDecimal(cost),
      provider: provider.trim() || undefined,
      notes: notes.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateServiceAsync(service!.id, payload);
        toast.ok("Servicio actualizado");
      } else {
        await addServiceAsync(payload);
        // La cita ya se cumplió: si se queda, el aviso la leería como una cita para el próximo.
        const appt = settings.serviceAppointment;
        const used = !!appt && isPlanService(typeName) && Math.abs(daysBetween(date, appt.date)) <= 45;
        if (used) updateSettings({ serviceAppointment: null });
        toast.ok(used ? "Servicio guardado y cita cumplida" : "Servicio guardado");
      }
      router.replace("/maintenance");
    } catch {
      toast.error("No se pudo guardar. Revisa tu conexión");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await deleteServiceAsync(service!.id);
      toast.ok("Servicio eliminado");
      router.replace("/maintenance");
    } catch {
      toast.error("No se pudo eliminar. Revisa tu conexión");
      setSaving(false);
    }
  };

  return (
    <SubScreen
      title={editing ? "Editar servicio" : "Registrar servicio"}
      backHref="/maintenance"
      trailing={
        editing ? (
          <button
            type="button"
            aria-label="Eliminar servicio"
            onClick={() => setConfirmDelete(true)}
            className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-danger-bg text-danger-fg"
          >
            <TrashIcon size={22} />
          </button>
        ) : undefined
      }
      footer={
        <Button size="lg" className="w-full" onClick={save} loading={saving}>
          {editing ? "Guardar cambios" : "Guardar servicio"}
          {parseDecimal(cost) > 0 && (
            <>
              <span className="opacity-60">·</span>
              {soles(parseDecimal(cost))}
            </>
          )}
        </Button>
      }
    >
      <Picker
        label="Qué le hicieron"
        title="Qué servicio fue"
        value={type}
        onChange={setType}
        options={typeOptions}
        placeholder="Elegir servicio"
        allowCustom="Buscar o escribir otro"
        error={errors.type}
      />

      <div className="flex gap-3">
        <Field big kind="decimal" label="Costo (S/)" value={cost} onChange={setCost} placeholder="0.00" />
      </div>

      <div className="flex gap-3">
        <Field kind="date" label="Fecha" value={date} onChange={setDate} required error={errors.date} />
        <Field
          kind="integer"
          label="Odómetro (km)"
          value={odometer}
          onChange={setOdometer}
          placeholder={vehicle.currentOdometer ? num(vehicle.currentOdometer) : "Opcional"}
          hint={isPlanService(typeName) ? "Desde aquí se cuentan los 10,000" : "Opcional"}
          error={errors.odometer}
        />
      </div>

      <Picker
        label="Taller"
        value={provider}
        onChange={setProvider}
        options={providers.map((p) => ({ value: p }))}
        placeholder="Opcional"
        allowCustom="Buscar o escribir el taller"
        clearable
      />

      <Field label="Nota" value={notes} onChange={setNotes} placeholder="Opcional" />

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="¿Eliminar este servicio?">
        <p className="mb-5 text-[15px] text-muted">Se borra del historial. No se puede deshacer.</p>
        <div className="flex flex-col gap-2.5">
          <Button variant="danger" onClick={remove} loading={saving} className="w-full">
            Sí, eliminar
          </Button>
          <Button variant="quiet" onClick={() => setConfirmDelete(false)} className="w-full">
            Conservar
          </Button>
        </div>
      </Sheet>
    </SubScreen>
  );
}
