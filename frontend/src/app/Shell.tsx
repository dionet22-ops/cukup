/** App shell: header, offline indicator, content, bottom navigation (dapur-app task 16). */

import { useQuery } from "@tanstack/react-query";
import type { ComponentType, SVGProps } from "react";
import { Link, NavLink, Navigate, Outlet } from "react-router";

import { IconCalendar, IconCloudOff, IconGear, IconHome, IconHourglass, IconRadar, IconWallet } from "../components/icons";
import { type MessageKey, useT } from "../i18n";
import { demoSnapshotId, isOfflineOnlyBuild } from "../lib/api";
import { languageStore, useLanguage } from "../state/language";
import { useOffline } from "../state/offline";
import { useProfile } from "../state/profile";

const NAV: { to: string; label: MessageKey; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { to: "/", label: "nav.home", Icon: IconHome },
  { to: "/rencana", label: "nav.plan", Icon: IconCalendar },
  { to: "/dompet", label: "nav.wallet", Icon: IconWallet },
  { to: "/radar", label: "nav.radar", Icon: IconRadar },
  { to: "/tunda", label: "nav.wait", Icon: IconHourglass },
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
  const snapshot = useQuery({ queryKey: ["demo-snapshot"], queryFn: demoSnapshotId, enabled: offline });
  if (!offline) return null;
  return (
    <p role="status" className="flex items-center gap-2 bg-note px-4 py-2 text-sm" data-testid="offline-banner">
      <IconCloudOff width={18} height={18} />
      {snapshot.data ? t("offline.banner", { snapshot: snapshot.data }) : t("offline.bannerNoId")}
    </p>
  );
}

/** Redirects to onboarding when no profile is stored (Requirement 3). */
export function RequireProfile() {
  const profile = useProfile();
  if (!profile) return <Navigate to="/mulai" replace />;
  return <Shell />;
}

export function Shell() {
  const t = useT();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line bg-paper/95 px-4 py-2 backdrop-blur">
        <Link to="/" className="flex min-h-11 items-center gap-2 font-bold text-brand">
          <img src="/icons/cukup.svg" alt="" width={28} height={28} />
          {t("app.name")}
        </Link>
        <div className="flex items-center gap-2">
          <LangToggle />
          <Link
            to="/pengaturan"
            aria-label={t("nav.settings")}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line"
          >
            <IconGear />
          </Link>
        </div>
      </header>
      <OfflineBanner />
      <main className="flex-1 px-4 pb-28 pt-4">
        <Outlet />
      </main>
      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto flex max-w-md">
          {NAV.map(({ to, label, Icon }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${
                    isActive ? "font-semibold text-brand" : "text-ink-soft"
                  }`
                }
              >
                <Icon />
                {t(label)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
