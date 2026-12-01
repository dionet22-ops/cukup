/** Simulation_Notice (superapp-v1 Requirement 16.7): shown on every Barangku and Jual & Berbagi screen. */

import { useT } from "../../i18n";

export function SimulationNotice() {
  const t = useT();
  return (
    <p
      role="note"
      data-testid="simulation-notice"
      className="flex flex-wrap items-center gap-2 rounded-xl bg-note p-3 text-sm text-ink"
    >
      <span className="rounded-full bg-tile px-2 py-0.5 text-xs font-medium">{t("simulation.badge")}</span>
      <span>{t("simulation.notice")}</span>
    </p>
  );
}
