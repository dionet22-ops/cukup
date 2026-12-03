import type { ReactNode } from "react";

interface BentoGridProps {
  children: ReactNode;
  className?: string;
}

/** 2 columns below 760px, 4 columns from 760px. Gap comes from the tile-gap token. */
export function BentoGrid({ children, className = "" }: BentoGridProps) {
  return (
    <div className={`grid grid-cols-2 gap-tile-gap min-[760px]:grid-cols-4 ${className}`.trim()}>
      {children}
    </div>
  );
}
