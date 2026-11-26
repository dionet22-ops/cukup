import type { ElementType, ReactNode } from "react";
import { Link } from "react-router";

export type TileVariant = "white" | "colored" | "brand";
export type TileColor = "blue" | "coral" | "purple" | "teal" | "graphite";

interface TileProps {
  variant?: TileVariant;
  /** Only used with variant="colored". */
  color?: TileColor;
  /** Column span: 1 (default) to 4. Spans above 2 collapse to 2 on the 2-column layout. */
  span?: 1 | 2 | 3 | 4;
  /** Renders the tile as a router link (at least 44px target). */
  to?: string;
  as?: ElementType;
  className?: string;
  children: ReactNode;
}

const COLOR_CLASS: Record<TileColor, string> = {
  blue: "bg-tile-blue",
  coral: "bg-tile-coral",
  purple: "bg-tile-purple",
  teal: "bg-tile-teal",
  graphite: "bg-tile-graphite",
};

const SPAN_CLASS: Record<1 | 2 | 3 | 4, string> = {
  1: "",
  2: "col-span-2",
  3: "col-span-2 min-[760px]:col-span-3",
  4: "col-span-2 min-[760px]:col-span-4",
};

export function Tile({
  variant = "white",
  color = "blue",
  span = 1,
  to,
  as,
  className = "",
  children,
}: TileProps) {
  const surface =
    variant === "white"
      ? "bg-tile text-ink"
      : variant === "brand"
        ? "bg-brand-gradient text-white"
        : `${COLOR_CLASS[color]} tile-gloss text-white`;
  const classes = [
    "block min-h-11 min-w-11 rounded-tile p-4",
    surface,
    SPAN_CLASS[span],
    to ? "no-underline" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }
  const Component = as ?? "div";
  return <Component className={classes}>{children}</Component>;
}
