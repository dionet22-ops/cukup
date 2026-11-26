import type { ReactNode } from "react";

interface IslandProps {
  /** Show a leading dot. */
  dot?: boolean;
  /** Dot color on the black pill. */
  tone?: "default" | "up" | "save";
  className?: string;
  children: ReactNode;
}

const DOT_CLASS = {
  default: "bg-white",
  up: "bg-up-on-dark",
  save: "bg-save-on-dark",
} as const;

/** Black pill HUD: #0A0A0C background, white text, shadow, optional leading dot. */
export function Island({ dot = false, tone = "default", className = "", children }: IslandProps) {
  return (
    <div
      className={`inline-flex min-h-11 items-center gap-2 rounded-pill bg-island px-4 py-2 text-sm font-semibold text-white shadow-lg ${className}`.trim()}
    >
      {dot ? (
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[tone]}`} />
      ) : null}
      <span>{children}</span>
    </div>
  );
}
