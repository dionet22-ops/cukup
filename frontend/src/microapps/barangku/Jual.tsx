/**
 * superapp-v1 task 7.2 (R16.2 to 16.9): Jual & Berbagi, a device-only simulation.
 * Steps: pick an item, Jual or Gratis, condition and photo, preview, "Terbitkan". Then the user moves
 * the status by hand (Dipesan, Diserahkan). Nothing is sent anywhere. A price is a typed asking figure
 * and is never shown as money received or read by Uang or any savings code.
 */

import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { AppIcon } from "../../components/icons";
import { EmptyState } from "../../components/layout";
import { Card } from "../../components/ui";
import { useT } from "../../i18n";
import { activeListingsStore, useActiveBarangku, useActiveListings } from "../../state/activeSlot";
import { ListingCard } from "./ListingCard";
import {
  CONDITIONS,
  LISTING_KINDS,
  type Condition,
  type Listing,
  type ListingDraft,
  type ListingKind,
  activeListingFor,
  nextStatus,
  parseListingPrice,
  publishListing,
  transition,
} from "./model";
import { deletePhotos, savePhoto } from "./photos";
import { SimulationNotice } from "./SimulationNotice";

const TOTAL_STEPS = 4;
const BUTTON = "min-h-11 rounded-xl px-5 text-sm font-semibold";
const PRIMARY = `${BUTTON} bg-brand text-brand-ink`;
const SECONDARY = `${BUTTON} border border-line`;

type PhotoMessage = "type" | "size" | "temp" | null;

const FLOW = ["terbit", "dipesan", "diserahkan"] as const;

/** Terbit → Dipesan → Diserahkan: the steps reached so far are sage. No payment is recorded in Cukup. */
function FlowStrip({ status }: { status: Listing["status"] }) {
  const t = useT();
  const reached = FLOW.indexOf(status);
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-page p-3" data-testid="listing-flow">
      <b className="text-sm">{t("jual.flow.title")}</b>
      <ol className="m-0 grid list-none grid-cols-3 gap-1.5 p-0 text-center text-xs font-bold">
        {FLOW.map((step, i) => (
          <li
            key={step}
            aria-current={i === reached ? "step" : undefined}
            className={`rounded-[10px] px-1 py-2 ${i <= reached ? "bg-brand-soft text-green-deep" : "bg-card text-ink-soft"}`}
          >
            {t(`jual.flow.${step}`)}
          </li>
        ))}
      </ol>
      <span className="text-xs text-ink-muted">{t("jual.flow.note")}</span>
    </div>
  );
}

export function Jual() {
  const t = useT();
  const items = useActiveBarangku();
  const listings = useActiveListings();
  const [params] = useSearchParams();

  const preselected = params.get("item");
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<ListingDraft>(() => ({
    itemId: preselected ?? "",
    kind: "jual",
    priceText: "",
    condition: "baik",
    photoId: null,
  }));
  const [priceTouched, setPriceTouched] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<PhotoMessage>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [published, setPublished] = useState(false);

  // A photo that was chosen but not published is removed from the device when the user leaves.
  const pendingPhoto = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (pendingPhoto.current) void deletePhotos([pendingPhoto.current]);
    },
    [],
  );

  const itemById = new Map(items.map((i) => [i.id, i]));
  const chosen = itemById.get(draft.itemId);
  const price = parseListingPrice(draft.kind, draft.priceText);
  const priceError = priceTouched && !price.ok ? price.error : null;

  const set = (patch: Partial<ListingDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const goNext = () => {
    if (step === 1 && (!chosen || activeListingFor(listings, chosen.id))) return;
    if (step === 2) {
      setPriceTouched(true);
      if (!price.ok) return;
    }
    setStep((s) => (s < TOTAL_STEPS ? s + 1 : s));
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoMessage(null);
    const result = await savePhoto(file);
    if (!result.ok) {
      setPhotoMessage(result.error);
      return;
    }
    if (pendingPhoto.current) void deletePhotos([pendingPhoto.current]);
    pendingPhoto.current = result.id;
    set({ photoId: result.id });
    if (!result.persisted) setPhotoMessage("temp");
  };

  const removePhoto = () => {
    if (pendingPhoto.current) void deletePhotos([pendingPhoto.current]);
    pendingPhoto.current = null;
    set({ photoId: null });
    setPhotoMessage(null);
  };

  const publish = () => {
    const result = publishListing(listings, items, draft, crypto.randomUUID());
    if (!result.ok) {
      setPublishError(result.error);
      return;
    }
    activeListingsStore().set(result.listings);
    pendingPhoto.current = null; // the photo now belongs to the listing
    setPublishError(null);
    setPublished(true);
    setStep(1);
    setPriceTouched(false);
    setPhotoMessage(null);
    setDraft({ itemId: "", kind: "jual", priceText: "", condition: "baik", photoId: null });
  };

  const advance = (id: string) => {
    const current = listings.find((l) => l.id === id);
    const to = current ? nextStatus(current.status) : null;
    if (!to) return;
    const result = transition(activeListingsStore().get(), id, to);
    if (result.ok) activeListingsStore().set(result.listings);
  };

  const stepTitle = t(`jual.step.${(["item", "kind", "detail", "preview"] as const)[step - 1] ?? "item"}`);

  return (
    <div className="space-y-4" data-testid="jual-page">
      <h1 className="text-[28px] font-extrabold leading-tight">{t("modules.jual")}</h1>
      <SimulationNotice />

      {items.length === 0 ? (
        <div className="space-y-3">
          <EmptyState>{t("jual.noItems")}</EmptyState>
          <Link to="/app/barangku" className={`${PRIMARY} inline-flex items-center`}>
            {t("jual.openBarangku")}
          </Link>
        </div>
      ) : (
        <Card className="space-y-4" aria-labelledby="jual-step-title">
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-bold text-ink-muted">{t("jual.step", { n: String(step), total: String(TOTAL_STEPS) })}</p>
            <div aria-hidden="true" className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: TOTAL_STEPS }, (_, i) => (
                <span key={i} className={`h-1.5 rounded-full ${i < step ? "bg-brand" : "bg-[#ECECEF]"}`} />
              ))}
            </div>
          </div>
          <h2 id="jual-step-title" className="text-lg font-bold">
            {stepTitle}
          </h2>

          {step === 1 ? (
            <fieldset className="space-y-2">
              <legend className="sr-only">{t("jual.step.item")}</legend>
              {items.map((item) => {
                const busy = activeListingFor(listings, item.id) !== undefined;
                return (
                  <label key={item.id} className="flex min-h-11 items-center gap-3 rounded-xl border border-line px-3">
                    <input
                      type="radio"
                      name="jual-item"
                      checked={draft.itemId === item.id}
                      disabled={busy}
                      onChange={() => set({ itemId: item.id })}
                      className="h-5 w-5 accent-brand"
                    />
                    <span>{item.name}</span>
                    {item.sample ? <span className="text-xs text-ink-soft">{t("simulation.badge")}</span> : null}
                    {busy ? <span className="text-xs text-ink-soft">{t("jual.itemBusy")}</span> : null}
                  </label>
                );
              })}
            </fieldset>
          ) : null}

          {step === 2 ? (
            <div className="space-y-3">
              <fieldset className="flex gap-3">
                <legend className="sr-only">{t("jual.kindLabel")}</legend>
                {LISTING_KINDS.map((kind: ListingKind) => (
                  <label key={kind} className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-line px-3">
                    <input
                      type="radio"
                      name="jual-kind"
                      checked={draft.kind === kind}
                      onChange={() => {
                        set({ kind });
                        setPriceTouched(false);
                      }}
                      className="h-5 w-5 accent-brand"
                    />
                    {t(`listing.kind.${kind}`)}
                  </label>
                ))}
              </fieldset>
              {draft.kind === "jual" ? (
                <div>
                  <label className="block text-sm font-semibold">
                    {t("jual.price")}
                    <input
                      value={draft.priceText}
                      inputMode="numeric"
                      onChange={(e) => set({ priceText: e.target.value })}
                      aria-invalid={priceError !== null}
                      aria-describedby={priceError ? "jual-price-error" : "jual-price-hint"}
                      className="mt-1 block min-h-11 w-full rounded-xl border border-edge bg-white px-3 text-ink"
                    />
                  </label>
                  <p id="jual-price-hint" className="mt-1 text-sm text-ink-soft">
                    {t("jual.priceHint")}
                  </p>
                  {priceError ? (
                    <p id="jual-price-error" role="alert" className="text-sm">
                      {t(priceError === "price_required" ? "jual.priceRequired" : "jual.priceInvalid")}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-ink-soft">{t("jual.freeNote")}</p>
              )}
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-3">
              <fieldset className="flex flex-wrap gap-2">
                <legend className="mb-1 text-sm font-semibold">{t("jual.condition")}</legend>
                {CONDITIONS.map((condition: Condition) => (
                  <label key={condition} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3">
                    <input
                      type="radio"
                      name="jual-condition"
                      checked={draft.condition === condition}
                      onChange={() => set({ condition })}
                      className="h-5 w-5 accent-brand"
                    />
                    {t(`listing.cond.${condition}`)}
                  </label>
                ))}
              </fieldset>
              <div>
                <label className="block text-sm font-semibold">
                  {t("jual.photo")}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      void onPhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                    className="mt-1 block min-h-11 w-full text-sm"
                  />
                </label>
                <p className="mt-1 text-sm text-ink-soft">{t("jual.photoHint")}</p>
                {photoMessage ? (
                  <p role="alert" className="text-sm" data-testid="jual-photo-message">
                    {t(
                      photoMessage === "type"
                        ? "jual.photoErrorType"
                        : photoMessage === "size"
                          ? "jual.photoErrorSize"
                          : "jual.photoTemp",
                    )}
                  </p>
                ) : null}
                {draft.photoId ? (
                  <button type="button" onClick={removePhoto} className={`${SECONDARY} mt-2`}>
                    {t("jual.photoRemove")}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 4 && chosen ? (
            <div className="space-y-3">
              <h3 className="font-semibold">{t("jual.previewTitle")}</h3>
              <div className="overflow-hidden rounded-[20px] border border-line">
                <div className="relative flex h-24 items-center justify-center bg-peach text-up">
                  <AppIcon name="barangku" width={44} height={44} />
                  <span className="absolute left-3 top-3 rounded-full bg-card px-2.5 py-1 text-xs font-extrabold text-ink">
                    {t("jual.previewBadge")}
                  </span>
                </div>
                <div className="rounded-b-[20px] bg-page p-3">
                  <ListingCard
                    itemName={chosen.name}
                    listing={{
                      kind: draft.kind,
                      priceRp: price.ok ? price.priceRp : null,
                      condition: draft.condition,
                      photoId: draft.photoId,
                      status: "terbit",
                    }}
                  />
                </div>
              </div>
              <p className="text-sm text-ink-soft">{t("jual.previewNote")}</p>
              <FlowStrip status="terbit" />
              {publishError ? (
                <p role="alert" className="text-sm" data-testid="jual-publish-error">
                  {t(
                    publishError === "price_required"
                      ? "jual.priceRequired"
                      : publishError === "price_invalid"
                        ? "jual.priceInvalid"
                        : publishError === "already_active"
                          ? "jual.error.already_active"
                          : publishError === "item_missing"
                            ? "jual.error.item_missing"
                            : "jual.error.invalid_id",
                  )}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex gap-3">
            {step > 1 ? (
              <button type="button" onClick={() => setStep((s) => s - 1)} className={SECONDARY}>
                {t("jual.back")}
              </button>
            ) : null}
            {step < TOTAL_STEPS ? (
              <button
                type="button"
                onClick={goNext}
                disabled={step === 1 && (!chosen || activeListingFor(listings, chosen.id) !== undefined)}
                className={`${PRIMARY} disabled:opacity-50`}
              >
                {t("jual.next")}
              </button>
            ) : (
              <button type="button" onClick={publish} className={PRIMARY}>
                {t("jual.publish")}
              </button>
            )}
          </div>
        </Card>
      )}

      {published ? (
        <p role="status" className="text-sm" data-testid="jual-published">
          {t("jual.published")}
        </p>
      ) : null}

      <section aria-labelledby="jual-listings-title" className="space-y-2">
        <h2 id="jual-listings-title" className="text-lg font-semibold">
          {t("jual.listings")}
        </h2>
        {listings.length === 0 ? (
          <p className="text-sm text-ink-soft">{t("jual.listingsEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {listings.map((l) => {
              const name = itemById.get(l.itemId)?.name ?? "";
              const to = nextStatus(l.status);
              const action = to === "dipesan" ? t("jual.markReserved") : t("jual.markHandedOver");
              return (
                <li key={l.id} className="space-y-3 rounded-[20px] bg-card p-3.5 shadow-[0_1px_2px_rgba(11,12,16,.04),0_6px_18px_rgba(11,12,16,.06)]">
                  <ListingCard itemName={name} listing={l} />
                  <FlowStrip status={l.status} />
                  {to ? (
                    <button
                      type="button"
                      onClick={() => advance(l.id)}
                      aria-label={t("jual.markFor", { action, name })}
                      className={SECONDARY}
                    >
                      {action}
                    </button>
                  ) : (
                    <p className="text-sm text-ink-soft">{t("jual.handedOver")}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
