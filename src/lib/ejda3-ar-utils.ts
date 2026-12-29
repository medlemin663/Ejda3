/**
 * Arabic count formatting shared by marketplace, discovery and transport screens.
 */
export type ArabicCountKind = "trip" | "seat" | "result" | "product";

const FORMS: Record<
  ArabicCountKind,
  {
    zero: string;
    one: string;
    two: string;
    few: (count: number) => string;
    many: (count: number) => string;
    other: (count: number) => string;
  }
> = {
  trip: {
    zero: "لا توجد رحلات متاحة",
    one: "رحلة واحدة متاحة",
    two: "رحلتان متاحتان",
    few: (n) => `${n} رحلات متاحة`,
    many: (n) => `${n} رحلة متاحة`,
    other: (n) => `${n} رحلة متاحة`,
  },
  seat: {
    zero: "لا توجد مقاعد متاحة",
    one: "مقعد واحد متاح",
    two: "مقعدان متاحان",
    few: (n) => `${n} مقاعد متاحة`,
    many: (n) => `${n} مقعداً متاحاً`,
    other: (n) => `${n} مقعد متاح`,
  },
  result: {
    zero: "لا توجد نتائج ظاهرة",
    one: "نتيجة واحدة ظاهرة",
    two: "نتيجتان ظاهرتان",
    few: (n) => `${n} نتائج ظاهرة`,
    many: (n) => `${n} نتيجة ظاهرة`,
    other: (n) => `${n} نتيجة ظاهرة`,
  },
  product: {
    zero: "لا توجد منتجات في السلة",
    one: "منتج واحد",
    two: "منتجان",
    few: (n) => `${n} منتجات`,
    many: (n) => `${n} منتجاً`,
    other: (n) => `${n} منتج`,
  },
};

export function formatArabicCount(count: number, kind: ArabicCountKind): string {
  const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  const forms = FORMS[kind];
  if (n === 0) return forms.zero;
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  const mod100 = n % 100;
  if (mod100 >= 3 && mod100 <= 10) return forms.few(n);
  if (mod100 >= 11 && mod100 <= 99) return forms.many(n);
  return forms.other(n);
}

type ArabicValidationEvent = {
  currentTarget: HTMLInputElement | HTMLTextAreaElement;
};

export function applyArabicValidation(event: ArabicValidationEvent, label: string): void {
  const target = event.currentTarget;
  const validity = target.validity;
  const message = validity.valueMissing
    ? `${label} مطلوب.`
    : validity.typeMismatch
      ? `أدخل ${label} بصيغة صحيحة.`
      : validity.patternMismatch
        ? `تحقق من صيغة ${label}.`
        : validity.tooShort
          ? `${label} قصير جداً.`
          : validity.tooLong
            ? `${label} طويل جداً.`
            : validity.rangeUnderflow
              ? `${label} يجب أن يكون أكبر.`
              : validity.rangeOverflow
                ? `${label} يتجاوز الحد المسموح.`
                : `تحقق من ${label}.`;
  target.setCustomValidity(message);
}

export function clearArabicValidation(event: ArabicValidationEvent): void {
  event.currentTarget.setCustomValidity("");
}
