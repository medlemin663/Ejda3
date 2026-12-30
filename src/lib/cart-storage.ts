import { z } from "zod";

const KEY = "timinit:cart:v1";
const GUEST_KEY = `${KEY}:guest`;
const USER_KEY = (userId: string) => `${KEY}:user:${userId}`;

const cartSchema = z.object({
  storeId: z.string().min(1),
  storeName: z.string(),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        price: z.number().nonnegative(),
        quantity: z.number().int().positive(),
        stock: z.number().int().positive(),
      }),
    )
    .min(1),
});

export type SavedCart = z.infer<typeof cartSchema>;

function read(storage: Storage, key: string): SavedCart | null {
  try {
    const result = cartSchema.safeParse(JSON.parse(storage.getItem(key) ?? "null"));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function loadCart(userId: string | null = null): SavedCart | null {
  if (typeof window === "undefined") return null;
  if (!userId) return read(window.sessionStorage, GUEST_KEY);
  const ownCart = read(window.localStorage, USER_KEY(userId));
  if (ownCart) return ownCart;
  const guestCart = read(window.sessionStorage, GUEST_KEY);
  if (guestCart) {
    try {
      window.localStorage.setItem(USER_KEY(userId), JSON.stringify(guestCart));
      window.sessionStorage.removeItem(GUEST_KEY);
    } catch {
      // Storage unavailable; keep the in-memory cart usable.
    }
  }
  return guestCart;
}

export function saveCart(cart: SavedCart | null, userId: string | null = null): void {
  if (typeof window === "undefined") return;
  const storage = userId ? window.localStorage : window.sessionStorage;
  const key = userId ? USER_KEY(userId) : GUEST_KEY;
  try {
    if (cart && cart.items.length > 0) storage.setItem(key, JSON.stringify(cart));
    else storage.removeItem(key);
  } catch {
    // Storage unavailable; keep the in-memory cart usable.
  }
}
