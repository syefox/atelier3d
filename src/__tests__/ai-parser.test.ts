import { describe, expect, it } from "vitest";
import { parsePrompt, extractEngraving } from "@/lib/ai/rule-parser";
import { parseBudget, enforceBudget } from "@/lib/ai/budget";
import { DEFAULT_WATCH_CONFIG, WatchConfigPatchSchema, calculatePrice, type WatchConfig } from "@/lib/config-schema";

const base: WatchConfig = { ...DEFAULT_WATCH_CONFIG };

describe("parseBudget", () => {
  it.each([
    ["18k rose gold case with emerald dial and black alligator strap under $6,500", 6500],
    ["something below 7k please", 7000],
    ["max 8000", 8000],
    ["budget of $9,250", 9250],
    ["up to 6.5k", 6500],
    ["$5,000 budget", 5000],
    ["خلي الساعة ذهب وردي ومينا أخضر وبحد أقصى 6500 دولار", 6500],
    ["أقل من ٧٠٠٠ دولار", 7000],
    ["ميزانيتي 9 آلاف", 9000],
  ])("%s → %i", (prompt, expected) => {
    expect(parseBudget(prompt)).toBe(expected);
  });

  it.each(["18k rose gold case", "make it 2026 engraved", "مينا أخضر"])("finds no budget in %s", (prompt) => {
    expect(parseBudget(prompt)).toBeNull();
  });
});

describe("parsePrompt (English)", () => {
  it("parses the spec example", () => {
    const { patch, budget, lang } = parsePrompt("18k rose gold case with emerald dial and black alligator strap under $6,500");
    expect(patch).toEqual({ caseMaterial: "18k-rose-gold", dialColor: "emerald-green", strapMaterial: "alligator-black" });
    expect(budget).toBe(6500);
    expect(lang).toBe("en");
  });

  it("binds ambiguous colours and metals to the nearest component noun", () => {
    expect(parsePrompt("platinum case, blue dial, gold hands").patch).toEqual({
      caseMaterial: "platinum",
      dialColor: "midnight-blue",
      handFinish: "gold-plated",
    });
    expect(parsePrompt("black rubber strap and a white dial").patch).toEqual({ strapMaterial: "fluoro-rubber", dialColor: "arctic-white" });
    expect(parsePrompt("brown leather strap").patch).toEqual({ strapMaterial: "alligator-espresso" });
    expect(parsePrompt("titanium watch with fluted bezel and blued steel hands").patch).toEqual({
      caseMaterial: "matte-titanium",
      bezelStyle: "fluted-gold",
      handFinish: "blued-steel",
    });
    expect(parsePrompt("steel bracelet").patch).toEqual({ strapMaterial: "oyster-metal" });
  });

  it("extracts quoted engravings and frames the clasp", () => {
    expect(parsePrompt('engrave "For Adam 2026"').patch).toEqual({ engraving: "For Adam 2026", cameraPreset: "clasp" });
    expect(extractEngraving('engrave "<script>alert(1)</script> hi"')).toBe("scriptalert1scri");
    expect(extractEngraving("no engraving request")).toBeNull();
  });

  it("understands camera requests", () => {
    expect(parsePrompt("show me a close-up of the dial").patch.cameraPreset).toBe("dial-macro");
    expect(parsePrompt("side view").patch.cameraPreset).toBe("side-profile");
  });

  it("returns an empty, valid patch for unrelated text", () => {
    const result = parsePrompt("what's the weather like?");
    expect(result.patch).toEqual({});
    expect(WatchConfigPatchSchema.safeParse(result.patch).success).toBe(true);
  });
});

describe("parsePrompt (Arabic)", () => {
  it("parses the spec example", () => {
    const { patch, budget, lang } = parsePrompt("خلي الساعة ذهب وردي ومينا أخضر وبحد أقصى 6500 دولار");
    expect(patch).toEqual({ caseMaterial: "18k-rose-gold", dialColor: "emerald-green" });
    expect(budget).toBe(6500);
    expect(lang).toBe("ar");
  });

  it("handles post-nominal adjectives and the glued conjunction و", () => {
    expect(parsePrompt("علبة بلاتين ومينا أزرق وسوار جلد تمساح بني").patch).toEqual({
      caseMaterial: "platinum",
      dialColor: "midnight-blue",
      strapMaterial: "alligator-espresso",
    });
    expect(parsePrompt("عقارب ذهبية وإطار سيراميك").patch).toEqual({ handFinish: "gold-plated", bezelStyle: "tachymeter-ceramic" });
    expect(parsePrompt("سوار مطاط أسود").patch).toEqual({ strapMaterial: "fluoro-rubber" });
  });
});

describe("enforceBudget", () => {
  it("keeps requested keys and downgrades the fewest others to fit", () => {
    // default bezel is tachymeter (+650): rose gold + emerald + black alligator = 6,900 → must drop bezel
    const result = enforceBudget(base, { caseMaterial: "18k-rose-gold", dialColor: "emerald-green", strapMaterial: "alligator-black" }, 6500);
    expect(result.matchedBudget).toBe(true);
    expect(result.config.caseMaterial).toBe("18k-rose-gold");
    expect(result.config.dialColor).toBe("emerald-green");
    expect(result.config.strapMaterial).toBe("alligator-black");
    expect(result.adjustedKeys).toEqual(["bezelStyle"]);
    expect(result.config.bezelStyle).toBe("smooth-polished");
    expect(result.total).toBe(6250);
    expect(result.total).toBeLessThanOrEqual(6500);
  });

  it("leaves the config alone when already within budget or no budget given", () => {
    expect(enforceBudget(base, { dialColor: "midnight-blue" }, 100_000).adjustedKeys).toEqual([]);
    expect(enforceBudget(base, { caseMaterial: "platinum" }, null).matchedBudget).toBe(true);
  });

  it("reports matchedBudget=false with the cheapest compliant alternative when impossible", () => {
    const result = enforceBudget(base, { caseMaterial: "platinum" }, 3000);
    expect(result.matchedBudget).toBe(false);
    expect(result.config.caseMaterial).toBe("platinum");
    // every unlocked field at its cheapest
    expect(result.total).toBe(calculatePrice({ ...base, caseMaterial: "platinum", caseSize: "38mm", bezelStyle: "smooth-polished", strapMaterial: "fluoro-rubber" }).total);
  });

  it("is deterministic", () => {
    const a = enforceBudget(base, { handFinish: "gold-plated" }, 3500);
    const b = enforceBudget(base, { handFinish: "gold-plated" }, 3500);
    expect(a).toEqual(b);
    expect(a.total).toBeLessThanOrEqual(3500);
  });
});

describe("extractEngraving (bare form)", () => {
  it.each([
    ["engrave JM 2026 on the clasp", "JM 2026"],
    ["engraving: Happy 40th", "Happy 40th"],
    ["no engraving request", null],
  ])("%s → %s", (prompt, expected) => {
    expect(extractEngraving(prompt)).toBe(expected);
  });
});
