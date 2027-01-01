export type PersistedCartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  stock: number;
};

export type PersistedCart = {
  storeId: string;
  storeName: string;
  items: PersistedCartItem[];
  savedAt: number;
};

const CART_VERSION = 1;
const CART_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CART_ITEMS = 50;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function marketCartStorageKey(userId: string | null): string {
  return `timinit:market-cart:v${CART_VERSION}:${userId ?? "guest"}`;
}

function isCartItem(value: unknown): value is PersistedCartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    UUID_PATTERN.test(item.id) &&
    typeof item.name === "string" &&
    item.name.length > 0 &&
    item.name.length <= 200 &&
    typeof item.price === "number" &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    typeof item.stock === "number" &&
    Number.isSafeInteger(item.stock) &&
    item.stock > 0 &&
    typeof item.quantity === "number" &&
    Number.isSafeInteger(item.quantity) &&
    item.quantity > 0 &&
    item.quantity <= item.stock
  );
}

export function readMarketCart(
  storage: Pick<Storage, "getItem" | "removeItem">,
  key: string,
  now = Date.now(),
): Omit<PersistedCart, "savedAt"> | null {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid cart");
    const value = parsed as Record<string, unknown>;
    const valid =
      value.version === CART_VERSION &&
      typeof value.savedAt === "number" &&
      Number.isFinite(value.savedAt) &&
      value.savedAt <= now &&
      now - value.savedAt <= CART_TTL_MS &&
      typeof value.storeId === "string" &&
      UUID_PATTERN.test(value.storeId) &&
      typeof value.storeName === "string" &&
      value.storeName.length <= 200 &&
      Array.isArray(value.items) &&
      value.items.length > 0 &&
      value.items.length <= MAX_CART_ITEMS &&
      value.items.every(isCartItem) &&
      new Set(value.items.map((item: PersistedCartItem) => item.id)).size === value.items.length;
    if (!valid) throw new Error("Invalid or expired cart");
    return {
      storeId: value.storeId,
      storeName: value.storeName,
      items: value.items as PersistedCartItem[],
    };
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // Storage may be unavailable or read-only; the cart can still work in memory.
    }
    return null;
  }
}

export function writeMarketCart(
  storage: Pick<Storage, "setItem" | "removeItem">,
  key: string,
  cart: Omit<PersistedCart, "savedAt">,
  now = Date.now(),
): boolean {
  if (
    !UUID_PATTERN.test(cart.storeId) ||
    cart.items.length === 0 ||
    cart.items.length > MAX_CART_ITEMS ||
    !cart.items.every(isCartItem) ||
    new Set(cart.items.map((item) => item.id)).size !== cart.items.length
  ) {
    return false;
  }
  try {
    storage.setItem(
      key,
      JSON.stringify({ version: CART_VERSION, ...cart, savedAt: now }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearMarketCart(storage: Pick<Storage, "removeItem">, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Storage may be unavailable; clearing in-memory state remains effective.
  }
}

export function getMarketCartStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
