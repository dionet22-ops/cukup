/** Original line icons drawn for Cukup (24×24, currentColor). Decorative unless labelled. */

import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { title?: string };

function Svg({ title, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export const IconHome = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" />
  </Svg>
);
export const IconCalendar = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="5" width="16" height="15" rx="2" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </Svg>
);
export const IconWallet = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
    <path d="M4 7l11-3v3M16 13h2" />
  </Svg>
);
export const IconRadar = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="4" />
    <path d="M12 12l5-5" />
  </Svg>
);
export const IconHourglass = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 4h10M7 20h10M8 4c0 5 8 5 8 8s-8 3-8 8M16 4c0 5-8 5-8 8s8 3 8 8" />
  </Svg>
);
export const IconGear = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M18.5 10.1L20.9 10.6L20.9 13.4L18.5 13.9L17.9 15.3L19.3 17.3L17.3 19.3L15.3 17.9L13.9 18.5L13.4 20.9L10.6 20.9L10.1 18.5L8.7 17.9L6.7 19.3L4.7 17.3L6.1 15.3L5.5 13.9L3.1 13.4L3.1 10.6L5.5 10.1L6.1 8.7L4.7 6.7L6.7 4.7L8.7 6.1L10.1 5.5L10.6 3.1L13.4 3.1L13.9 5.5L15.3 6.1L17.3 4.7L19.3 6.7L17.9 8.7z" />
  </Svg>
);
export const IconArrowUp = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Svg>
);
export const IconArrowDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </Svg>
);
export const IconFlat = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14M15 8l4 4-4 4" />
  </Svg>
);
export const IconCheck = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M8.5 12.5l2.5 2.5 4.5-5" />
  </Svg>
);
export const IconTilde = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 13c2-3 4-3 7 0s5 3 7 0" />
  </Svg>
);
export const IconPerson = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c1-4 4-6 7-6s6 2 7 6" />
  </Svg>
);
export const IconClock = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </Svg>
);
export const IconCog = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3" />
  </Svg>
);
export const IconCloudOff = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6.2 9.5 4.3 4.3 0 0 0 7 18zM4 4l16 16" />
  </Svg>
);
export const IconChevron = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);
export const IconPlus = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconMinus = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14" />
  </Svg>
);

// superapp-v1 module and nav icons (same 24x24 stroke style).
export const IconDapur = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 11h20M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4" />
  </Svg>
);
export const IconBelanja = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" />
  </Svg>
);
export const IconStokRumah = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 20V9l8-5 8 5v11zM4 14h16M9 14v6M15 14v6" />
  </Svg>
);
export const IconBarangku = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="9" width="16" height="11" rx="2" />
    <path d="M8 9V6a4 4 0 0 1 8 0v3M10 14h4" />
  </Svg>
);
export const IconJualBerbagi = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 8h11l-3-3M17 16H6l3 3" />
  </Svg>
);
export const IconTagihan = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />
  </Svg>
);
export const IconDaftar = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
  </Svg>
);

export type AppIconName =
  | "dapur"
  | "belanja"
  | "stok-rumah"
  | "barangku"
  | "jual-berbagi"
  | "uang"
  | "tagihan"
  | "tunda"
  | "beranda"
  | "daftar"
  | "profil";

const APP_ICONS: Record<AppIconName, (p: IconProps) => ReactNode> = {
  dapur: IconDapur,
  belanja: IconBelanja,
  "stok-rumah": IconStokRumah,
  barangku: IconBarangku,
  "jual-berbagi": IconJualBerbagi,
  uang: IconWallet,
  tagihan: IconTagihan,
  tunda: IconHourglass,
  beranda: IconHome,
  daftar: IconDaftar,
  profil: IconPerson,
};

/** One entry point for every module and nav icon. Decorative unless `title` is given. */
export function AppIcon({ name, ...rest }: IconProps & { name: AppIconName }) {
  return <>{APP_ICONS[name](rest)}</>;
}

// Dish illustrations (simple original pictograms chosen from recipe tags).
export const DishEgg = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="12" cy="13" rx="6" ry="7" />
    <circle cx="12" cy="14" r="2.5" />
  </Svg>
);
export const DishDrumstick = (p: IconProps) => (
  <Svg {...p}>
    <path d="M14 4a6 6 0 0 1 4 10l-4 1-3 3a2 2 0 1 1-3-3l3-3 1-4a6 6 0 0 1 2-4z" />
  </Svg>
);
export const DishBowl = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12h18a9 9 0 0 1-18 0zM8 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4" />
  </Svg>
);
export const DishLeaf = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 19c0-8 5-14 14-14 0 9-6 14-14 14zM5 19l7-7" />
  </Svg>
);
export const DishBlock = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="7" width="14" height="10" rx="2" />
    <path d="M8 10h.01M12 12h.01M16 10h.01M10 14h.01M14 14h.01" />
  </Svg>
);
export const DishPot = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h20M9 6h6" />
  </Svg>
);
