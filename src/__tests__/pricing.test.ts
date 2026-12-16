import { describe, expect, it } from "vitest";
import {
  BASE_PRICE_USD,
  BEZEL_STYLES,
  CASE_MATERIALS,
  DEFAULT_WATCH_CONFIG,
  DIAL_COLORS,
  ENGRAVING_PRICE_USD,
  HAND_FINISHES,
  PRICE_TABLE,
  STRAP_MATERIALS,
  calculatePrice,
  type WatchConfig,
} from "@/lib/config-schema";

const cfg = (patch: Partial<WatchConfig>): WatchConfig => ({ ...DEFAULT_WATCH_CONFIG, ...patch });

describe("calculatePrice", () => {
  it("prices the default configuration", () => {
    const price = calculatePrice(cfg({}));
    expect(price.base).toBe(BASE_PRICE_USD);
    // steel 0 + tachymeter 650 + black dial 0 + black alligator 450 + rhodium 0
    expect(price.total).toBe(2950 + 650 + 450);
    expect(price.options.map((o) => o.key)).toEqual(["caseMaterial", "caseSize", "bezelStyle", "dialColor", "dialFinish", "strapMaterial", "handFinish"]);
  });

  it.each([
    [{ caseMaterial: "18k-rose-gold", bezelStyle: "smooth-polished", dialColor: "emerald-green", strapMaterial: "alligator-black", handFinish: "rhodium" }, 6250],
    [{ caseMaterial: "platinum", bezelStyle: "fluted-gold", dialColor: "midnight-blue", strapMaterial: "oyster-metal", handFinish: "gold-plated" }, 2950 + 4800 + 1200 + 180 + 900 + 280],
    [{ caseMaterial: "brushed-steel", bezelStyle: "smooth-polished", dialColor: "obsidian-black", strapMaterial: "fluoro-rubber", handFinish: "rhodium" }, 2950],
    [{ caseMaterial: "matte-titanium", bezelStyle: "tachymeter-ceramic", dialColor: "arctic-white", strapMaterial: "fluoro-rubber", handFinish: "blued-steel" }, 2950 + 450 + 650 + 120 + 160],
    [{ caseMaterial: "18k-yellow-gold", bezelStyle: "fluted-gold", dialColor: "champagne-silver", strapMaterial: "alligator-espresso", handFinish: "gold-plated" }, 2950 + 2400 + 1200 + 220 + 450 + 280],
  ] as const)("prices %o at $%i", (patch, expected) => {
    expect(calculatePrice(cfg(patch)).total).toBe(expected);
  });

  it("prices the new options", () => {
    expect(calculatePrice(cfg({ caseSize: "38mm" })).total).toBe(calculatePrice(cfg({})).total - 150);
    expect(calculatePrice(cfg({ caseSize: "44mm", dialFinish: "grand-feu-enamel" })).total).toBe(calculatePrice(cfg({})).total + 250 + 600);
    expect(calculatePrice(cfg({ caseMaterial: "black-ceramic", bezelStyle: "gem-set" })).total).toBe(2950 + 1100 + 4500 + 450);
  });

  it("adds the engraving line only when engraving is non-blank", () => {
    expect(calculatePrice(cfg({ engraving: "   " })).options.some((o) => o.key === "engraving")).toBe(false);
    const engraved = calculatePrice(cfg({ engraving: "J M 2026" }));
    expect(engraved.options.at(-1)).toMatchObject({ key: "engraving", delta: ENGRAVING_PRICE_USD, label: 'Engraving: "J M 2026"' });
    expect(engraved.total).toBe(calculatePrice(cfg({})).total + ENGRAVING_PRICE_USD);
  });

  it("is independent of camera preset and language", () => {
    const a = calculatePrice(cfg({ cameraPreset: "clasp", lang: "ar" }));
    const b = calculatePrice(cfg({ cameraPreset: "hero", lang: "en" }));
    expect(a).toEqual(b);
  });

  it("total always equals base + sum of deltas, across every combination", () => {
    for (const caseMaterial of CASE_MATERIALS)
      for (const bezelStyle of BEZEL_STYLES)
        for (const dialColor of DIAL_COLORS)
          for (const strapMaterial of STRAP_MATERIALS)
            for (const handFinish of HAND_FINISHES) {
              const p = calculatePrice(cfg({ caseMaterial, bezelStyle, dialColor, strapMaterial, handFinish }));
              const expected =
                BASE_PRICE_USD +
                PRICE_TABLE.caseMaterial[caseMaterial] +
                PRICE_TABLE.bezelStyle[bezelStyle] +
                PRICE_TABLE.dialColor[dialColor] +
                PRICE_TABLE.strapMaterial[strapMaterial] +
                PRICE_TABLE.handFinish[handFinish];
              expect(p.total).toBe(expected);
              expect(Number.isInteger(p.total)).toBe(true);
            }
  });

  it("produces human-readable English labels", () => {
    const p = calculatePrice(cfg({ caseMaterial: "18k-yellow-gold" }));
    expect(p.options[0]).toMatchObject({ label: "Case: 18K Yellow Gold", delta: 2400 });
  });
});
