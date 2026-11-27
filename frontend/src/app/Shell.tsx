/** App shell: header, offline indicator, content, bottom navigation (dapur-app task 16). */

import type { ComponentType, SVGProps } from "react";
import { Link, Navigate, Outlet } from "react-router";

import { TabBar } from "../components/bento/TabBar";
import { DemoBadge } from "../components/DemoBadge";
import { IconCloudOff, IconGear, IconHome, IconHourglass, IconRadar, IconWallet } from "../components/icons";
import { type MessageKey, useT } from "../i18n";
import { isOfflineOnlyBuild } from "../lib/api";
import { languageStore, useLanguage } from "../state/language";
import { useOffline } from "../state/offline";
import { useActiveProfile } from "../state/activeSlot";

const TABS: { id: string; to: string; label: MessageKey; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: "dapur", to: "/app", label: "tabs.dapur", Icon: IconHome },
  { id: "pasar", to: "/app/pasar", label: "tabs.pasar", Icon: IconRadar },
  { id: "uang", to: "/app/dompet", label: "tabs.uang", Icon: IconWallet },
  { id: "tunda", to: "/app/tunda", label: "tabs.tunda", Icon: IconHourglass },
];

export function LangToggle() {
  const t = useT();
  const lang = useLanguage();
  return (
    <button
      type="button"
      onClick={() => languageStore.set(lang === "id" ? "en" : "id")}
      aria-label={t("lang.switch")}
      className="min-h-11 min-w-11 rounded-xl border border-line px-3 text-sm font-semibold"
    >
      {t("lang.short")}
    </button>
  );
}

export function OfflineBanner() {
  const t = useT();
  const offline = useOffline() || isOfflineOnlyBuild();
  if (!offline) return null;
  return (
    <p role="status" className="flex items-center gap-2 bg-note px-4 py-2 text-sm" data-testid="offline-banner">
      <IconCloudOff width={18} height={18} />
      {t("offline.bannerNoId")}
    </p>
  );
}

/** Redirects to onboarding when no profile is stored (Requirement 3). */
export function RequireProfile() {
  const profile = useActiveProfile();
  if (!profile) return <Navigate to="/app/mulai" replace />;
  return <Shell />;
}

export function Shell() {
  const t = useT();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col" data-testid="app-container">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line bg-paper/95 px-4 py-2 backdrop-blur">
        <Link to="/app" className="flex min-h-11 items-center gap-2 font-bold text-brand">
          <img src="/icons/cukup.svg" alt="" width={28} height={28} />
          {t("app.name")}
        </Link>
        <div className="flex items-center gap-2">
          <LangToggle />
          <Link
            to="/app/pengaturan"
            aria-label={t("nav.settings")}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line"
          >
            <IconGear />
          </Link>
        </div>
      </header>
      <DemoBadge />
      <OfflineBanner />
      <main className="flex-1 px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-4 md:px-8">
        <Outlet />
      </main>
      <TabBar
        label={t("nav.main")}
        exactIds={["dapur"]}
        tabs={TABS.map(({ id, to, label, Icon }) => ({ id, to, label: t(label), icon: <Icon /> }))}
      />
    </div>
  );
}
