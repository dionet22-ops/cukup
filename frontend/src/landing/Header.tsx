import { Link } from "react-router";

const NAV = [
  { href: "#overview", label: "Overview" },
  { href: "#why", label: "Why Cukup" },
  { href: "#apps", label: "Apps" },
  { href: "#how", label: "How it works" },
] as const;

export function Header() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 py-4">
      <p className="text-2xl font-extrabold tracking-tight">cukup.</p>
      <nav aria-label="Sections" className="order-3 flex w-full min-w-0 gap-1 overflow-x-auto min-[760px]:order-none min-[760px]:w-auto">
        {NAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink-soft"
          >
            {item.label}
          </a>
        ))}
      </nav>
      <Link
        to="/app"
        className="inline-flex min-h-11 items-center rounded-full bg-island px-5 text-sm font-semibold text-white"
      >
        Open the app
      </Link>
    </header>
  );
}
