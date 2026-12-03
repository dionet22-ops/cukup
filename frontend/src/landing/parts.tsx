/** Small shared pieces of the landing sections (bento-ui task 6.2). */

import type { ReactNode } from "react";

import type { EngineInt } from "../lib/money";
import { direction } from "../lib/money";

/** Placeholder while a demo value loads or when the bundle has no answer. */
export function Pending() {
  return (
    <span aria-label="Loading" className="tabular">
      {"\u2026"}
    </span>
  );
}

/** Color class for a cost direction: increases in the cost color, decreases in the saving color. */
export function toneClass(value: EngineInt, surface: "light" | "dark"): string {
  const dir = direction(value);
  if (dir === "up") return surface === "dark" ? "text-up-on-dark" : "text-up";
  if (dir === "down") return surface === "dark" ? "text-save-on-dark" : "text-down";
  return "";
}

export function SectionHeading({ id, children, sub }: { id: string; children: ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 id={id} className="text-3xl font-extrabold min-[760px]:text-4xl">
        {children}
      </h2>
      {sub ? <p className="mt-1 max-w-2xl text-ink-soft">{sub}</p> : null}
    </div>
  );
}
