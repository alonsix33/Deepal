"use client";

import { create } from "zustand";

export interface Toast {
  id: number;
  message: string;
  tone: "ok" | "error";
}

interface ToastState {
  toasts: Toast[];
  push: (message: string, tone?: Toast["tone"]) => void;
  dismiss: (id: number) => void;
}

let seq = 0;

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push: (message, tone = "ok") => {
    const id = ++seq;
    set((s) => ({ toasts: [...s.toasts.slice(-1), { id, message, tone }] }));
    setTimeout(
      () => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      tone === "error" ? 5000 : 2600
    );
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  ok: (m: string) => useToasts.getState().push(m, "ok"),
  error: (m: string) => useToasts.getState().push(m, "error"),
};

/** Tras una validación fallida: lleva a la vista el primer campo marcado y avisa. */
export function revealFirstError(message = "Revisa lo marcado en rojo") {
  toast.error(message);
  requestAnimationFrame(() => {
    document
      .querySelector('[aria-invalid="true"], [data-invalid="true"]')
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  });
}
