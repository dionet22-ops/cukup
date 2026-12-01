/**
 * Module grid (superapp-v1 Requirement 2). Renders the Module_Registry as 4 columns by 2 rows.
 * A `soon` tile shows the "Segera" badge and carries its status in the accessible name.
 */

import { useState } from "react";
import { Link } from "react-router";

import { AppIcon } from "../components/icons";
import { useT } from "../i18n";
import { MODULES, opensSheet, type ModuleDef } from "./modules";
import { SoonSheet } from "./SoonSheet";

const TILE =
  "relative flex min-h-[76px] w-full flex-col items-center justify-center gap-1 rounded-[20px] bg-tile px-1 py-2 text-center text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function ModuleGrid({ modules = MODULES }: { modules?: readonly ModuleDef[] }) {
  const t = useT();
  const [open, setOpen] = useState<ModuleDef | null>(null);

  return (
    <>
      <ul aria-label={t("modules.title")} className="grid grid-cols-4 gap-2">
        {modules.map((m) => {
          const label = t(m.labelKey);
          const soon = m.status === "soon";
          const name = soon ? t("modules.soonA11y", { label }) : label;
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
                <button type="button" aria-label={name} aria-haspopup="dialog" className={TILE} onClick={() => setOpen(m)}>
                  {inner}
                </button>
              ) : (
                <Link to={m.route} aria-label={name} className={TILE}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {open?.soonKey ? (
        <SoonSheet labelKey={open.labelKey} soonKey={open.soonKey} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );
}
