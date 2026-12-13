"use client";

import { useEffect } from "react";
import { useStore } from "@/store/useStore";

// Aplica la paleta elegida (Ajustes → Apariencia) al <html>.
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const palette = useStore((s) => s.settings?.palette ?? "2");

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.palette = palette;
    root.classList.remove("dark");
    const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", bg || "#f2f4ef");
  }, [palette]);

  return <>{children}</>;
}
