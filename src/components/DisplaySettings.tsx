import { useEffect, useState } from "react";
import { readPref, writePref } from "@/lib/prefs";

export function DisplaySettings() {
  const [dark, setDark] = useState(false);
  const [large, setLarge] = useState(false);
  useEffect(() => {
    const savedDark = readPref("dark") === "1";
    const savedLarge = readPref("large") === "1";
    setDark(savedDark);
    setLarge(savedLarge);
    document.documentElement.classList.toggle("dark", savedDark);
    document.documentElement.style.fontSize = savedLarge ? "112.5%" : "";
  }, []);

  return (
    <div className="section-shell flex justify-end gap-3 pt-2 text-xs">
      <button
        type="button"
        aria-pressed={dark}
        onClick={() => {
          setDark(!dark);
          writePref("dark", dark ? "0" : "1");
          document.documentElement.classList.toggle("dark", !dark);
        }}
      >
        {dark ? "الوضع الفاتح" : "الوضع الليلي"}
      </button>
      <button
        type="button"
        aria-pressed={large}
        onClick={() => {
          setLarge(!large);
          writePref("large", large ? "0" : "1");
          document.documentElement.style.fontSize = large ? "" : "112.5%";
        }}
      >
        {large ? "خط عادي" : "تكبير الخط"}
      </button>
    </div>
  );
}
