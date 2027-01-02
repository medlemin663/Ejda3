export type CheckoutCartLine = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  stock: number;
};

export type LiveProductSnapshot = {
  id: string;
  price_mru: number | string;
  stock: number;
  store_id: string;
};

export type CheckoutFailureReason =
  | "missing_product"
  | "invalid_snapshot"
  | "insufficient_stock"
  | "price_changed";

export type CheckoutPreflight =
  | { ok: true; lines: CheckoutCartLine[] }
  | {
      ok: false;
      reason: CheckoutFailureReason;
      lines: CheckoutCartLine[];
      changedProductIds: string[];
    };

export function reconcileCheckoutCart(
  cart: readonly CheckoutCartLine[],
  liveProducts: readonly LiveProductSnapshot[],
  expectedStoreId: string,
): CheckoutPreflight {
  const byId = new Map(liveProducts.map((product) => [product.id, product]));
  if (
    byId.size !== liveProducts.length ||
    !expectedStoreId ||
    new Set(cart.map((line) => line.id)).size !== cart.length
  ) {
    return { ok: false, reason: "invalid_snapshot", lines: [...cart], changedProductIds: [] };
  }

  const refreshed: CheckoutCartLine[] = [];
  const changedProductIds: string[] = [];
  let failure: CheckoutFailureReason | null = null;

  for (const line of cart) {
    const product = byId.get(line.id);
    if (!product || product.store_id !== expectedStoreId) {
      failure = "missing_product";
      changedProductIds.push(line.id);
      continue;
    }

    const price = Number(product.price_mru);
    if (
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isSafeInteger(product.stock) ||
      product.stock < 0 ||
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      !Number.isFinite(line.price) ||
      line.price < 0
    ) {
      failure = "invalid_snapshot";
      changedProductIds.push(line.id);
      continue;
    }

    refreshed.push({ ...line, price, stock: product.stock });
    if (product.stock < line.quantity) {
      failure = "insufficient_stock";
      changedProductIds.push(line.id);
    } else if (Math.round(price * 100) !== Math.round(line.price * 100)) {
      failure = "price_changed";
      changedProductIds.push(line.id);
    }
  }

  if (failure) {
    return { ok: false, reason: failure, lines: refreshed, changedProductIds };
  }
  return { ok: true, lines: refreshed };
}
