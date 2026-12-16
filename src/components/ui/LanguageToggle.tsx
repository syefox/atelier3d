"use client";

import { Languages } from "lucide-react";
import type { Lang } from "@/lib/config-schema";
import type { Dictionary } from "@/lib/i18n";

export function LanguageToggle({ lang, onToggle, dict }: { lang: Lang; onToggle: () => void; dict: Dictionary }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      data-testid="lang-toggle"
      aria-label={lang === "en" ? "Switch to Arabic" : "التبديل إلى الإنجليزية"}
      className="glass pointer-events-auto inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs text-champagne-100 transition hover:text-champagne-50"
    >
      <Languages className="h-3.5 w-3.5" aria-hidden />
      <span className="font-mono">{lang === "en" ? "EN" : "AR"}</span>
      <span className="text-champagne-200/50">/</span>
      <span lang={lang === "en" ? "ar" : "en"}>{dict.language}</span>
    </button>
  );
}
