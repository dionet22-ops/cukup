import { type ReactNode, useEffect, useRef } from "react";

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

/** polish-v2 R12.6: the black pill holds status text of at most this many characters, on one line. */
export const ISLAND_MAX_CHARS = 24;

/** Black pill HUD: #0A0A0C background, white text, shadow, optional leading dot. */
export function Island({ dot = false, tone = "default", className = "", children }: IslandProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const text = ref.current?.textContent ?? "";
    if (import.meta.env.DEV && text.length > ISLAND_MAX_CHARS) {
      console.warn(`Island text is ${text.length} characters (max ${ISLAND_MAX_CHARS}): "${text}"`);
    }
  });
  return (
    <div
      ref={ref}
      className={`inline-flex min-h-11 max-w-full items-center gap-2 whitespace-nowrap rounded-pill bg-island px-4 py-2 text-sm font-semibold text-white shadow-lg ${className}`.trim()}
    >
      {dot ? (
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[tone]}`} />
      ) : null}
      <span>{children}</span>
    </div>
  );
}
