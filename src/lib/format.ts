const NUMBER_LOCALE = "ar-MR-u-nu-latn";

export const formatNumber = (value: number | string, maximumFractionDigits = 2) => {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat(NUMBER_LOCALE, { maximumFractionDigits }).format(amount);
};

export const formatMRU = (value: number | string) => {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  return `${formatNumber(amount)} أوقية`;
};

export const formatDate = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat(NUMBER_LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
    numberingSystem: "latn",
  }).format(date);
};

export const operationLabels: Record<string, string> = {
  order: "طلب شراء",
  appointment: "موعد خدمة",
  rental: "حجز تأجير",
  trip: "حجز رحلة",
  points_redemption: "استبدال نقاط",
};

export const statusLabels: Record<string, string> = {
  created: "منشأة",
  pending: "قيد الانتظار",
  confirmed: "مؤكدة",
  paid: "مدفوعة",
  in_progress: "قيد التنفيذ",
  completed: "مكتملة",
  cancelled: "ملغاة",
  refunded: "مستردة",
  disputed: "متنازع عليها",
};

export const getOperationLabel = (value: string) => operationLabels[value] ?? "عملية";
export const getStatusLabel = (value: string) => statusLabels[value] ?? "حالة غير معروفة";

export const toIso = (localDateTime: string) => {
  const value = localDateTime.trim();
  if (!value) throw new Error("أدخل تاريخاً ووقتاً صحيحين");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("أدخل تاريخاً ووقتاً صحيحين");
  return date.toISOString();
};
