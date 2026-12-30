import { useEffect, useState } from "react";
import { TIMINIT_LOCALES, type TiminitLocale } from "@/lib/locales";

const STORAGE_KEY = "timinit.locale";

function applyLocale(locale: TiminitLocale) {
  const selected = TIMINIT_LOCALES.find((item) => item.code === locale) ?? TIMINIT_LOCALES[0];
  document.documentElement.lang = selected.code;
  document.documentElement.dir = selected.direction;
}

export function LanguageSwitcher() {
  const [locale, setLocale] = useState<TiminitLocale>("ar");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as TiminitLocale | null;
    const valid = TIMINIT_LOCALES.some((item) => item.code === saved);
    const initial = valid && saved ? saved : "ar";
    setLocale(initial);
    applyLocale(initial);
  }, []);

  function changeLocale(value: string) {
    if (!TIMINIT_LOCALES.some((item) => item.code === value)) return;
    const next = value as TiminitLocale;
    setLocale(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    applyLocale(next);
  }

  return (
    <select
      aria-label="لغة المنصة"
      value={locale}
      onChange={(event) => changeLocale(event.target.value)}
      className="h-9 max-w-[118px] rounded-lg border border-border bg-card px-2 text-xs font-bold text-foreground"
    >
      {TIMINIT_LOCALES.map((item) => (
        <option key={item.code} value={item.code}>
          {item.label}
        </option>
      ))}
    </select>
  );
}
