/**
 * Module_Registry (superapp-v1 Requirement 2). The single source for tile labels, icons, routes and
 * status. No screen keeps a second list of modules.
 */

import type { AppIconName } from "../components/icons";
import type { MessageKey } from "../i18n";

export type ModuleStatus = "available" | "soon";

export type ModuleId = "dapur" | "belanja" | "stok" | "barangku" | "jual" | "uang" | "tagihan" | "tunda";

export interface ModuleDef {
  id: ModuleId;
  /** i18n key of the tile label. */
  labelKey: MessageKey;
  icon: AppIconName;
  route: string;
  status: ModuleStatus;
  /** i18n key of the Soon_Sheet text. Belanja has none: its tile opens the closed page instead. */
  soonKey?: MessageKey;
}

/** Fixed order of eight: it is the reading order of the 4 x 2 grid. */
export const MODULES: readonly ModuleDef[] = [
  { id: "dapur", labelKey: "modules.dapur", icon: "dapur", route: "/app/dapur", status: "available" },
  { id: "belanja", labelKey: "modules.belanja", icon: "belanja", route: "/app/belanja", status: "soon" },
  {
    id: "stok",
    labelKey: "modules.stok",
    icon: "stok-rumah",
    route: "/app/stok",
    status: "soon",
    soonKey: "modules.stok.soon",
  },
  { id: "barangku", labelKey: "modules.barangku", icon: "barangku", route: "/app/barangku", status: "available" },
  { id: "jual", labelKey: "modules.jual", icon: "jual-berbagi", route: "/app/jual", status: "available" },
  { id: "uang", labelKey: "modules.uang", icon: "uang", route: "/app/dompet", status: "available" },
  {
    id: "tagihan",
    labelKey: "modules.tagihan",
    icon: "tagihan",
    route: "/app/tagihan",
    status: "soon",
    soonKey: "modules.tagihan.soon",
  },
  { id: "tunda", labelKey: "modules.tunda", icon: "tunda", route: "/app/tunda", status: "available" },
];

/** Beranda grouping (UX fix 4): available modules first, then the soon ones; registry order inside each group. */
export function groupModules(modules: readonly ModuleDef[]): { available: ModuleDef[]; soon: ModuleDef[] } {
  return {
    available: modules.filter((m) => m.status === "available"),
    soon: modules.filter((m) => m.status === "soon"),
  };
}

/** A `soon` module opens a Soon_Sheet unless it has no sheet text; Belanja navigates to its page. */
export function opensSheet(m: ModuleDef): boolean {
  return m.status === "soon" && m.soonKey !== undefined;
}
