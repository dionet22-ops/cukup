import { Card } from "../components/layout";
import { type MessageKey, useT } from "../i18n";

/** Temporary screen for micro-apps built in later tasks (19 to 24). */
export function Placeholder({ title }: { title: MessageKey }) {
  const t = useT();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t(title)}</h1>
      <Card title={t("placeholder.title")}>
        <p className="text-ink-soft">{t("placeholder.body")}</p>
      </Card>
    </div>
  );
}
