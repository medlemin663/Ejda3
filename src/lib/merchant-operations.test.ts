import { describe, expect, it } from "vitest";
import { filterMerchantOperations, type MerchantOperationInboxRow } from "./merchant-operations";

const rows: MerchantOperationInboxRow[] = [
  {
    id: "1",
    business_id: "business-a",
    reference: "TIM-100",
    operation_type: "order",
    status: "pending",
    amount_mru: 1200,
    created_at: "2026-12-30T10:00:00.000Z",
    businesses: { name: "متجر نواكشوط" },
  },
  {
    id: "2",
    business_id: "business-a",
    reference: "TIM-101",
    operation_type: "appointment",
    status: "in_progress",
    amount_mru: 500,
    created_at: "2026-12-30T11:00:00.000Z",
    businesses: { name: "متجر نواكشوط" },
  },
  {
    id: "3",
    business_id: "business-b",
    reference: "TIM-200",
    operation_type: "order",
    status: "completed",
    amount_mru: 800,
    created_at: "2026-12-30T12:00:00.000Z",
    businesses: { name: "متجر أطار" },
  },
];

describe("filterMerchantOperations", () => {
  it("scopes the inbox to the selected business", () => {
    expect(
      filterMerchantOperations(rows, {
        businessId: "business-a",
        status: "all",
        search: "",
      }).map((row) => row.id),
    ).toEqual(["1", "2"]);
  });

  it("filters by exact operation status", () => {
    expect(
      filterMerchantOperations(rows, {
        businessId: "business-a",
        status: "pending",
        search: "",
      }).map((row) => row.id),
    ).toEqual(["1"]);
  });

  it("searches references, operation types, and business names case-insensitively", () => {
    expect(
      filterMerchantOperations(rows, {
        businessId: null,
        status: "all",
        search: "tim-20",
      }).map((row) => row.id),
    ).toEqual(["3"]);
    expect(
      filterMerchantOperations(rows, {
        businessId: null,
        status: "all",
        search: "موعد خدمة",
      }).map((row) => row.id),
    ).toEqual(["2"]);
  });

  it("combines business, status, and search filters", () => {
    expect(
      filterMerchantOperations(rows, {
        businessId: "business-a",
        status: "in_progress",
        search: "101",
      }).map((row) => row.id),
    ).toEqual(["2"]);
  });
});
