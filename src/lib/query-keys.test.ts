import { describe, expect, it } from "vitest";
import { queryKeys } from "./query-keys";

describe("shared query keys", () => {
  it("keeps module cache keys stable and parameterized", () => {
    expect(queryKeys.catalog("market", "camel")).toEqual(["catalog", "market", "camel"]);
    expect(queryKeys.account).toEqual(["account"]);
    expect(queryKeys.notificationCenter).toEqual(["notification-center"]);
    expect(queryKeys.supportTickets).toEqual(["support-tickets"]);
  });
});
