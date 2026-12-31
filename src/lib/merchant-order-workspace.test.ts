import { describe, expect, it } from "vitest";
import {
  buildLowStockAlerts,
  canMerchantTransitionOrder,
  countOrdersByStatus,
  filterMerchantOrders,
  getMerchantAllowedOrderTransitions,
  summarizeMerchantWorkspace,
  type MerchantOrderRow,
  type ProductStockRow,
} from "./merchant-order-workspace";

const biz = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherBiz = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const orders: MerchantOrderRow[] = [
  {
    id: "1",
    reference: "OP-AAA",
    operationType: "order",
    status: "pending",
    amountMru: 200,
    createdAt: "2026-12-30T10:00:00Z",
    businessId: biz,
    businessName: "متجر تفتاح",
  },
  {
    id: "2",
    reference: "OP-BBB",
    operationType: "order",
    status: "completed",
    amountMru: 80,
    createdAt: "2026-12-29T10:00:00Z",
    businessId: biz,
    businessName: "متجر تفتاح",
  },
  {
    id: "3",
    reference: "OP-CCC",
    operationType: "appointment",
    status: "confirmed",
    amountMru: 500,
    createdAt: "2026-12-28T10:00:00Z",
    businessId: otherBiz,
    businessName: "ورشة النور",
  },
];

const products: ProductStockRow[] = [
  {
    id: "p1",
    name: "أرز",
    stock: 0,
    isActive: true,
    storeId: "s1",
    storeName: "الرئيسي",
  },
  {
    id: "p2",
    name: "زيت",
    stock: 2,
    isActive: true,
    storeId: "s1",
    storeName: "الرئيسي",
  },
  {
    id: "p3",
    name: "سكر",
    stock: 4,
    isActive: true,
    storeId: "s1",
    storeName: "الرئيسي",
  },
  {
    id: "p4",
    name: "معطل",
    stock: 0,
    isActive: false,
    storeId: "s1",
    storeName: "الرئيسي",
  },
];

describe("merchant order workspace", () => {
  it("filters by open status, business and search", () => {
    expect(filterMerchantOrders(orders, { status: "open" })).toHaveLength(2);
    expect(filterMerchantOrders(orders, { businessId: biz })).toHaveLength(2);
    expect(filterMerchantOrders(orders, { search: "نور" })[0]?.reference).toBe("OP-CCC");
    expect(filterMerchantOrders(orders, { operationType: "order" })).toHaveLength(2);
  });

  it("counts statuses including open aggregate", () => {
    const counts = countOrdersByStatus(orders);
    expect(counts.all).toBe(3);
    expect(counts.open).toBe(2);
    expect(counts.pending).toBe(1);
    expect(counts.completed).toBe(1);
  });

  it("allows only sequential merchant transitions", () => {
    expect(canMerchantTransitionOrder("pending", "confirmed")).toBe(true);
    expect(canMerchantTransitionOrder("pending", "completed")).toBe(false);
    expect(getMerchantAllowedOrderTransitions("confirmed")).toEqual([
      "in_progress",
      "completed",
      "cancelled",
    ]);
  });

  it("builds low-stock alerts ordered by severity", () => {
    const alerts = buildLowStockAlerts(products);
    expect(alerts.map((a) => a.severity)).toEqual(["out", "critical", "low"]);
    expect(alerts.find((a) => a.name === "معطل")).toBeUndefined();
  });

  it("summarizes workspace snapshot", () => {
    const summary = summarizeMerchantWorkspace(
      filterMerchantOrders(orders, { businessId: biz }),
      products,
    );
    expect(summary.statusCounts.open).toBe(1);
    expect(summary.lowStock).toHaveLength(3);
  });
});
