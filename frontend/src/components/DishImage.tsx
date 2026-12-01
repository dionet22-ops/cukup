import { useEffect, useState } from "react";

import { dishIconFor } from "./DishIcon";

/** Warm placeholder shown when a dish image is missing: tinted circle plus a pictogram. Decorative. */
export function PlaceholderArt({ tags = [], className = "" }: { tags?: string[]; className?: string }) {
  const Icon = dishIconFor(tags);
  return (
    <span
      data-testid="placeholder-art"
      aria-hidden="true"
      className={`flex items-center justify-center bg-peach ${className}`}
    >
      <span className="flex h-3/5 w-3/5 max-h-20 max-w-20 items-center justify-center rounded-full bg-sage text-green-deep">
        <Icon width="55%" height="55%" />
      </span>
    </span>
  );
}

/**
 * Shows `/dishes/<recipe_id>.webp`. A missing file or load error swaps to Placeholder_Art;
 * the box keeps its size so no screen waits for the image.
 */
export function DishImage({
  recipeId,
  alt = "",
  tags,
  className = "h-24 w-full rounded-card",
}: {
  recipeId: string;
  alt?: string;
  tags?: string[];
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [recipeId]);

  if (failed) {
    return <PlaceholderArt tags={tags} className={`overflow-hidden ${className}`} />;
  }
  return (
    <img
      src={`/dishes/${encodeURIComponent(recipeId)}.webp`}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
