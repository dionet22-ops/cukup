/**
 * Module grid (superapp-v1 Requirement 2, buku-resep batch B). Renders the Module_Registry in two
 * groups: available modules as colored tiles, then a small "Segera hadir" label and the soon
 * modules as dashed tiles. Registry order is kept inside each group. A `soon` tile carries its
 * status in the accessible name and stays tappable.
 */

import { useState } from "react";
import { Link } from "react-router";

import { AppIcon } from "../components/icons";
import { useT } from "../i18n";
import { groupModules, MODULES, opensSheet, type ModuleDef, type ModuleId } from "./modules";
import { SoonSheet } from "./SoonSheet";

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const TILE = `flex min-h-[84px] w-full flex-col items-center justify-center gap-1.5 rounded-[18px] px-1 py-2 text-center text-[13px] font-bold ${FOCUS}`;
const SOON_TILE = `flex min-h-14 w-full items-center justify-center rounded-[14px] border border-dashed border-edge bg-transparent px-1 text-center text-[13px] font-semibold text-ink-muted ${FOCUS}`;

/** Presentation only: Dapur is green, Tunda is peach, the rest are white. */
const TONE: Partial<Record<ModuleId, string>> = {
  dapur: "bg-brand-soft text-green-deep",
  tunda: "bg-peach text-up",
};

export function ModuleGrid({ modules = MODULES }: { modules?: readonly ModuleDef[] }) {
  const t = useT();
  const [open, setOpen] = useState<ModuleDef | null>(null);
  const { available, soon: soonModules } = groupModules(modules);

  const tile = (m: ModuleDef) => {
    const label = t(m.labelKey);
    const soon = m.status === "soon";
    const name = soon ? t("modules.soonA11y", { label }) : label;
    const className = soon ? SOON_TILE : `${TILE} ${TONE[m.id] ?? "bg-card text-ink"}`;
    const inner = soon ? (
      <span className="break-words">{label}</span>
    ) : (
      <>
        <AppIcon name={m.icon} />
        <span className="break-words leading-tight">{label}</span>
      </>
    );
    return (
      <li key={m.id} className="flex">
        {opensSheet(m) ? (
          <button type="button" aria-label={name} aria-haspopup="dialog" className={className} onClick={() => setOpen(m)}>
            {inner}
          </button>
        ) : (
          <Link to={m.route} aria-label={name} className={className}>
            {inner}
          </Link>
        )}
      </li>
    );
  };

  return (
    <>
      <ul aria-label={t("modules.title")} className="m-0 grid list-none grid-cols-4 gap-2.5 p-0" data-testid="modules-available">
        {available.map(tile)}
      </ul>
      {soonModules.length > 0 ? (
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-[13px] font-bold text-ink-muted" data-testid="modules-soon-label">
            {t("modules.soonGroup")}
          </p>
          <ul aria-label={t("modules.soonGroup")} className="m-0 grid list-none grid-cols-3 gap-2 p-0" data-testid="modules-soon">
            {soonModules.map(tile)}
          </ul>
        </div>
      ) : null}
      {open?.soonKey ? (
        <SoonSheet labelKey={open.labelKey} soonKey={open.soonKey} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );
}
