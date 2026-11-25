import { DishBlock, DishBowl, DishDrumstick, DishEgg, DishLeaf, DishPot } from "./icons";

/** Picks an original pictogram from recipe tags. Decorative. */
export function DishIcon({ tags, className = "" }: { tags: string[]; className?: string }) {
  const has = (tag: string) => tags.includes(tag);
  const Icon = has("egg")
    ? DishEgg
    : has("chicken")
      ? DishDrumstick
      : has("soup")
        ? DishBowl
        : has("tempeh")
          ? DishBlock
          : has("beef") || has("stew")
            ? DishPot
            : DishLeaf;
  return (
    <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand ${className}`}>
      <Icon />
    </span>
  );
}
