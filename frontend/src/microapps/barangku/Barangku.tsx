/**
 * superapp-v1 task 7.1 (R16.1, 16.7, 16.9): Barangku list, restyled for buku-resep batch B as a
 * grid of item cards with "Tawarkan". Items are added by name and stored on this device only. No
 * child's name, address or location is asked for.
 */

import { useState } from "react";
import { Link } from "react-router";

import { AppIcon } from "../../components/icons";
import { EmptyState } from "../../components/layout";
import { Card } from "../../components/ui";
import { useT } from "../../i18n";
import { activeBarangkuStore, useActiveBarangku, useActiveListings } from "../../state/activeSlot";
import { NAME_MAX, activeListingFor, addItem } from "./model";
import { SimulationNotice } from "./SimulationNotice";

/** Header tint of each item card, cycled by position (presentation only). */
const TINTS = ["bg-peach text-up", "bg-sage text-green-deep", "bg-cream text-badge-reference-fg"] as const;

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
      <div className="flex flex-col gap-0.5">
        <h1 className="text-[28px] font-extrabold leading-tight">{t("modules.barangku")}</h1>
        <p className="text-sm text-ink-muted">{t("barangku.intro")}</p>
      </div>
      <SimulationNotice />

      {items.length === 0 ? <EmptyState>{t("barangku.empty")}</EmptyState> : null}

      <section aria-label={t("barangku.list")}>
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
          {items.map((item, index) => {
            const active = activeListingFor(listings, item.id);
            return (
              <li key={item.id} className="flex">
                <article className="flex w-full flex-col overflow-hidden rounded-[20px] bg-card shadow-[0_1px_2px_rgba(11,12,16,.04),0_6px_18px_rgba(11,12,16,.06)]">
                  <div
                    aria-hidden="true"
                    className={`flex h-[110px] items-center justify-center ${TINTS[index % TINTS.length]}`}
                  >
                    <AppIcon name="barangku" width={44} height={44} />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3 pt-2.5">
                    <b className="text-[15px] leading-snug">{item.name}</b>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                      {item.sample ? (
                        <span data-testid="sample-badge" className="rounded-full bg-page px-2 py-0.5 font-medium">
                          {t("simulation.badge")}
                        </span>
                      ) : null}
                      <span>{active ? t(`listing.status.${active.status}`) : t("barangku.noListing")}</span>
                    </div>
                    {active ? null : (
                      <Link
                        to={`/app/jual?item=${encodeURIComponent(item.id)}`}
                        aria-label={t("barangku.offer", { name: item.name })}
                        className="mt-auto flex min-h-11 items-center justify-center rounded-xl bg-brand text-sm font-extrabold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        {t("barangku.offerShort")}
                      </Link>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
          <li className="flex">
            <Card dashed className="flex w-full flex-col justify-center gap-2">
              <form
                className="flex flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  add();
                }}
              >
                <h2 className="text-xs font-bold text-ink-soft">{t("barangku.add")}</h2>
                <label className="block text-xs font-bold text-ink-soft">
                  {t("barangku.name")}
                  <input
                    value={name}
                    maxLength={NAME_MAX + 20}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={error}
                    aria-describedby={error ? "barangku-name-error" : undefined}
                    className="mt-1 block min-h-11 w-full rounded-xl border border-edge bg-white px-2.5 text-sm font-normal text-ink"
                  />
                </label>
                {error ? (
                  <p id="barangku-name-error" role="alert" className="text-sm">
                    {t("barangku.nameError")}
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="min-h-11 rounded-xl bg-tile-graphite px-4 text-sm font-extrabold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {t("barangku.addButton")}
                </button>
              </form>
            </Card>
          </li>
        </ul>
      </section>
    </div>
  );
}
