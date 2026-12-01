/** Per-section error boundary and loading placeholder (superapp-v1 Requirements 3.6, 3.7). */

import { Component, type ReactNode, Suspense } from "react";

import { useT } from "../i18n";

function SectionLoading() {
  const t = useT();
  return (
    <div role="status" className="min-h-16 animate-pulse rounded-[20px] bg-tile p-4 text-sm text-ink-soft">
      {t("beranda.sectionLoading")}
    </div>
  );
}

function SectionError() {
  const t = useT();
  return (
    <div role="alert" className="rounded-[20px] bg-card p-4 text-sm text-ink-soft">
      {t("beranda.sectionError")}
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <SectionError /> : this.props.children;
  }
}

export function Section({ children }: { children: ReactNode }) {
  return (
    <Boundary>
      <Suspense fallback={<SectionLoading />}>{children}</Suspense>
    </Boundary>
  );
}
