/**
 * Module grid (superapp-v1 Requirement 2). Renders the Module_Registry in two groups: available
 * modules first, then a small "Segera hadir" label and the soon modules in a muted style. Registry
 * order is kept inside each group. A `soon` tile shows the "Segera" badge and carries its status in
 * the accessible name; it stays tappable.
 */

import { useState } from "react";
import { Link } from "react-router";

import { AppIcon } from "../components/icons";
import { useT } from "../i18n";
import { groupModules, MODULES, opensSheet, type ModuleDef } from "./modules";
import { SoonSheet } from "./SoonSheet";

const TILE =
  "relative flex min-h-[76px] w-full flex-col items-center justify-center gap-1 rounded-[20px] bg-tile px-1 py-2 text-center text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const TILE_SOON = `${TILE} opacity-70`;

export function ModuleGrid({ modules = MODULES }: { modules?: readonly ModuleDef[] }) {
  const t = useT();
  const [open, setOpen] = useState<ModuleDef | null>(null);
  const { available, soon: soonModules } = groupModules(modules);

  const tile = (m: ModuleDef) => {
    const label = t(m.labelKey);
    const soon = m.status === "soon";
    const name = soon ? t("modules.soonA11y", { label }) : label;
    const className = soon ? TILE_SOON : TILE;
    const inner = (
      <>
        <AppIcon name={m.icon} />
        <span className="break-words text-xs font-medium leading-tight">{label}</span>
        {soon ? (
          <span className="rounded-full bg-card px-1.5 text-[10px] font-medium leading-4 text-ink-soft">
            {t("modules.soonBadge")}
          </span>
        ) : null}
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
      <ul aria-label={t("modules.title")} className="grid grid-cols-4 gap-2" data-testid="modules-available">
        {available.map(tile)}
      </ul>
      {soonModules.length > 0 ? (
        <>
          <p className="mt-4 mb-2 text-xs font-medium text-ink-soft" data-testid="modules-soon-label">
            {t("modules.soonGroup")}
          </p>
          <ul aria-label={t("modules.soonGroup")} className="grid grid-cols-4 gap-2" data-testid="modules-soon">
            {soonModules.map(tile)}
          </ul>
        </>
      ) : null}
      {open?.soonKey ? (
        <SoonSheet labelKey={open.labelKey} soonKey={open.soonKey} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );
}
