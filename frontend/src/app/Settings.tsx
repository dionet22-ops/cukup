/** Settings: language, edit profile, reset device data, about the data (task 16.4). */

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { Card } from "../components/layout";
import { useT } from "../i18n";
import { clearAll } from "../lib/storage";
import { languageStore, useLanguage } from "../state/language";
import { reloadAllStores } from "../state/store";

export function Settings() {
  const t = useT();
  const lang = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const reset = () => {
    clearAll();
    reloadAllStores();
    queryClient.clear();
    navigate("/app/mulai", { replace: true });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("settings.title")}</h1>
      <Card title={t("settings.language")}>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{t("settings.language")}</legend>
          {(["id", "en"] as const).map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="lang"
                checked={lang === value}
                onChange={() => languageStore.set(value)}
                className="h-5 w-5 accent-brand"
              />
              {t(value === "id" ? "settings.langId" : "settings.langEn")}
            </label>
          ))}
        </fieldset>
      </Card>
      <Card>
        <Link to="/app/mulai" className="flex min-h-11 items-center font-medium text-brand underline">
          {t("settings.editProfile")}
        </Link>
      </Card>
      <Card title={t("settings.about")}>
        <p className="text-sm text-ink-soft">{t("settings.aboutBody")}</p>
      </Card>
      <Card>
        {confirming ? (
          <div className="space-y-3">
            <p>{t("settings.resetConfirm")}</p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="min-h-11 flex-1 rounded-xl border border-line font-medium"
              >
                {t("settings.resetNo")}
              </button>
              <button
                type="button"
                onClick={reset}
                className="min-h-11 flex-1 rounded-xl bg-up font-medium text-brand-ink"
              >
                {t("settings.resetYes")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="min-h-11 w-full rounded-xl border border-line font-medium"
          >
            {t("settings.reset")}
          </button>
        )}
      </Card>
    </div>
  );
}
