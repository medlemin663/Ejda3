import { describe, expect, it } from "vitest";

import {
  MODULE_CONTRACTS,
  assertModuleContracts,
  isCompatibleVersion,
  validateModuleContracts,
  type ModuleContract,
} from "@/lib/module-contracts";

describe("module contracts", () => {
  it("keeps the published module graph valid", () => {
    expect(validateModuleContracts()).toEqual([]);
    expect(() => assertModuleContracts()).not.toThrow();
    expect(MODULE_CONTRACTS).toHaveLength(8);
  });

  it("accepts compatible patch and minor versions but rejects a major break", () => {
    expect(isCompatibleVersion("1.0.1", "1.0.0")).toBe(true);
    expect(isCompatibleVersion("1.2.0", "1.0.0")).toBe(true);
    expect(isCompatibleVersion("2.0.0", "1.0.0")).toBe(false);
    expect(isCompatibleVersion("1.0.0", "1.1.0")).toBe(false);
    expect(isCompatibleVersion("not-a-version", "1.0.0")).toBe(false);
  });

  it("rejects missing dependencies and circular graphs", () => {
    const broken: ModuleContract[] = [
      {
        id: "identity",
        version: "1.0.0",
        apiVersion: 1,
        entrypoints: [],
        dependencies: [{ module: "account", minimumVersion: "1.0.0" }],
      },
      {
        id: "account",
        version: "1.0.0",
        apiVersion: 1,
        entrypoints: [],
        dependencies: [{ module: "identity", minimumVersion: "1.0.0" }],
      },
      {
        id: "catalog",
        version: "1.0.0",
        apiVersion: 1,
        entrypoints: [],
        dependencies: [{ module: "support", minimumVersion: "1.0.0" }],
      },
    ];

    const errors = validateModuleContracts(broken);
    expect(errors.some((error) => error.includes("circular dependency"))).toBe(true);
    expect(errors.some((error) => error.includes("missing module: support"))).toBe(true);
  });
});
