"use client";

import { forwardRef, useState } from "react";
import { ChevronDown, ChevronUp, CircleDot, Diamond, Gem, PenLine, Share2 } from "lucide-react";
import {
  BAND_PROFILES,
  CARAT_WEIGHTS,
  RING_METALS,
  RING_PRICE_TABLE,
  RING_SETTINGS,
  RING_SIZES,
  RING_STONES,
  STONE_SHAPES,
  ringInnerDiameterMm,
  sideStonesPrice,
  stonePrice,
  type RingConfig,
  type RingConfigPatch,
} from "@/lib/ring-schema";
import type { PriceBreakdown as Breakdown } from "@/lib/config-schema";
import { formatUSD } from "@/lib/i18n";
import type { RingDictionary } from "@/lib/ring-i18n";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import { RING_METAL_PBR, STONE_OPTICS } from "@/lib/materials";
import { EngravingField } from "./EngravingField";
import { OptionGrid } from "./OptionGrid";
import { PriceBreakdown } from "./PriceBreakdown";

export const RING_TABS = ["metal", "setting", "stone", "band", "engraving"] as const;
type RingTab = (typeof RING_TABS)[number];
const TAB_ICONS = { metal: CircleDot, setting: Diamond, stone: Gem, band: CircleDot, engraving: PenLine } as const;

const metal = (hex: string) => `radial-gradient(circle at 30% 25%, #ffffff 0%, ${hex} 38%, color-mix(in srgb, ${hex} 55%, #000) 100%)`;
const gem = (hex: string) => `conic-gradient(from 20deg, ${hex}, #ffffff 15%, ${hex} 30%, color-mix(in srgb, ${hex} 60%, #000) 50%, #ffffff 65%, ${hex} 80%, ${hex})`;
const SHAPE_SWATCH: Record<(typeof STONE_SHAPES)[number], string> = {
  "round-brilliant": gem("#dfe6ee"),
  oval: gem("#dfe6ee"),
  princess: gem("#dfe6ee"),
  "emerald-cut": gem("#dfe6ee"),
};

export function ringLineLabel(dict: RingDictionary) {
  return (line: Breakdown["options"][number]) => {
    const o = dict.ring.options;
    const s = dict.ring.sections;
    switch (line.key as string) {
      case "metal":
        return `${s.metal} · ${o.metal[line.value as RingConfig["metal"]] ?? line.value}`;
      case "setting":
        return `${s.setting} · ${o.setting[line.value as RingConfig["setting"]] ?? line.value}`;
      case "stone": {
        const [ct, stone, shape] = line.value.split("|") as [RingConfig["carat"], RingConfig["stone"], RingConfig["shape"]];
        return `${s.centerStone} · ${o.carat[ct]} ${o.shape[shape]} ${o.stone[stone]}`;
      }
      case "band":
        return `${s.band} · ${o.band[line.value as RingConfig["band"]] ?? line.value}`;
      case "engraving":
        return `${s.engraving} · “${line.value}”`;
      default:
        return line.label;
    }
  };
}

export interface RingStudioPanelProps {
  config: RingConfig;
  price: Breakdown;
  dict: RingDictionary;
  tier: ViewportTier;
  expanded: boolean;
  onToggleExpanded: () => void;
  onChange: (patch: RingConfigPatch) => void;
  onShare: () => void;
  onViewInside: () => void;
}

export const RingStudioPanel = forwardRef<HTMLElement, RingStudioPanelProps>(function RingStudioPanel(
  { config, price, dict, tier, expanded, onToggleExpanded, onChange, onShare, onViewInside },
  ref,
) {
  const [tab, setTab] = useState<RingTab>("metal");
  const mobile = tier === "mobile";
  const showBody = !mobile || expanded;
  const o = dict.ring.options;
  const s = dict.ring.sections;
  const common = { lang: config.lang, includedLabel: dict.included };

  return (
    <aside
      ref={ref}
      aria-label={dict.configure}
      data-testid="ring-studio-panel"
      className={`glass pointer-events-auto fixed z-30 flex flex-col overflow-hidden ${
        mobile ? "inset-x-0 bottom-0 rounded-t-3xl pb-[env(safe-area-inset-bottom)]" : "inset-y-4 end-4 w-[380px] rounded-3xl"
      } ${mobile && expanded ? "max-h-[58vh]" : ""}`}
    >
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
            {RING_TABS.map((key) => {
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
                  <span className="w-full truncate text-center">{dict.ring.tabs[key]}</span>
                </button>
              );
            })}
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-3 scrollbar-thin">
            {tab === "metal" && (
              <OptionGrid
                name="metal"
                legend={s.metal}
                items={RING_METALS.map((v) => ({ value: v, label: o.metal[v], delta: RING_PRICE_TABLE.metal[v], swatch: metal(RING_METAL_PBR[v].color) }))}
                selected={config.metal}
                onSelect={(v) => onChange({ metal: v })}
                {...common}
              />
            )}
            {tab === "setting" && (
              <OptionGrid
                name="setting"
                legend={s.setting}
                items={RING_SETTINGS.map((v) => ({
                  value: v,
                  label: o.setting[v],
                  delta: v === "three-stone" ? sideStonesPrice(config.carat) : RING_PRICE_TABLE.setting[v],
                  swatch: gem("#e8edf3"),
                }))}
                selected={config.setting}
                onSelect={(v) => onChange({ setting: v })}
                {...common}
              />
            )}
            {tab === "stone" && (
              <>
                <OptionGrid
                  name="stone"
                  legend={s.stone}
                  items={RING_STONES.map((v) => ({ value: v, label: o.stone[v], delta: stonePrice(v, config.shape, config.carat), swatch: gem(STONE_OPTICS[v].color === "#ffffff" ? "#dfe6ee" : STONE_OPTICS[v].color) }))}
                  selected={config.stone}
                  onSelect={(v) => onChange({ stone: v })}
                  {...common}
                />
                <OptionGrid
                  name="shape"
                  legend={s.shape}
                  items={STONE_SHAPES.map((v) => ({ value: v, label: o.shape[v], delta: stonePrice(config.stone, v, config.carat), swatch: SHAPE_SWATCH[v] }))}
                  selected={config.shape}
                  onSelect={(v) => onChange({ shape: v })}
                  {...common}
                />
                <OptionGrid
                  name="carat"
                  legend={s.carat}
                  items={CARAT_WEIGHTS.map((v) => ({ value: v, label: o.carat[v], delta: stonePrice(config.stone, config.shape, v), swatch: "" }))}
                  selected={config.carat}
                  onSelect={(v) => onChange({ carat: v })}
                  compact
                  columns={4}
                  {...common}
                />
              </>
            )}
            {tab === "band" && (
              <>
                <OptionGrid
                  name="band"
                  legend={s.band}
                  items={BAND_PROFILES.map((v) => ({ value: v, label: o.band[v], delta: RING_PRICE_TABLE.band[v], swatch: metal(RING_METAL_PBR[config.metal].color) }))}
                  selected={config.band}
                  onSelect={(v) => onChange({ band: v })}
                  {...common}
                />
                <fieldset className="space-y-2">
                  <legend className="mb-2 text-[11px] font-medium tracking-[0.18em] text-champagne-200/60 uppercase">{s.ringSize}</legend>
                  <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={s.ringSize}>
                    {RING_SIZES.map((size) => {
                      const active = size === config.ringSize;
                      return (
                        <button
                          key={size}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`ringSize-${size}`}
                          onClick={() => onChange({ ringSize: size })}
                          className={`rounded-lg border py-1.5 font-mono text-xs tabular-nums transition ${
                            active ? "border-champagne-300/70 bg-champagne-300/10 text-champagne-50" : "border-white/5 text-champagne-100/70 hover:border-champagne-300/30"
                          }`}
                          dir="ltr"
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-champagne-100/50">
                    {dict.ring.sizeHint}{" "}
                    <span dir="ltr" className="font-mono">
                      Ø {ringInnerDiameterMm(config.ringSize).toFixed(1)} mm
                    </span>
                  </p>
                </fieldset>
              </>
            )}
            {tab === "engraving" && (
              <EngravingField value={config.engraving} onCommit={(v) => onChange({ engraving: v })} onViewClasp={onViewInside} dict={dict} />
            )}

            <PriceBreakdown price={price} dict={dict} lang={config.lang} lineLabel={ringLineLabel(dict)} />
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
