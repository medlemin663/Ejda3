export const formatMRU = (value: number | string) =>
  `${new Intl.NumberFormat("ar-MR", { maximumFractionDigits: 2 }).format(Number(value))} أوقية`;

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat("ar-MR", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );

export const operationLabels: Record<string, string> = {
  order: "طلب شراء",
  appointment: "موعد خدمة",
  rental: "حجز تأجير",
  trip: "حجز رحلة",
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

export const toIso = (localDateTime: string) => new Date(localDateTime).toISOString();
