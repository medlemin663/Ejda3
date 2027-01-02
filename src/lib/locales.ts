export const TIMINIT_LOCALES = [
  { code: "ar", label: "العربية", direction: "rtl" },
  { code: "fr", label: "Français", direction: "ltr" },
  { code: "en", label: "English", direction: "ltr" },
  { code: "mey", label: "الحسانية", direction: "rtl" },
  { code: "ff", label: "Pulaar", direction: "ltr" },
  { code: "snk", label: "Soninké", direction: "ltr" },
  { code: "wo", label: "Wolof", direction: "ltr" },
] as const;

export type TiminitLocale = (typeof TIMINIT_LOCALES)[number]["code"];
