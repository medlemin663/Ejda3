export type ModuleId =
  | "identity"
  | "account"
  | "catalog"
  | "operations"
  | "notifications"
  | "loyalty"
  | "support"
  | "administration";

export type ModuleDependency = {
  module: ModuleId;
  minimumVersion: string;
};

export type ModuleContract = {
  id: ModuleId;
  version: string;
  apiVersion: number;
  entrypoints: readonly string[];
  dependencies: readonly ModuleDependency[];
};

/**
 * The platform remains one deployable Worker, while these contracts let each
 * domain evolve independently without silently breaking its neighbours.
 */
export const MODULE_CONTRACTS: readonly ModuleContract[] = [
  {
    id: "identity",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["auth", "session", "roles"],
    dependencies: [],
  },
  {
    id: "account",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["getAccountData"],
    dependencies: [{ module: "identity", minimumVersion: "1.0.0" }],
  },
  {
    id: "catalog",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["getCatalog"],
    dependencies: [],
  },
  {
    id: "operations",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["orders", "appointments", "rentalBookings", "tripReservations"],
    dependencies: [
      { module: "identity", minimumVersion: "1.0.0" },
      { module: "catalog", minimumVersion: "1.0.0" },
    ],
  },
  {
    id: "notifications",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["getNotificationCenter", "notificationAction", "reminders"],
    dependencies: [
      { module: "identity", minimumVersion: "1.0.0" },
      { module: "operations", minimumVersion: "1.0.0" },
    ],
  },
  {
    id: "loyalty",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["getPointsData", "transferPoints", "redeemPoints"],
    dependencies: [
      { module: "identity", minimumVersion: "1.0.0" },
      { module: "operations", minimumVersion: "1.0.0" },
    ],
  },
  {
    id: "support",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["getSupportTickets", "createSupportTicket", "moderationInbox"],
    dependencies: [{ module: "identity", minimumVersion: "1.0.0" }],
  },
  {
    id: "administration",
    version: "1.0.0",
    apiVersion: 1,
    entrypoints: ["admin", "moderation", "audit"],
    dependencies: [
      { module: "identity", minimumVersion: "1.0.0" },
      { module: "account", minimumVersion: "1.0.0" },
    ],
  },
] as const;

const versionPattern = /^(\d+)\.(\d+)\.(\d+)$/;

type Semver = { major: number; minor: number; patch: number };

function parseVersion(version: string): Semver | null {
  const match = versionPattern.exec(version);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

export function isCompatibleVersion(actual: string, minimum: string): boolean {
  const current = parseVersion(actual);
  const required = parseVersion(minimum);
  if (!current || !required) return false;
  if (current.major !== required.major) return false;
  if (current.minor !== required.minor) return current.minor > required.minor;
  return current.patch >= required.patch;
}

export function validateModuleContracts(
  contracts: readonly ModuleContract[] = MODULE_CONTRACTS,
): string[] {
  const errors: string[] = [];
  const byId = new Map<ModuleId, ModuleContract>();

  for (const contract of contracts) {
    if (byId.has(contract.id)) errors.push(`duplicate module: ${contract.id}`);
    byId.set(contract.id, contract);
    if (!parseVersion(contract.version)) errors.push(`invalid version: ${contract.id}`);
    if (!Number.isInteger(contract.apiVersion) || contract.apiVersion < 1) {
      errors.push(`invalid api version: ${contract.id}`);
    }
  }

  for (const contract of contracts) {
    for (const dependency of contract.dependencies) {
      const target = byId.get(dependency.module);
      if (!target) {
        errors.push(`${contract.id} depends on missing module: ${dependency.module}`);
      } else if (!isCompatibleVersion(target.version, dependency.minimumVersion)) {
        errors.push(
          `${contract.id} requires ${dependency.module} >= ${dependency.minimumVersion}, found ${target.version}`,
        );
      }
    }
  }

  const visiting = new Set<ModuleId>();
  const visited = new Set<ModuleId>();
  const visit = (id: ModuleId, path: ModuleId[]) => {
    if (visiting.has(id)) {
      errors.push(`circular dependency: ${[...path, id].join(" -> ")}`);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const contract = byId.get(id);
    for (const dependency of contract?.dependencies ?? []) visit(dependency.module, [...path, id]);
    visiting.delete(id);
    visited.add(id);
  };

  for (const contract of contracts) visit(contract.id, []);
  return errors;
}

export function assertModuleContracts(
  contracts: readonly ModuleContract[] = MODULE_CONTRACTS,
): void {
  const errors = validateModuleContracts(contracts);
  if (errors.length > 0) throw new Error(`Invalid module contracts:\n- ${errors.join("\n- ")}`);
}
