"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CarProfileIcon, CaretRightIcon, CheckIcon, DownloadSimpleIcon, LockSimpleIcon, UploadSimpleIcon,
} from "@phosphor-icons/react";
import { useStore } from "@/store/useStore";
import { computeEffectiveGasolinePricePEN } from "@/lib/metrics";
import {
  checkNotificationPermission, requestNotificationPermission,
  subscribeToPushNotifications, unsubscribeFromPushNotifications,
} from "@/lib/serviceWorker";
import {
  Button, Card, Field, IconCircle, Row, SectionTitle, Sheet, SubScreen, SwitchRow, cx,
} from "@/components/ui/kit";
import { SERVICE_INTERVAL_KM, SERVICE_INTERVAL_MONTHS } from "@/lib/serviceProjection";
import { OdometerSheet } from "@/components/OdometerSheet";
import { num, parseDecimal, shortDate, soles } from "@/lib/format";
import { todayLocalISO } from "@/lib/utils";
import { toast } from "@/lib/toast";
import type { HomeVariant, PaletteId, Settings } from "@/types";

const GAL = 3.785411784;

const HOMES: Array<{ id: HomeVariant; name: string; what: string }> = [
  { id: "tablero", name: "Tablero", what: "Un aro marca cuánto llevas del ciclo de servicio" },
  { id: "bitacora", name: "Bitácora", what: "Una frase con lo que pasó esta semana" },
  { id: "boleta", name: "Boleta", what: "Lo que cuesta cada km, línea por línea" },
  { id: "clasico", name: "Estado del auto", what: "El diseño del handoff: odómetro grande" },
];

const PALETTES: Array<{ id: PaletteId; name: string; brand: string; accent: string }> = [
  { id: "2", name: "Bosque + lima", brand: "#0e4b3b", accent: "#d2f56b" },
  { id: "9", name: "Bosque + naranja", brand: "#0e4b3b", accent: "#ff8a3d" },
  { id: "3", name: "Cobalto + naranja", brand: "#1f3fd8", accent: "#ff8a3d" },
];

/** Campo numérico que guarda al salir del campo. */
function Setting({
  label, value, suffix, decimals, onCommit, hint,
}: {
  label: string; value: number; suffix?: string; decimals: number;
  onCommit: (v: number) => void | Promise<void>; hint?: string;
}) {
  const [text, setText] = useState(value.toFixed(decimals));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value.toFixed(decimals));
  }
  return (
    <div
      className="flex flex-1"
      onBlur={() => {
        const v = parseDecimal(text);
        if (v > 0 && Math.abs(v - value) > 1e-9) void onCommit(v);
        else setText(value.toFixed(decimals));
      }}
    >
      <Field kind="decimal" label={label} value={text} onChange={setText} suffix={suffix} hint={hint} />
    </div>
  );
}

export default function SettingsPage() {
  const {
    settings, updateSettings, updateSettingsAsync, vehicle, charges, fuelUps, services,
    odometerLogs, initializeFromAPI,
  } = useStore();
  const today = todayLocalISO();
  const [odoOpen, setOdoOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState<"export" | "import" | "reset" | null>(null);
  const [push, setPush] = useState<"loading" | "on" | "off" | "denied">("loading");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkNotificationPermission().then((p) =>
      setPush(p === "denied" ? "denied" : p === "granted" && settings.notificationsEnabled ? "on" : "off")
    );
  }, [settings.notificationsEnabled]);

  const saveDb = async (patch: Partial<Settings>) => {
    try {
      await updateSettingsAsync(patch);
      toast.ok("Guardado");
    } catch {
      toast.error("No se pudo guardar. Revisa tu conexión");
    }
  };
  const saveLocal = (patch: Partial<Settings>) => {
    updateSettings(patch);
    toast.ok("Guardado");
  };

  const togglePush = async (on: boolean) => {
    if (push === "denied") return toast.error("Las notificaciones están bloqueadas en iOS para esta app");
    if (!on) {
      await unsubscribeFromPushNotifications();
      await updateSettingsAsync({ notificationsEnabled: false }).catch(() => {});
      return setPush("off");
    }
    const permission = await requestNotificationPermission();
    if (permission !== "granted") return setPush("denied");
    await subscribeToPushNotifications();
    await updateSettingsAsync({ notificationsEnabled: true }).catch(() => {});
    setPush("on");
  };

  const exportData = async () => {
    setBusy("export");
    try {
      const res = await fetch("/api/export");
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `deepal-s05-${today}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("No se pudo exportar");
    } finally {
      setBusy(null);
    }
  };

  const importData = async (file: File) => {
    setBusy("import");
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await initializeFromAPI(true);
      const i = json.imported ?? {};
      toast.ok(`Importado: ${i.charges ?? 0} cargas, ${i.fuelUps ?? 0} recargas, ${i.services ?? 0} servicios`);
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "No se pudo importar");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const resetAll = async () => {
    setBusy("reset");
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (!res.ok) throw new Error();
      localStorage.removeItem("deepal-s05-storage");
      window.location.href = "/";
    } catch {
      // Antes se borraba lo local aunque el servidor fallara
      toast.error("No se pudo borrar en el servidor. No se tocó nada");
      setBusy(null);
    }
  };

  const readings = useMemo(
    () =>
      [
        ...odometerLogs.map((l) => ({ date: l.date, odometer: l.odometer, source: "Lectura manual" })),
        ...charges.filter((c) => (c.odometerEnd ?? 0) > 0).map((c) => ({ date: c.date, odometer: c.odometerEnd!, source: "Carga" })),
        ...fuelUps.filter((f) => f.odometer > 0).map((f) => ({ date: f.date, odometer: f.odometer, source: "Gasolina" })),
        ...services.filter((s) => s.odometer > 0).map((s) => ({ date: s.date, odometer: s.odometer, source: "Servicio" })),
      ]
        .sort((a, b) => (a.date === b.date ? b.odometer - a.odometer : a.date < b.date ? 1 : -1))
        .slice(0, 5),
    [odometerLogs, charges, fuelUps, services]
  );

  const realGasPrice = computeEffectiveGasolinePricePEN(fuelUps, settings.gasolinePricePEN ?? 5.87);
  const gasLocked = fuelUps.length > 0;
  const homeVariant = settings.homeVariant ?? "tablero";
  const palette = settings.palette ?? "2";

  return (
    <SubScreen title="Ajustes" backHref="/">
      <Row
        href="/vehicle"
        icon={<IconCircle tone="tint"><CarProfileIcon size={24} weight="fill" /></IconCircle>}
        title={`${vehicle.make} ${vehicle.model} ${vehicle.trim}`}
        subtitle="Ficha y datos del auto"
        trailing={<CaretRightIcon size={16} weight="bold" className="shrink-0 text-muted" />}
      />

      <section className="section">
        <SectionTitle>Inicio</SectionTitle>
        <div className="list" role="radiogroup" aria-label="Diseño de Inicio">
          {HOMES.map((h) => {
            const on = homeVariant === h.id;
            return (
              <button
                key={h.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => updateSettings({ homeVariant: h.id })}
                className={cx(
                  "pressable flex min-h-[72px] items-center gap-3.5 rounded-3xl px-5 py-3 text-left",
                  on ? "bg-brand text-white" : "bg-surface"
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">{h.name}</span>
                  <span className={cx("block text-[13px]", on ? "opacity-80" : "text-muted")}>{h.what}</span>
                </span>
                {on && <CheckIcon size={20} weight="bold" className="shrink-0 text-accent" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="section">
        <SectionTitle>Paleta</SectionTitle>
        <div className="cluster" role="radiogroup" aria-label="Paleta de color">
          {PALETTES.map((p) => {
            const on = palette === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={p.name}
                onClick={() => updateSettings({ palette: p.id })}
                className="pressable min-w-0 flex-1 rounded-3xl bg-surface p-3 text-left outline-2 -outline-offset-2"
                style={{ outlineStyle: "solid", outlineColor: on ? "var(--brand)" : "transparent" }}
              >
                <span className="flex h-12 overflow-hidden rounded-2xl">
                  <span className="flex-[2]" style={{ background: p.brand }} />
                  <span className="flex-1" style={{ background: p.accent }} />
                </span>
                <span className="mt-2.5 block text-[13px] leading-tight font-semibold">{p.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="section">
        <SectionTitle
          trailing={
            <button type="button" onClick={() => setOdoOpen(true)} className="flex h-11 items-center text-sm font-semibold text-tint-text">
              Nueva lectura
            </button>
          }
        >
          Odómetro
        </SectionTitle>
        <Card>
          <p className="flex items-baseline gap-2">
            <span className="n-md">{num(vehicle.currentOdometer)}</span>
            <span className="n-unit text-muted">km</span>
          </p>
          {readings.length > 0 && (
            <ul className="mt-5 flex flex-col gap-3 border-t border-track pt-5">
              {readings.map((r, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3">
                  <span className="t-label">{shortDate(r.date, today)} · {r.source}</span>
                  <span className="text-[15px] font-semibold">{num(r.odometer)} km</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section className="section">
        <SectionTitle>Servicio programado</SectionTitle>
        <Setting
          label="Cada cuántos meses" suffix="meses" decimals={0}
          value={settings.serviceMonths ?? SERVICE_INTERVAL_MONTHS}
          onCommit={(v) => saveLocal({ serviceMonths: Math.min(60, Math.max(1, Math.round(v))) })}
          hint={`O cada ${num(SERVICE_INTERVAL_KM)} km, lo que llegue primero`}
        />
      </section>

      <section className="section">
        <SectionTitle>Carga en casa</SectionTitle>
        <Setting
          label="Tarifa de electricidad" suffix="S/ por kWh" decimals={4}
          value={settings.electricityRateKwh}
          onCommit={(v) => saveDb({ electricityRateKwh: v })}
          hint="La de tu recibo de luz, con IGV si quieres el costo real"
        />
        <div className="cluster">
          <Setting label="Batería" suffix="kWh" decimals={2} value={settings.batteryCapacity} onCommit={(v) => saveDb({ batteryCapacity: v })} />
          <Setting
            label="Eficiencia de carga" suffix="%" decimals={0}
            value={settings.chargingEfficiency * 100}
            onCommit={(v) => saveDb({ chargingEfficiency: Math.min(100, v) / 100 })}
          />
        </div>
      </section>

      <section className="section">
        <SectionTitle>Cómo se estima el ahorro</SectionTitle>
        <p className="t-caption">
          El ahorro compara lo que pagaste por cargar con lo que habría gastado un SUV a gasolina en los
          mismos km. Esos km se estiman con el consumo de abajo; no salen del odómetro.
        </p>
        <div className="cluster">
          <Setting label="SUV de referencia" suffix="L/100 km" decimals={1} value={settings.gasolineRefConsumptionL100km} onCommit={(v) => saveLocal({ gasolineRefConsumptionL100km: v })} />
          <Setting label="Consumo del S05" suffix="kWh/100 km" decimals={1} value={settings.evConsumptionKwh100km} onCommit={(v) => saveLocal({ evConsumptionKwh100km: v })} />
        </div>
        {gasLocked ? (
          <Card className="flex items-center gap-4">
            <LockSimpleIcon size={22} weight="fill" className="shrink-0 text-muted" />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">Gasolina a {soles(realGasPrice * GAL)} el galón</p>
              <p className="t-caption">Promedio de tus {fuelUps.length} recargas; se actualiza solo</p>
            </div>
          </Card>
        ) : (
          <Setting
            label="Precio de la gasolina" suffix="S/ por galón" decimals={2}
            value={(settings.gasolinePricePEN ?? 5.87) * GAL}
            onCommit={(v) => saveLocal({ gasolinePricePEN: v / GAL })}
          />
        )}
        <Setting label="CO₂ de la red eléctrica" suffix="g por kWh" decimals={0} value={settings.co2GridIntensityGkwh} onCommit={(v) => saveLocal({ co2GridIntensityGkwh: v })} />
      </section>

      <section className="section">
        <SectionTitle>Avisos</SectionTitle>
        <SwitchRow
          label="Recordarme anotar el odómetro"
          hint={push === "denied" ? "Bloqueado: actívalo en Ajustes de iOS" : "Una notificación al mes"}
          checked={push === "on"}
          onChange={togglePush}
        />
      </section>

      <section className="section">
        <SectionTitle>Tus datos</SectionTitle>
        <div className="cluster">
          <Button variant="quiet" className="flex-1" onClick={exportData} loading={busy === "export"}>
            <DownloadSimpleIcon size={20} weight="bold" /> Exportar
          </Button>
          <Button variant="quiet" className="flex-1" onClick={() => fileRef.current?.click()} loading={busy === "import"}>
            <UploadSimpleIcon size={20} weight="bold" /> Importar
          </Button>
        </div>
        <input
          ref={fileRef} type="file" accept=".xlsx,.xls,.json" className="hidden"
          onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])}
        />
        <p className="t-caption">
          Exporta un Excel con todo. Importar agrega registros; si subes el mismo archivo dos veces, se duplican.
        </p>
        <Button variant="danger" size="sm" className="mt-2 self-start" onClick={() => setResetOpen(true)}>
          Borrar todos los datos
        </Button>
      </section>

      <OdometerSheet open={odoOpen} onClose={() => setOdoOpen(false)} />
      <Sheet open={resetOpen} onClose={() => setResetOpen(false)} title="¿Borrar todo?">
        <p className="t-body mb-5 text-muted">
          Se eliminan {charges.length} cargas, {fuelUps.length} recargas de gasolina y {services.length} servicios,
          en el servidor y en este teléfono. No se puede deshacer; exporta antes si quieres una copia.
        </p>
        <div className="list">
          <Button variant="danger" className="w-full" onClick={resetAll} loading={busy === "reset"}>
            Sí, borrar todo
          </Button>
          <Button variant="quiet" className="w-full" onClick={() => setResetOpen(false)}>
            Conservar mis datos
          </Button>
        </div>
      </Sheet>
    </SubScreen>
  );
}
