/**
 * superapp-v1 task 7.1 (R16.1, 16.7, 16.9): Barangku list. Items are added by name and stored on
 * this device only. No child's name, address or location is asked for.
 */

import { useState } from "react";
import { Link } from "react-router";

import { EmptyState } from "../../components/layout";
import { useT } from "../../i18n";
import { activeBarangkuStore, useActiveBarangku, useActiveListings } from "../../state/activeSlot";
import { NAME_MAX, activeListingFor, addItem } from "./model";
import { SimulationNotice } from "./SimulationNotice";

export function Barangku() {
  const t = useT();
  const items = useActiveBarangku();
  const listings = useActiveListings();
  const [name, setName] = useState("");
  const [error, setError] = useState(false);

  const add = () => {
    const result = addItem(activeBarangkuStore().get(), {
      id: crypto.randomUUID(),
      name,
      createdAt: new Date().toISOString(),
    });
    if (!result.ok) {
      setError(true);
      return;
    }
    activeBarangkuStore().set(result.items);
    setName("");
    setError(false);
  };

  return (
    <div className="space-y-4" data-testid="barangku-page">
      <h1 className="text-2xl font-bold">{t("modules.barangku")}</h1>
      <SimulationNotice />
      <p className="text-sm text-ink-soft">{t("barangku.intro")}</p>

      <form
        className="space-y-3 rounded-3xl bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <h2 className="text-lg font-semibold">{t("barangku.add")}</h2>
        <label className="block text-sm font-semibold">
          {t("barangku.name")}
          <input
            value={name}
            maxLength={NAME_MAX + 20}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={error}
            aria-describedby={error ? "barangku-name-error" : undefined}
            className="mt-1 block min-h-11 w-full rounded-xl border border-edge bg-white px-3 text-ink"
          />
        </label>
        {error ? (
          <p id="barangku-name-error" role="alert" className="text-sm">
            {t("barangku.nameError")}
          </p>
        ) : null}
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-brand-ink"
        >
          {t("barangku.addButton")}
        </button>
      </form>

      {items.length === 0 ? (
        <EmptyState>{t("barangku.empty")}</EmptyState>
      ) : (
        <section aria-label={t("barangku.list")} className="space-y-2">
          <ul className="space-y-2">
            {items.map((item) => {
              const active = activeListingFor(listings, item.id);
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-card p-3"
                >
                  <div>
                    <p className="font-semibold">
                      {item.name}
                      {item.sample ? (
                        <span
                          data-testid="sample-badge"
                          className="ml-2 rounded-full bg-tile px-2 py-0.5 text-xs font-medium text-ink-soft"
                        >
                          {t("simulation.badge")}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-sm text-ink-soft">
                      {active ? t(`listing.status.${active.status}`) : t("barangku.noListing")}
                    </p>
                  </div>
                  {active ? null : (
                    <Link
                      to={`/app/jual?item=${encodeURIComponent(item.id)}`}
                      aria-label={t("barangku.offer", { name: item.name })}
                      className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-medium"
                    >
                      {t("barangku.offerShort")}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
