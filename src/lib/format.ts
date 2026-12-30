const westernNumberLocale = "en-US";
const westernArabicDateLocale = "ar-MR-u-nu-latn";

export const formatNumber = (
  value: number | string,
  options: Intl.NumberFormatOptions = {},
) => {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat(westernNumberLocale, {
    maximumFractionDigits: 2,
    ...options,
  }).format(amount);
};

export const formatMRU = (value: number | string) => {
  const amount = formatNumber(value);
  if (amount === "—") return amount;
  return `${amount} أوقية`;
};

export const formatDate = (value: string) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat(westernArabicDateLocale, {
    dateStyle: "medium",
    timeStyle: "short",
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
  const date = new Date(localDateTime);
  if (!Number.isFinite(date.getTime())) throw new Error("أدخل تاريخاً ووقتاً صحيحين");
  return date.toISOString();
};
