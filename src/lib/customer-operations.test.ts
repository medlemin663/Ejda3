import { describe, expect, it } from "vitest";
import { filterCustomerOperations } from "./customer-operations";

const operations = [
  {
    id: "1",
    reference: "TIM-1001",
    status: "pending",
    operation_type: "order",
    businesses: { name: "متجر الأمل" },
  },
  {
    id: "2",
    reference: "TIM-1002",
    status: "completed",
    operation_type: "appointment",
    businesses: { name: "مركز الصيانة" },
  },
  {
    id: "3",
    reference: "TIM-1003",
    status: "cancelled",
    operation_type: "order",
    businesses: null,
  },
];

describe("customer operation filters", () => {
  it("returns all operations when filters are empty", () => {
    expect(
      filterCustomerOperations(operations, { query: "", status: "", operationType: "" }),
    ).toHaveLength(3);
  });

  it("combines status and operation type filters", () => {
    expect(
      filterCustomerOperations(operations, {
        query: "",
        status: "pending",
        operationType: "order",
      }).map((item) => item.id),
    ).toEqual(["1"]);
  });

  it("searches by reference or business name without case sensitivity", () => {
    expect(
      filterCustomerOperations(operations, {
        query: "tim-1002",
        status: "",
        operationType: "",
      }).map((item) => item.id),
    ).toEqual(["2"]);
    expect(
      filterCustomerOperations(operations, {
        query: "الأمل",
        status: "",
        operationType: "",
      }).map((item) => item.id),
    ).toEqual(["1"]);
  });

  it("trims search input and returns an empty result for unmatched text", () => {
    expect(
      filterCustomerOperations(operations, {
        query: "  لا يوجد  ",
        status: "",
        operationType: "",
      }),
    ).toEqual([]);
  });
});
