export type MarketCartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  stock: number;
};

export type PersistedMarketCart = {
  version: 1;
  storeId: string | null;
  storeName: string | null;
  items: MarketCartItem[];
};

export const MARKET_CART_STORAGE_KEY = "timinit:market-cart:v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseItem(value: unknown): MarketCartItem | null {
  if (!isRecord(value)) return null;

  const { id, name, price, quantity, stock } = value;
  if (
    typeof id !== "string" ||
    id.length === 0 ||
    id.length > 128 ||
    typeof name !== "string" ||
    name.length === 0 ||
    name.length > 200 ||
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0 ||
    typeof quantity !== "number" ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    typeof stock !== "number" ||
    !Number.isSafeInteger(stock) ||
    stock < 1 ||
    quantity > stock
  ) {
    return null;
  }

  return { id, name, price, quantity, stock };
}

export function restoreMarketCart(raw: string | null): PersistedMarketCart | null {
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed["version"] !== 1 || !Array.isArray(parsed["items"])) {
      return null;
    }

    const items = parsed["items"]
      .map(parseItem)
      .filter((item): item is MarketCartItem => item !== null);
    if (
      items.length === 0 ||
      typeof parsed["storeId"] !== "string" ||
      parsed["storeId"].length === 0
    ) {
      return null;
    }

    const uniqueIds = new Set(items.map((item) => item.id));
    if (uniqueIds.size !== items.length) return null;

    return {
      version: 1,
      storeId: parsed["storeId"],
      storeName:
        typeof parsed["storeName"] === "string" && parsed["storeName"].length <= 160
          ? parsed["storeName"]
          : null,
      items,
    };
  } catch {
    return null;
  }
}

export function serializeMarketCart(cart: PersistedMarketCart): string {
  return JSON.stringify({
    version: 1,
    storeId: cart.items.length > 0 ? cart.storeId : null,
    storeName: cart.items.length > 0 ? cart.storeName : null,
    items: cart.items,
  } satisfies PersistedMarketCart);
}
