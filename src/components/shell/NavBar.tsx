"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  HouseIcon,
  LightningIcon,
  WrenchIcon,
  ChartBarIcon,
} from "@phosphor-icons/react";

const TABS = [
  { href: "/", label: "Inicio", Icon: HouseIcon },
  { href: "/charges", label: "Cargas", Icon: LightningIcon },
  { href: "/maintenance", label: "Servicio", Icon: WrenchIcon },
  { href: "/analytics", label: "Stats", Icon: ChartBarIcon },
] as const;

const spring = { type: "spring", stiffness: 520, damping: 38, mass: 0.9 } as const;

// Barra flotante en píldora: decisión de producto de Alonso (la skill de
// diseño la desaconseja). El contenido reserva --nav-space para no quedar tapado.
export function NavBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 z-40 flex justify-center pointer-events-none"
      style={{ bottom: "var(--nav-bottom)" }}
    >
      <div
        className="pointer-events-auto flex items-center justify-between gap-1 rounded-full bg-ink px-2"
        style={{
          height: "var(--nav-h)",
          width: "min(calc(100vw - 72px), 340px)",
          boxShadow: "0 12px 32px -12px color-mix(in srgb, var(--ink) 55%, transparent)",
        }}
      >
        {TABS.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={active ? undefined : label}
              aria-current={active ? "page" : undefined}
              title={label}
              className="relative flex h-12 items-center justify-center rounded-full outline-offset-2"
              style={{
                color: active ? "var(--ink)" : "var(--nav-inactive)",
                minWidth: 48,
              }}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 rounded-full bg-accent"
                  transition={spring}
                />
              )}
              <motion.span
                layout
                transition={spring}
                className="relative flex items-center gap-2"
                style={{ padding: active ? "0 16px" : "0 12px" }}
              >
                <Icon size={24} weight={active ? "fill" : "regular"} />
                {active && (
                  <motion.span
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, delay: 0.06 }}
                    className="text-sm font-semibold"
                  >
                    {label}
                  </motion.span>
                )}
              </motion.span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
