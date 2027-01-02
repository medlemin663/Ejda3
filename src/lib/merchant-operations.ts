import { operationLabels } from "@/lib/format";

export type MerchantOperationInboxRow = {
  id: string;
  business_id: string | null;
  reference: string;
  operation_type: string;
  status: string;
  amount_mru: number;
  created_at: string;
  businesses: { name: string } | null;
};

export type MerchantOperationFilters = {
  businessId: string | null;
  status: string;
  search: string;
};

export function filterMerchantOperations<T extends MerchantOperationInboxRow>(
  operations: T[],
  filters: MerchantOperationFilters,
): T[] {
  const search = filters.search.trim().toLocaleLowerCase();

  return operations.filter((operation) => {
    if (filters.businessId && operation.business_id !== filters.businessId) return false;
    if (filters.status !== "all" && operation.status !== filters.status) return false;
    if (!search) return true;

    const searchable = [
      operation.reference,
      operationLabels[operation.operation_type] ?? operation.operation_type,
      operation.businesses?.name ?? "",
    ]
      .join(" ")
      .toLocaleLowerCase();

    return searchable.includes(search);
  });
}
