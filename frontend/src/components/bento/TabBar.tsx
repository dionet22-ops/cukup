import type { ReactNode } from "react";
import { NavLink } from "react-router";

export interface TabItem {
  id: string;
  to: string;
  label: string;
  icon?: ReactNode;
}

interface TabBarProps {
  tabs: readonly TabItem[];
  /** Accessible name of the navigation landmark. */
  label?: string;
  /** Tab ids that match only their exact path (e.g. the home tab at /app). */
  exactIds?: readonly string[];
}

/** Floating black pill navigation. The active tab is white. */
export function TabBar({ tabs, label = "Menu utama", exactIds = [] }: TabBarProps) {
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit max-w-[calc(100%-24px)] items-center gap-1 rounded-pill bg-island p-1 shadow-xl"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.id}
          to={tab.to}
          end={exactIds.includes(tab.id)}
          className={({ isActive }) =>
            `flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-pill px-4 text-sm font-semibold no-underline ${
              isActive ? "bg-white text-ink" : "text-white"
            }`
          }
        >
          {tab.icon ? <span aria-hidden="true">{tab.icon}</span> : null}
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
