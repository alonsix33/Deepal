"use client";

import React, { useEffect, useId } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { ArrowLeftIcon, CaretDownIcon, CheckIcon, MagnifyingGlassIcon, PlusIcon, SlidersHorizontalIcon } from "@phosphor-icons/react";
import { compact, sanitizeDecimal } from "@/lib/format";

const compactAbs = (v: number) => compact(Math.abs(v));

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

// ─── Encabezados ───
/**
 * Barra superior. A la izquierda va algo que informa: el título de la pantalla
 * o, en Inicio, la fecha de hoy. Nunca el nombre del auto: el dueño ya lo sabe.
 */
export function TopBar({
  onBrand = false,
  title,
  label,
}: {
  onBrand?: boolean;
  title?: string;
  label?: string;
}) {
  return (
    <header className="flex min-h-11 items-center justify-between gap-3">
      {title ? (
        <h1 className="t-title min-w-0 truncate">{title}</h1>
      ) : (
        <span className="t-label min-w-0 truncate first-letter:uppercase" style={onBrand ? { color: "var(--tint)" } : undefined}>
          {label}
        </span>
      )}
      <Link
        href="/settings"
        aria-label="Ajustes"
        className={cx(
          "pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
          onBrand ? "bg-brand-dark text-white" : "bg-surface text-ink"
        )}
      >
        <SlidersHorizontalIcon size={24} />
      </Link>
    </header>
  );
}

/** Pantalla de pestaña: margen, barra superior y título grande. */
export function Screen({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <main
      className="screen safe-top"
      style={{ paddingBottom: "var(--nav-space)" }}
    >
      <TopBar title={title} />
      {action}
      {children}
    </main>
  );
}

/** Pantalla secundaria (formularios, ajustes): flecha atrás y título. */
export function SubScreen({
  title,
  backHref,
  children,
  trailing,
  footer,
}: {
  title: string;
  backHref: string;
  children: React.ReactNode;
  trailing?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <>
      <main
        className="screen safe-top"
        style={{
          paddingBottom: footer
            ? "calc(max(16px, env(safe-area-inset-bottom, 0px)) + 108px)"
            : "calc(max(16px, env(safe-area-inset-bottom, 0px)) + 24px)",
        }}
      >
        <header className="flex h-11 items-center justify-between">
          <button
            type="button"
            aria-label="Volver"
            onClick={() => {
              if (window.history.length > 1) router.back();
              else router.push(backHref);
            }}
            className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink"
          >
            <ArrowLeftIcon size={22} weight="bold" />
          </button>
          {trailing}
        </header>
        <h1 className="t-title pt-2">{title}</h1>
        {children}
      </main>
      {footer && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px] px-5 pt-6"
          style={{
            paddingBottom: "max(16px, env(safe-area-inset-bottom, 0px))",
            background: "linear-gradient(to top, var(--bg) 70%, transparent)",
          }}
        >
          {footer}
        </div>
      )}
    </>
  );
}

export function SectionTitle({
  children,
  trailing,
}: {
  children: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="t-heading">{children}</h2>
      {trailing}
    </div>
  );
}

// ─── Botones ───
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "danger";
  size?: "lg" | "md" | "sm";
  loading?: boolean;
};

const BTN_VARIANT = {
  primary: "bg-accent text-ink active:bg-accent-pressed",
  secondary: "bg-brand text-white active:bg-brand-dark",
  quiet: "bg-surface text-ink",
  danger: "bg-danger-bg text-danger-fg",
};
const BTN_SIZE = {
  lg: "h-[60px] px-6 text-[17px]",
  md: "h-14 px-6 text-[17px]",
  sm: "h-11 px-5 text-[15px]",
};

export function buttonClass(
  variant: keyof typeof BTN_VARIANT = "primary",
  size: keyof typeof BTN_SIZE = "md"
): string {
  return cx(
    "pressable inline-flex items-center justify-center gap-2 rounded-full font-semibold select-none disabled:opacity-40 disabled:pointer-events-none",
    BTN_VARIANT[variant],
    BTN_SIZE[size]
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(buttonClass(variant, size), className)}
    >
      {loading ? <Spinner /> : children}
    </button>
  );
}

export function Spinner() {
  return (
    <span
      role="status"
      aria-label="Guardando"
      className="inline-block h-5 w-5 animate-spin rounded-full border-[2.5px] border-current border-r-transparent"
    />
  );
}

// ─── Superficies ───
export function Card({
  className,
  tone = "surface",
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { tone?: "surface" | "tint" | "brand" }) {
  return (
    <div
      {...rest}
      className={cx(
        "card",
        tone === "tint" && "card-tint on-tint",
        tone === "brand" && "card-brand on-brand",
        className
      )}
    >
      {children}
    </div>
  );
}

export type Tone = "ok" | "warn" | "danger" | "info" | "tint";
const PILL_TONE: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok-fg",
  warn: "bg-warn-bg text-warn-fg",
  danger: "bg-danger-bg text-danger-fg",
  info: "bg-info-bg text-info-fg",
  tint: "bg-tint text-tint-text",
};

export function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap",
        PILL_TONE[tone]
      )}
    >
      {children}
    </span>
  );
}

export function IconCircle({
  tone,
  children,
}: {
  tone: Tone | "accent" | "fuel" | "bg";
  children: React.ReactNode;
}) {
  const map: Record<string, string> = {
    ...PILL_TONE,
    accent: "bg-accent text-ink",
    fuel: "text-ink",
    bg: "bg-bg text-ink",
  };
  return (
    <span
      className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", map[tone])}
      style={tone === "fuel" ? { background: "#f0b64a" } : undefined}
    >
      {children}
    </span>
  );
}

/** Fila de lista: ícono, título + subtítulo, y algo a la derecha. */
export function Row({
  icon,
  title,
  subtitle,
  trailing,
  href,
  onClick,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{title}</span>
        {subtitle && <span className="line-clamp-2 text-[13px] leading-snug text-muted">{subtitle}</span>}
      </span>
      {trailing}
    </>
  );
  const cls =
    "flex min-h-[72px] w-full items-center gap-3.5 rounded-3xl bg-surface px-4 py-3 text-left";
  if (href)
    return (
      <Link href={href} className={cx(cls, "pressable")}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cx(cls, "pressable")}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}

// ─── Selección ───
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  label: string;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="flex h-[52px] rounded-full bg-surface p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className="relative flex-1 rounded-full text-[15px] font-semibold"
            style={{ color: active ? "#fff" : "var(--ink)", transition: "color .2s ease" }}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-full bg-brand"
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        "pressable h-11 shrink-0 rounded-full px-5 text-[15px] whitespace-nowrap",
        selected ? "bg-tint font-semibold text-tint-text" : "bg-bg font-medium text-ink"
      )}
    >
      {children}
    </button>
  );
}

/** Interruptor nativo: en iOS da la vibración del sistema al tocarlo. */
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className="absolute inset-0 rounded-full transition-colors duration-200 peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-brand"
        style={{ background: checked ? "var(--brand)" : "var(--track)" }}
      />
      <span
        aria-hidden
        className="relative ml-1 h-6 w-6 rounded-full"
        style={{
          background: checked ? "var(--accent)" : "#fff",
          transform: checked ? "translateX(24px)" : "translateX(0)",
          transition: "transform .45s var(--ease-spring), background-color .2s ease",
        }}
      />
    </label>
  );
}

export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 rounded-[28px] bg-surface py-3 pr-[18px] pl-5">
      <span>
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

// ─── Campos ───
type FieldProps = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  suffix?: string;
  error?: string | null;
  hint?: string;
  kind?: "decimal" | "integer" | "text" | "date" | "time";
  big?: boolean;
  required?: boolean;
  disabled?: boolean;
  auto?: boolean; // valor calculado por la app
};

export function Field({
  label,
  value,
  onChange,
  placeholder,
  suffix,
  error,
  hint,
  kind = "text",
  big = false,
  required,
  disabled,
  auto,
}: FieldProps) {
  const id = useId();
  const numeric = kind === "decimal" || kind === "integer";
  return (
    <div
      className={cx(
        "flex min-w-0 flex-1 flex-col bg-surface outline-2 -outline-offset-2 transition-[outline-color] field-focus",
        big ? "rounded-[28px] p-[18px]" : "rounded-[20px] px-[18px] py-3",
        error ? "outline-danger-line" : "outline-transparent"
      )}
      style={{ outlineStyle: "solid" }}
    >
      <label
        htmlFor={id}
        className={cx(
          "flex items-center gap-1.5",
          big ? "text-sm" : "text-[13px]",
          error ? "text-danger-fg" : "text-muted"
        )}
      >
        {error ?? label}
        {auto && !error && (
          <span className="rounded-full bg-tint px-1.5 text-[11px] font-semibold text-tint-text">
            auto
          </span>
        )}
      </label>
      <div className="flex items-baseline gap-1.5">
        <input
          id={id}
          type={kind === "date" ? "date" : kind === "time" ? "time" : "text"}
          inputMode={kind === "decimal" ? "decimal" : kind === "integer" ? "numeric" : undefined}
          autoComplete="off"
          enterKeyHint="done"
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            const v = e.target.value;
            if (kind === "decimal") onChange(sanitizeDecimal(v));
            else if (kind === "integer") onChange(v.replace(/\D/g, ""));
            else onChange(v);
          }}
          className={cx(
            "w-full min-w-0 appearance-none border-0 bg-transparent p-0 outline-none",
            big ? "display mt-2.5" : numeric ? "display mt-0.5" : "mt-0.5 font-medium",
            (kind === "date" || kind === "time") && "min-h-7"
          )}
          style={{ fontSize: big ? 44 : numeric ? 22 : 17 }}
        />
        {suffix && <span className="shrink-0 text-sm text-muted">{suffix}</span>}
      </div>
      {hint && !error && <span className="mt-1 text-[13px] text-muted">{hint}</span>}
    </div>
  );
}

// ─── Barra con proyección ───
/** Tramo recorrido sólido + tramo restante rayado. El rayado siempre es proyección. */
export function ProjectionBar({
  done,
  total,
  from = 0,
  onBrand = false,
  label,
}: {
  done: number;
  total: number;
  /** Dónde empieza la barra (p. ej. el km del servicio anterior) */
  from?: number;
  onBrand?: boolean;
  label: string;
}) {
  const pct = total > from ? Math.min(100, Math.max(0, ((done - from) / (total - from)) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(total)}
      aria-valuenow={Math.round(Math.min(done, total))}
      className={cx("relative h-5 overflow-hidden rounded-full", onBrand ? "hatch-dark" : "hatch")}
      style={onBrand ? { boxShadow: "inset 0 0 0 2px var(--brand-dark)" } : undefined}
    >
      <motion.div
        className={cx("absolute inset-y-0 left-0 rounded-full", onBrand ? "bg-accent" : "bg-brand")}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      />
    </div>
  );
}

// ─── Hoja inferior ───
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const controls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center">
          <motion.div
            className="absolute inset-0"
            style={{ background: "color-mix(in srgb, var(--ink) 45%, transparent)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative w-full max-w-[480px] rounded-t-[32px] bg-bg px-5 pt-3"
            style={{
              paddingBottom: "max(20px, env(safe-area-inset-bottom, 0px))",
              maxHeight: "88dvh",
              overflowY: "auto",
              overscrollBehavior: "contain",
            }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose();
            }}
          >
            {/* Toda la cabecera (asa y título) sirve para arrastrar hacia abajo y cerrar. */}
            <div
              className="-mx-5 -mt-3 cursor-grab touch-none px-5 pt-3 select-none"
              style={{ paddingBottom: "var(--stack)" }}
              onPointerDown={(e) => controls.start(e)}
            >
              <span className="mx-auto mb-4 block h-1.5 w-11 rounded-full bg-track" />
              <h2 className="display text-[28px]" style={{ lineHeight: 1.15 }}>{title}</h2>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ─── Selector ───
export type PickerOption = { value: string; label?: string; hint?: string };

/**
 * Campo que abre una hoja con la lista de opciones. Reemplaza a las nubes de chips:
 * la pantalla muestra solo lo elegido y la lista aparece ordenada cuando se pide.
 * - Con más de 6 opciones (o si se puede escribir una nueva) aparece un buscador.
 * - `allowCustom`: lo que se escribe y no existe se puede usar tal cual.
 * - `clearable`: para campos opcionales, permite dejarlo vacío.
 */
export function Picker({
  label,
  title,
  value,
  onChange,
  options,
  placeholder = "Elegir",
  error,
  allowCustom,
  clearable,
}: {
  label: string;
  title?: string;
  value: string;
  onChange: (v: string) => void;
  options: PickerOption[];
  placeholder?: string;
  error?: string;
  /** Texto de ayuda del buscador cuando se puede crear, p. ej. "Buscar o escribir un lugar" */
  allowCustom?: string;
  clearable?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const q = norm(query);
  const shown = q ? options.filter((o) => norm(o.label ?? o.value).includes(q)) : options;
  const exact = options.some((o) => norm(o.label ?? o.value) === q || norm(o.value) === q);
  const canCreate = !!allowCustom && q.length > 0 && !exact;
  const searchable = !!allowCustom || options.length > 6;
  const current = options.find((o) => o.value === value);

  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (v: string) => {
    onChange(v);
    close();
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-invalid={error ? true : undefined}
        onClick={() => setOpen(true)}
        className={cx(
          "pressable flex min-w-0 flex-1 items-center gap-3 rounded-[20px] bg-surface px-[18px] py-3 text-left outline-2 -outline-offset-2",
          error ? "outline-danger-line" : "outline-transparent"
        )}
        style={{ outlineStyle: "solid" }}
      >
        <span className="min-w-0 flex-1">
          <span className={cx("block text-[13px]", error ? "text-danger-fg" : "text-muted")}>{error ?? label}</span>
          <span className={cx("mt-0.5 block truncate text-[17px] font-medium", !value && "text-muted")}>
            {value ? current?.label ?? value : placeholder}
          </span>
        </span>
        <CaretDownIcon size={18} weight="bold" className="shrink-0 text-muted" />
      </button>

      <Sheet open={open} onClose={close} title={title ?? label}>
        {searchable && (
          <form
            className="mb-3 flex items-center gap-2.5 rounded-[20px] bg-surface px-4 outline-2 -outline-offset-2 outline-transparent field-focus"
            style={{ outlineStyle: "solid" }}
            onSubmit={(e) => {
              e.preventDefault();
              if (canCreate) pick(query.trim());
              else if (q && shown.length === 1) pick(shown[0].value);
            }}
          >
            <MagnifyingGlassIcon size={18} weight="bold" className="shrink-0 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={allowCustom ?? "Buscar"}
              aria-label={allowCustom ?? "Buscar"}
              autoComplete="off"
              autoCapitalize="sentences"
              enterKeyHint="done"
              className="h-[52px] w-full min-w-0 border-0 bg-transparent text-[17px]"
            />
          </form>
        )}

        <ul role="listbox" aria-label={label} className="overflow-hidden rounded-3xl bg-surface">
          {canCreate && (
            <li>
              <button
                type="button"
                onClick={() => pick(query.trim())}
                className="pressable flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left text-tint-text"
              >
                <PlusIcon size={18} weight="bold" className="shrink-0" />
                <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">Usar «{query.trim()}»</span>
              </button>
            </li>
          )}
          {shown.map((o, i) => {
            const on = o.value === value;
            return (
              <li key={o.value} className={cx((i > 0 || canCreate) && "border-t border-bg")}>
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => pick(o.value)}
                  className="pressable flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className={cx("block text-[16px]", on ? "font-semibold" : "font-medium")}>
                      {o.label ?? o.value}
                    </span>
                    {o.hint && <span className="block text-[13px] text-muted">{o.hint}</span>}
                  </span>
                  {on && <CheckIcon size={20} weight="bold" className="shrink-0 text-tint-text" />}
                </button>
              </li>
            );
          })}
          {shown.length === 0 && !canCreate && (
            <li className="px-5 py-5 text-[15px] text-muted">
              {q ? "Nada coincide con lo que buscas." : allowCustom ? "Aún no hay ninguno guardado. Escribe el nombre arriba." : "Sin opciones."}
            </li>
          )}
        </ul>

        {clearable && value && (
          <button
            type="button"
            onClick={() => pick("")}
            className="mt-3 flex h-12 w-full items-center justify-center text-[15px] font-semibold text-muted"
          >
            Dejar vacío
          </button>
        )}
      </Sheet>
    </>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-[28px] bg-surface px-6 py-10 text-center">
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-tint text-tint-text">
        {icon}
      </span>
      <p className="text-[17px] font-semibold">{title}</p>
      <p className="mt-1 max-w-[30ch] text-sm text-muted" style={{ textWrap: "balance" }}>
        {body}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ─── Números que siempre caben ───
/** Reduce el tamaño de letra hasta que el contenido entre en una línea. */
export function Fit({
  children,
  className,
  min = 0.45,
}: {
  children: React.ReactNode;
  className?: string;
  min?: number;
}) {
  const outer = React.useRef<HTMLSpanElement>(null);
  const inner = React.useRef<HTMLSpanElement>(null);

  React.useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const fit = () => {
      i.style.fontSize = "";
      const base = parseFloat(getComputedStyle(i).fontSize);
      const ratio = o.clientWidth / i.scrollWidth;
      if (ratio < 1) i.style.fontSize = `${Math.max(min, ratio) * base}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(o);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  });

  return (
    <span ref={outer} className="block w-full min-w-0 overflow-hidden">
      <span ref={inner} className={cx("inline-block whitespace-nowrap", className)}>
        {children}
      </span>
    </span>
  );
}

/** Monto con "S/" pequeño; abrevia y se encoge si hace falta. */
export function Money({ value, className }: { value: number; className?: string }) {
  return (
    <Fit className={className}>
      <span style={{ fontSize: "0.6em", marginRight: "0.2em" }}>{value < 0 ? "−S/" : "S/"}</span>
      {compactAbs(value)}
    </Fit>
  );
}
