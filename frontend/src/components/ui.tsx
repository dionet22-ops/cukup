/**
 * Shared surface pieces of the Buku Resep look (buku-resep batch B): Card, Tabs, StatCard and
 * SectionTitle. Pages compose these instead of copying classes. Presentation only: none of them
 * reads or derives a number; callers pass in text or already formatted Engine values.
 */

import type { KeyboardEvent, ReactNode } from "react";

export type CardTone = "white" | "sage" | "soft" | "peach" | "note" | "dark" | "brand";

const TONE_CLASS: Record<CardTone, string> = {
  white: "bg-card text-ink",
  sage: "bg-brand-soft text-ink",
  soft: "bg-sage-soft text-ink",
  peach: "bg-peach text-ink",
  note: "bg-note text-ink",
  dark: "bg-tile-graphite text-white",
  brand: "bg-brand text-brand-ink",
};

const SHADOW = "shadow-[0_1px_2px_rgba(11,12,16,.04),0_6px_18px_rgba(11,12,16,.06)]";

/** White (or tinted) surface with a 20 px radius and a soft shadow. */
export function Card({
  title,
  action,
  children,
  className = "",
  headingLevel = 2,
  tone = "white",
  dashed = false,
  ...rest
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
  tone?: CardTone;
  /** Dashed outline instead of a fill, for an empty slot or a "pick one" placeholder. */
  dashed?: boolean;
  "data-testid"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const surface = dashed ? "border-2 border-dashed border-edge text-ink" : `${TONE_CLASS[tone]} ${tone === "white" ? SHADOW : ""}`;
  return (
    <section className={`rounded-[20px] p-4 ${surface} ${className}`} {...rest}>
      {title || action ? (
        <div className="mb-3 flex items-start justify-between gap-2">
          {title ? <Heading className="text-lg font-bold">{title}</Heading> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export interface TabDef<Id extends string> {
  id: Id;
  label: string;
}

/**
 * Segmented tabs: a grey track with the active tab in brand green. `idPrefix` builds the ids
 * `<prefix>-tab-<id>` and `<prefix>-panel-<id>` so the page can wire `aria-controls` panels.
 * Arrow keys move between tabs (roving tabindex).
 */
export function Tabs<Id extends string>({
  tabs,
  value,
  onChange,
  label,
  idPrefix,
}: {
  tabs: readonly TabDef<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  label: string;
  idPrefix: string;
}) {
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = tabs.length;
    const next =
      event.key === "ArrowRight" ? tabs[(index + 1) % count] : event.key === "ArrowLeft" ? tabs[(index + count - 1) % count] : undefined;
    if (!next) return;
    event.preventDefault();
    onChange(next.id);
    document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      className="grid gap-1 rounded-2xl bg-[#E8E7E3] p-1"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab, i) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${tab.id}`}
          aria-selected={value === tab.id}
          aria-controls={`${idPrefix}-panel-${tab.id}`}
          tabIndex={value === tab.id ? 0 : -1}
          onClick={() => onChange(tab.id)}
          onKeyDown={(e) => move(e, i)}
          className={`min-h-11 rounded-xl px-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
            value === tab.id ? "bg-brand font-bold text-brand-ink" : "font-semibold text-ink-soft"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export type StatTone = "white" | "sage" | "peach";

const STAT_CLASS: Record<StatTone, { box: string; value: string; label: string }> = {
  white: { box: "bg-card", value: "text-ink", label: "text-ink-muted" },
  sage: { box: "bg-brand-soft", value: "text-green-deep", label: "text-green-deep" },
  peach: { box: "bg-peach", value: "text-up", label: "text-up" },
};

/** Small counter tile: a big value over a short label. */
export function StatCard({
  value,
  label,
  tone = "white",
  testId,
}: {
  value: ReactNode;
  label: string;
  tone?: StatTone;
  testId?: string;
}) {
  const c = STAT_CLASS[tone];
  return (
    <div className={`flex flex-col gap-0.5 rounded-2xl p-3 ${c.box}`} data-testid={testId}>
      <b className={`text-[22px] leading-tight ${c.value}`}>{value}</b>
      <span className={`text-xs ${c.label}`}>{label}</span>
    </div>
  );
}

/** Section heading with an optional colored dot (Daftar groups) and an optional trailing action. */
export function SectionTitle({
  children,
  dotClass,
  level = 2,
  action,
  id,
  className = "",
}: {
  children: ReactNode;
  /** Background class of the dot, for example `bg-sage-strong`. */
  dotClass?: string;
  level?: 2 | 3 | 4;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  const Heading = level === 2 ? "h2" : level === 3 ? "h3" : "h4";
  const size = level === 4 ? "text-[15px]" : "text-[17px]";
  return (
    <div className={`flex items-center justify-between gap-2 ${className}`}>
      <Heading id={id} className={`m-0 flex items-center gap-2 font-bold ${size}`}>
        {dotClass ? <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} /> : null}
        {children}
      </Heading>
      {action}
    </div>
  );
}
