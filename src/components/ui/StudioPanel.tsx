"use client";

import { forwardRef, useState } from "react";
import { ChevronDown, ChevronUp, Disc3, Gem, Link2, Palette, PenLine, Share2, Watch } from "lucide-react";
import {
  BEZEL_STYLES,
  CASE_MATERIALS,
  CASE_SIZES,
  DIAL_COLORS,
  DIAL_FINISHES,
  HAND_FINISHES,
  PRICE_TABLE,
  STRAP_MATERIALS,
  type PriceBreakdown as Breakdown,
  type WatchConfig,
  type WatchConfigPatch,
} from "@/lib/config-schema";
import { formatUSD, type Dictionary } from "@/lib/i18n";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import { EngravingField } from "./EngravingField";
import { OptionGrid, type OptionItem } from "./OptionGrid";
import { PriceBreakdown } from "./PriceBreakdown";
import { SWATCHES } from "./swatches";

export const STUDIO_TABS = ["case", "bezel", "dial", "strap", "engraving"] as const;
export type StudioTab = (typeof STUDIO_TABS)[number];

const TAB_ICONS = { case: Watch, bezel: Disc3, dial: Palette, strap: Link2, engraving: PenLine } as const;

function items<K extends keyof typeof PRICE_TABLE, V extends string>(
  key: K,
  values: readonly V[],
  labels: Record<V, string>,
  swatches: Record<V, string>,
): Array<OptionItem<V>> {
  const table = PRICE_TABLE[key] as Record<string, number>;
  return values.map((value) => ({ value, label: labels[value], delta: table[value] ?? 0, swatch: swatches[value] }));
}

export interface StudioPanelProps {
  config: WatchConfig;
  price: Breakdown;
  dict: Dictionary;
  tier: ViewportTier;
  expanded: boolean;
  onToggleExpanded: () => void;
  onChange: (patch: WatchConfigPatch) => void;
  onShare: () => void;
  onViewClasp: () => void;
}

export const StudioPanel = forwardRef<HTMLElement, StudioPanelProps>(function StudioPanel(
  { config, price, dict, tier, expanded, onToggleExpanded, onChange, onShare, onViewClasp },
  ref,
) {
  const [tab, setTab] = useState<StudioTab>("case");
  const mobile = tier === "mobile";
  const showBody = !mobile || expanded;
  const o = dict.options;
  const common = { lang: config.lang, includedLabel: dict.included };

  return (
    <aside
      ref={ref}
      aria-label={dict.configure}
      data-testid="studio-panel"
      className={`glass pointer-events-auto fixed z-30 flex flex-col overflow-hidden ${
        mobile
          ? "inset-x-0 bottom-0 rounded-t-3xl pb-[env(safe-area-inset-bottom)]"
          : "inset-y-4 end-4 w-[380px] rounded-3xl"
      } ${mobile && expanded ? "max-h-[58vh]" : ""}`}
    >
      {/* Header: title + total + share */}
      <div className="flex items-center gap-3 px-5 pt-4 pb-3">
        {mobile && (
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            aria-label={expanded ? dict.collapse : dict.expand}
            className="rounded-full p-1.5 text-champagne-200 hover:bg-white/10"
          >
            {expanded ? <ChevronDown className="h-5 w-5" aria-hidden /> : <ChevronUp className="h-5 w-5" aria-hidden />}
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] tracking-[0.18em] text-champagne-200/60 uppercase">{dict.configure}</p>
          <p className="font-display text-2xl text-champagne-50 tabular-nums" dir="ltr" data-testid="header-total">
            {formatUSD(price.total, config.lang)}
          </p>
        </div>
        <button
          type="button"
          onClick={onShare}
          data-testid="share-button"
          className="inline-flex items-center gap-2 rounded-full bg-champagne-300 px-4 py-2 text-sm font-medium text-ink-950 shadow-lg shadow-champagne-500/20 transition hover:bg-champagne-200 active:scale-95"
        >
          <Share2 className="h-4 w-4" aria-hidden />
          {dict.share}
        </button>
      </div>

      {showBody && (
        <>
          <div role="tablist" aria-label={dict.configure} className="grid grid-cols-5 gap-1 px-4 pb-2">
            {STUDIO_TABS.map((key) => {
              const Icon = TAB_ICONS[key];
              const active = key === tab;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  id={`tab-${key}`}
                  aria-selected={active}
                  aria-controls={`panel-${key}`}
                  onClick={() => setTab(key)}
                  className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] transition ${
                    active ? "bg-champagne-300/15 text-champagne-50 ring-1 ring-champagne-300/40" : "text-champagne-100/60 hover:text-champagne-50"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  <span className="w-full truncate text-center">{dict.tabs[key]}</span>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-3 scrollbar-thin"
          >
            {tab === "case" && (
              <>
                <OptionGrid
                  name="caseMaterial"
                  legend={dict.sections.caseMaterial}
                  items={items("caseMaterial", CASE_MATERIALS, o.caseMaterial, SWATCHES.caseMaterial)}
                  selected={config.caseMaterial}
                  onSelect={(v) => onChange({ caseMaterial: v })}
                  {...common}
                />
                <OptionGrid
                  name="caseSize"
                  legend={dict.sections.caseSize}
                  items={items("caseSize", CASE_SIZES, o.caseSize, SWATCHES.caseSize)}
                  selected={config.caseSize}
                  onSelect={(v) => onChange({ caseSize: v })}
                  compact
                  {...common}
                />
              </>
            )}
            {tab === "bezel" && (
              <OptionGrid
                name="bezelStyle"
                legend={dict.sections.bezelStyle}
                items={items("bezelStyle", BEZEL_STYLES, o.bezelStyle, SWATCHES.bezelStyle)}
                selected={config.bezelStyle}
                onSelect={(v) => onChange({ bezelStyle: v })}
                {...common}
              />
            )}
            {tab === "dial" && (
              <>
                <OptionGrid
                  name="dialColor"
                  legend={dict.sections.dialColor}
                  items={items("dialColor", DIAL_COLORS, o.dialColor, SWATCHES.dialColor)}
                  selected={config.dialColor}
                  onSelect={(v) => onChange({ dialColor: v })}
                  {...common}
                />
                <OptionGrid
                  name="dialFinish"
                  legend={dict.sections.dialFinish}
                  items={items("dialFinish", DIAL_FINISHES, o.dialFinish, SWATCHES.dialFinish)}
                  selected={config.dialFinish}
                  onSelect={(v) => onChange({ dialFinish: v })}
                  {...common}
                />
                <OptionGrid
                  name="handFinish"
                  legend={dict.sections.handFinish}
                  items={items("handFinish", HAND_FINISHES, o.handFinish, SWATCHES.handFinish)}
                  selected={config.handFinish}
                  onSelect={(v) => onChange({ handFinish: v })}
                  {...common}
                />
              </>
            )}
            {tab === "strap" && (
              <OptionGrid
                name="strapMaterial"
                legend={dict.sections.strapMaterial}
                items={items("strapMaterial", STRAP_MATERIALS, o.strapMaterial, SWATCHES.strapMaterial)}
                selected={config.strapMaterial}
                onSelect={(v) => onChange({ strapMaterial: v })}
                {...common}
              />
            )}
            {tab === "engraving" && (
              <EngravingField value={config.engraving} onCommit={(v) => onChange({ engraving: v })} onViewClasp={onViewClasp} dict={dict} />
            )}

            <PriceBreakdown price={price} dict={dict} lang={config.lang} />
            <p className="flex items-start gap-2 pb-2 text-xs text-champagne-100/40">
              <Gem className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {dict.chronoHint}
            </p>
          </div>
        </>
      )}
    </aside>
  );
});
