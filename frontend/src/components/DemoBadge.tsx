/** Badge and exit action shown on every screen while the Demo_Slot is active (polish-v2 11.2, 11.6). */

import { useNavigate } from "react-router";

import { useT } from "../i18n";
import { isOfflineOnlyBuild } from "../lib/api";
import { useActiveSlot } from "../state/activeSlot";
import { exitDemo } from "../state/demoSlot";
import { useOffline } from "../state/offline";

export function DemoBadge() {
  const t = useT();
  const navigate = useNavigate();
  const slot = useActiveSlot();
  const offline = useOffline() || isOfflineOnlyBuild();
  if (slot !== "demo") return null;

  const exit = () => {
    exitDemo();
    // Personal home; RequireProfile sends to the first onboarding question when no profile exists.
    navigate("/app", { replace: true });
  };

  return (
    <div
      className="flex max-h-[52px] items-center justify-between gap-2 border-b border-line bg-note px-4 py-0.5 text-sm"
      data-testid="demo-badge"
    >
      <span className="min-w-0 font-semibold">{t(offline ? "demo.badgeOffline" : "demo.badge")}</span>
      <button
        type="button"
        onClick={exit}
        aria-label={t("demo.exitLabel")}
        className="min-h-11 rounded-xl border border-line bg-white px-3 font-semibold"
      >
        {t("demo.exit")}
      </button>
    </div>
  );
}
