"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "@phosphor-icons/react";
import { Button, Field, Sheet } from "@/components/ui/kit";

const VALUES: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/** Dígito de control del VIN (posición 9): detecta casi cualquier letra mal tipeada. */
export function vinCheckDigitOk(vin: string): boolean {
  if (vin.length !== 17) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = vin[i];
    const v = /\d/.test(ch) ? Number(ch) : VALUES[ch];
    if (v === undefined) return false;
    sum += v * WEIGHTS[i];
  }
  const r = sum % 11;
  return vin[8] === (r === 10 ? "X" : String(r));
}

const cleanVin = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 17);

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const HOLD_MS = 550;

/**
 * Fila del VIN. Tocar copia; mantener presionado abre la corrección.
 * Sin VIN, tocar abre el alta.
 */
export function VinRow({ vin, onSave }: { vin?: string; onSave: (vin: string) => Promise<void> }) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [warned, setWarned] = useState(false);
  const [saving, setSaving] = useState(false);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1100);
    return () => clearTimeout(t);
  }, [copied]);
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current); }, []);

  const openEditor = () => {
    setDraft(vin ?? "");
    setError(null);
    setWarned(false);
    setEditing(true);
  };

  const down = () => {
    held.current = false;
    hold.current = setTimeout(() => {
      held.current = true;
      openEditor();
    }, HOLD_MS);
  };
  const cancelHold = () => { if (hold.current) clearTimeout(hold.current); };

  const tap = async () => {
    if (held.current) return;
    if (!vin) return openEditor();
    if (await copyText(vin)) setCopied(true);
  };

  const save = async () => {
    if (draft.length !== 17) return setError(`El VIN tiene 17 caracteres; van ${draft.length}`);
    if (/[IOQ]/.test(draft)) return setError("Un VIN no lleva I, O ni Q: revisa si es 1 o 0");
    if (!vinCheckDigitOk(draft) && !warned) {
      setWarned(true);
      return setError("Algún carácter no cuadra. Revísalo o guarda de nuevo si está bien");
    }
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } catch {
      setError("No se pudo guardar. Revisa tu conexión");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="t-label shrink-0">VIN</dt>
      <dd className="min-w-0">
        <button
          type="button"
          onClick={tap}
          onPointerDown={vin ? down : undefined}
          onPointerUp={cancelHold}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={vin ? `VIN ${vin}. Toca para copiar, mantén presionado para corregir` : "Agregar VIN"}
          className="pressable relative -my-1.5 -mr-2.5 select-none overflow-hidden rounded-[12px] bg-tint px-2.5 py-1.5 text-tint-text"
          style={{ WebkitTouchCallout: "none" }}
        >
          <motion.span
            className="block text-[14px] font-semibold tracking-[0.04em] tabular-nums"
            animate={{ opacity: copied ? 0.16 : 1, filter: copied ? "blur(1.5px)" : "blur(0px)" }}
            transition={{ duration: 0.18 }}
          >
            {vin || "Agregar"}
          </motion.span>
          <AnimatePresence>
            {copied && (
              <motion.span
                className="absolute inset-0 flex items-center justify-center gap-1.5 text-[14px] font-semibold"
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ type: "spring", stiffness: 520, damping: 32 }}
              >
                <Check size={15} weight="bold" />
                Copiado
              </motion.span>
            )}
          </AnimatePresence>
          <span className="sr-only" role="status">{copied ? "VIN copiado" : ""}</span>
        </button>
      </dd>

      <Sheet open={editing} onClose={() => setEditing(false)} title={vin ? "Corregir VIN" : "Agregar VIN"}>
        <div className="flex flex-col gap-4">
          <Field
            label="VIN (17 caracteres)"
            value={draft}
            onChange={(v) => { setDraft(cleanVin(v)); setError(null); }}
            placeholder="Está en la tarjeta de propiedad"
            error={error ?? undefined}
            hint={`${draft.length} de 17`}
          />
          <Button size="lg" className="w-full" onClick={save} loading={saving}>
            Guardar
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
