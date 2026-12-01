/** Bottom_Nav (superapp-v1 Requirement 4): white bar with Beranda, Daftar, Uang and Profil. */

import { NavLink } from "react-router";

import { type MessageKey, useT } from "../i18n";
import { AppIcon, type AppIconName } from "./icons";

const ITEMS: { id: string; to: string; label: MessageKey; icon: AppIconName; end?: boolean }[] = [
  { id: "beranda", to: "/app", label: "bottomNav.beranda", icon: "beranda", end: true },
  { id: "daftar", to: "/app/daftar", label: "bottomNav.daftar", icon: "daftar" },
  { id: "uang", to: "/app/dompet", label: "bottomNav.uang", icon: "uang" },
  { id: "profil", to: "/app/pengaturan", label: "bottomNav.profil", icon: "profil" },
];

export function BottomNav() {
  const t = useT();
  return (
    <nav
      aria-label={t("nav.main")}
      className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px] border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="m-0 flex list-none items-stretch justify-around p-0">
        {ITEMS.map((item) => (
          <li key={item.id} className="flex-1">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold no-underline ${
                  isActive ? "text-brand" : "text-ink-soft"
                }`
              }
            >
              <span aria-hidden="true">
                <AppIcon name={item.icon} />
              </span>
              <span>{t(item.label)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
