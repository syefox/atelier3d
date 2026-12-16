"use client";

import { Check } from "lucide-react";
import type { Lang } from "@/lib/config-schema";
import { formatDelta } from "@/lib/i18n";

export interface OptionItem<V extends string> {
  value: V;
  label: string;
  delta: number;
  swatch: string;
}

export function OptionGrid<V extends string>({
  name,
  legend,
  items,
  selected,
  onSelect,
  lang,
  includedLabel,
  compact = false,
  columns = 3,
}: {
  name: string;
  legend: string;
  items: Array<OptionItem<V>>;
  selected: V;
  onSelect: (value: V) => void;
  lang: Lang;
  includedLabel: string;
  /** Segmented layout for short labels (e.g. sizes). */
  compact?: boolean;
  columns?: 3 | 4 | 5;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[11px] font-medium tracking-[0.18em] text-champagne-200/60 uppercase">{legend}</legend>
      <div
        role="radiogroup"
        aria-label={legend}
        className={
          compact
            ? `grid gap-2 ${columns === 5 ? "grid-cols-5" : columns === 4 ? "grid-cols-4" : "grid-cols-3"}`
            : "grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-1"
        }
      >
        {items.map((item) => {
          const active = item.value === selected;
          return (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={`${name}-${item.value}`}
              onClick={() => onSelect(item.value)}
              className={`group flex items-center gap-3 rounded-xl border text-start transition ${compact ? "px-2 py-2" : "px-3 py-2.5"} ${
                active
                  ? "border-champagne-300/70 bg-champagne-300/10"
                  : "border-white/5 bg-white/[0.02] hover:border-champagne-300/30 hover:bg-white/[0.04]"
              }`}
            >
              {!compact && (
                <span
                  aria-hidden
                  className="h-8 w-8 shrink-0 rounded-full ring-1 ring-white/15"
                  style={{ background: item.swatch }}
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-champagne-50">{item.label}</span>
                <span className="block text-xs text-champagne-200/60" dir="ltr">
                  {formatDelta(item.delta, lang, includedLabel)}
                </span>
              </span>
              {active && !compact && <Check className="h-4 w-4 shrink-0 text-champagne-300" aria-hidden />}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
