"use client";

import type { Lang, PriceBreakdown as Breakdown } from "@/lib/config-schema";
import type { Dictionary } from "@/lib/i18n";
import { formatDelta, formatUSD } from "@/lib/i18n";

function localizedLine(key: Breakdown["options"][number], dict: Dictionary): string {
  const section = (dict.sections as Record<string, string>)[key.key] ?? key.key;
  if (key.key === "engraving") return `${section} · “${key.value}”`;
  const options = (dict.options as Record<string, Record<string, string>>)[key.key] ?? {};
  return `${section} · ${options[key.value] ?? key.value}`;
}

export function PriceBreakdown({
  price,
  dict,
  lang,
  lineLabel,
}: {
  price: Breakdown;
  dict: Dictionary;
  lang: Lang;
  /** Product-specific localization of a line; defaults to the watch vocabulary. */
  lineLabel?: (line: Breakdown["options"][number]) => string;
}) {
  return (
    <section aria-label={dict.priceBreakdown} className="space-y-1.5 text-sm" data-testid="price-breakdown">
      <h3 className="mb-2 text-[11px] font-medium tracking-[0.18em] text-champagne-200/60 uppercase">{dict.priceBreakdown}</h3>
      <div className="flex justify-between gap-3 text-champagne-100/80">
        <span>{dict.basePrice}</span>
        <span className="font-mono tabular-nums" dir="ltr">
          {formatUSD(price.base, lang)}
        </span>
      </div>
      {price.options.map((line) => (
        <div key={line.key} className="flex justify-between gap-3 text-champagne-100/70">
          <span className="truncate">{lineLabel ? lineLabel(line) : localizedLine(line, dict)}</span>
          <span className="shrink-0 font-mono tabular-nums" dir="ltr">
            {formatDelta(line.delta, lang, dict.included)}
          </span>
        </div>
      ))}
      <div className="mt-2 flex justify-between gap-3 border-t border-white/10 pt-2 text-base text-champagne-50">
        <span className="font-display">{dict.total}</span>
        <span className="font-mono font-medium tabular-nums" dir="ltr" data-testid="price-total">
          {formatUSD(price.total, lang)}
        </span>
      </div>
    </section>
  );
}
