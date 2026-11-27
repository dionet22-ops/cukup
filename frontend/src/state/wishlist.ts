/** Tunda Dulu wishlist, stored on the device only (dapur-app Requirement 10.4). */

import { z } from "zod";

import { createStore } from "./store";

export const itemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: z.number().int().nonnegative().refine(Number.isSafeInteger),
  createdAt: z.string(),
});
export type WishItem = z.infer<typeof itemSchema>;

export const wishlistStore = createStore<WishItem[]>({
  key: "cukup.wishlist.v1",
  initial: [],
  validate: (raw) => {
    const parsed = z.array(itemSchema).safeParse(raw);
    return parsed.success ? parsed.data : null;
  },
});

export const useWishlist = () => wishlistStore.use();
