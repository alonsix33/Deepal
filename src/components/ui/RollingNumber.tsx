"use client";

import { useEffect, useState } from "react";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * Número que rueda dígito por dígito, como un odómetro mecánico.
 * `text` ya viene formateado ("4,512" o "S/ 0.36"); solo ruedan los dígitos.
 */
export function RollingNumber({ text, className }: { text: string; className?: string }) {
  const [shown, setShown] = useState(() => text.replace(/\d/g, "0"));

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(text));
    return () => cancelAnimationFrame(id);
  }, [text]);

  const chars = shown.padStart(text.length, " ").split("");

  return (
    <span className={className} style={{ display: "inline-flex" }}>
      <span className="sr-only">{text}</span>
      {chars.map((ch, i) => {
        const fromRight = chars.length - i;
        if (!/\d/.test(ch)) {
          return (
            <span key={`s${fromRight}`} aria-hidden style={{ whiteSpace: "pre" }}>
              {ch}
            </span>
          );
        }
        return (
          <span
            key={`d${fromRight}`}
            aria-hidden
            style={{ display: "inline-block", height: "1em", overflow: "hidden", lineHeight: 1 }}
          >
            <span
              style={{
                display: "block",
                transform: `translateY(-${Number(ch) * 10}%)`,
                transition: `transform ${900 + fromRight * 90}ms cubic-bezier(0.22, 1, 0.36, 1)`,
              }}
            >
              {DIGITS.map((d) => (
                <span key={d} style={{ display: "block", height: "1em", lineHeight: 1 }}>
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
