"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircleIcon, WarningCircleIcon, WifiSlashIcon } from "@phosphor-icons/react";
import { NavBar } from "./NavBar";
import { useToasts } from "@/lib/toast";

const TAB_ROUTES = ["/", "/charges", "/maintenance", "/analytics"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const showNav = TAB_ROUTES.includes(pathname);
  const [offline, setOffline] = useState(false);
  const toasts = useToasts((s) => s.toasts);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[480px]">
      {/* Sin conexión: franja arriba que empuja el contenido, así no tapa botones ni avisos. */}
      <AnimatePresence initial={false}>
        {offline && (
          <motion.div
            key="offline"
            role="status"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden bg-warn-bg text-warn-fg"
          >
            <p
              className="flex items-center justify-center gap-2 px-5 pb-2.5 text-[13px] font-semibold"
              style={{ paddingTop: "max(10px, env(safe-area-inset-top, 0px))" }}
            >
              <WifiSlashIcon size={16} weight="bold" />
              Sin conexión. Ves lo último guardado y no se puede registrar
            </p>
          </motion.div>
        )}
      </AnimatePresence>
      {children}

      {showNav && <NavBar />}

      {/* Avisos: sin conexión y confirmaciones */}
      <div
        className="pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-5"
        style={{
          bottom: showNav
            ? "calc(var(--nav-bottom) + var(--nav-h) + 12px)"
            : "calc(max(16px, env(safe-area-inset-bottom, 0px)) + 96px)",
        }}
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              role="status"
              initial={{ opacity: 0, y: 16, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
              className={`flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
                t.tone === "ok" ? "bg-ink text-white" : "bg-danger-bg text-danger-fg"
              }`}
            >
              {t.tone === "ok" ? (
                <CheckCircleIcon size={20} weight="fill" className="text-accent" />
              ) : (
                <WarningCircleIcon size={20} weight="fill" />
              )}
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
