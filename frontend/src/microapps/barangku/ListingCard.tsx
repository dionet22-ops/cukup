/**
 * One Listing as the user would see it. The preview step and the published list both render this
 * component from `listingFields`, so the preview shows exactly the fields the Listing shows
 * (superapp-v1 Requirement 16.4). The price is a labelled asking figure, never money received.
 */

import { useEffect, useState } from "react";

import { MoneyText } from "../../components/money";
import { useT } from "../../i18n";
import { rupiahFromApi } from "../../lib/money";
import { type Listing, listingFields } from "./model";
import { photoUrl } from "./photos";

function usePhoto(photoId: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUrl(null);
    if (photoId) {
      void photoUrl(photoId).then((u) => {
        if (live) setUrl(u);
      });
    }
    return () => {
      live = false;
    };
  }, [photoId]);
  return url;
}

export function ListingCard({
  itemName,
  listing,
}: {
  itemName: string;
  listing: Pick<Listing, "kind" | "priceRp" | "condition" | "photoId" | "status">;
}) {
  const t = useT();
  const photo = usePhoto(listing.photoId);
  return (
    <dl className="space-y-1 text-sm" data-testid="listing-card">
      {listingFields(itemName, listing).map((f) => (
        <div key={f.field} className="flex flex-wrap items-baseline gap-x-2">
          <dt className="font-semibold">{t(`listing.field.${f.field}`)}</dt>
          <dd>
            {f.field === "item" ? f.value : null}
            {f.field === "kind" ? t(`listing.kind.${f.value}`) : null}
            {f.field === "price" ? (
              <>
                <MoneyText value={rupiahFromApi(f.value)} />{" "}
                <span className="text-ink-soft">{t("listing.priceNote")}</span>
              </>
            ) : null}
            {f.field === "condition" ? t(`listing.cond.${f.value}`) : null}
            {f.field === "photo" ? (
              photo ? (
                <img src={photo} alt={t("listing.photoAlt", { name: itemName })} className="mt-1 h-24 w-24 rounded-xl object-cover" />
              ) : (
                t("listing.noPhoto")
              )
            ) : null}
            {f.field === "status" ? t(`listing.status.${f.value}`) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
