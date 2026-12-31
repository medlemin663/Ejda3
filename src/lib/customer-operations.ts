export type CustomerOperationFilters = {
  query: string;
  status: string;
  operationType: string;
};

type CustomerOperationSearchRow = {
  reference: string;
  status: string;
  operation_type: string;
  businesses?: { name?: string | null } | { name?: string | null }[] | null;
};

function getBusinessName(value: CustomerOperationSearchRow["businesses"]): string {
  if (Array.isArray(value)) return value.map((item) => item.name ?? "").join(" ");
  return value?.name ?? "";
}

export function filterCustomerOperations<T extends CustomerOperationSearchRow>(
  operations: T[],
  filters: CustomerOperationFilters,
): T[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return operations.filter((operation) => {
    if (filters.status && operation.status !== filters.status) return false;
    if (filters.operationType && operation.operation_type !== filters.operationType) return false;
    if (!query) return true;
    const searchable = [operation.reference, getBusinessName(operation.businesses)]
      .join(" ")
      .toLocaleLowerCase();
    return searchable.includes(query);
  });
}
