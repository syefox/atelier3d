// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/configure/route";
import { configureRing, enforceRingBudget, validateRingLlmOutput } from "@/lib/ai/ring-configure";
import { parseRingPrompt } from "@/lib/ai/ring-parser";
import { parsePrompt } from "@/lib/ai/rule-parser";
import {
  BAND_PROFILES,
  CARAT_WEIGHTS,
  DEFAULT_RING_CONFIG,
  RING_METALS,
  RING_SETTINGS,
  RING_STONES,
  RingConfigSchema,
  STONE_SHAPES,
  applyRingPatch,
  calculateRingPrice,
  decodeRingConfig,
  encodeRingConfig,
  getDefaultRingConfig,
  ringInnerDiameterMm,
  stonePrice,
  type RingConfig,
} from "@/lib/ring-schema";

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/configure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("LLM_BASE_URL", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("ring schema", () => {
  it("fills defaults and rejects unknown keys or values", () => {
    expect(RingConfigSchema.parse({})).toEqual(DEFAULT_RING_CONFIG);
    expect(RingConfigSchema.safeParse({ metal: "silver" }).success).toBe(false);
    expect(RingConfigSchema.safeParse({ extra: 1 }).success).toBe(false);
    expect(RingConfigSchema.safeParse({ engraving: "<script>" }).success).toBe(false);
  });

  it("applies a patch without mutating the source", () => {
    const base = getDefaultRingConfig();
    const next = applyRingPatch(base, { stone: "ruby", carat: "2.0" });
    expect(next.stone).toBe("ruby");
    expect(base.stone).toBe("diamond");
  });
});

describe("ring URL state", () => {
  it("round-trips a sample of configurations deterministically", () => {
    for (let i = 0; i < 64; i++) {
      const config: RingConfig = {
        ...getDefaultRingConfig(),
        metal: RING_METALS[i % RING_METALS.length]!,
        setting: RING_SETTINGS[(i >> 1) % RING_SETTINGS.length]!,
        stone: RING_STONES[(i >> 2) % RING_STONES.length]!,
        shape: STONE_SHAPES[(i >> 3) % STONE_SHAPES.length]!,
        carat: CARAT_WEIGHTS[i % CARAT_WEIGHTS.length]!,
        band: BAND_PROFILES[(i >> 4) % BAND_PROFILES.length]!,
        engraving: i % 3 === 0 ? "Forever 2026" : "",
      };
      const encoded = encodeRingConfig(config);
      expect(decodeRingConfig(new URLSearchParams(encoded))).toEqual(config);
      expect(encodeRingConfig(config)).toBe(encoded);
    }
  });

  it("falls back per field on tampered values", () => {
    const decoded = decodeRingConfig(new URLSearchParams("metal=tin&stone=ruby&ct=99&size=3&engr=%3Cb%3E"));
    expect(decoded).toEqual({ ...DEFAULT_RING_CONFIG, stone: "ruby" });
  });
});

describe("ring pricing", () => {
  it("prices the default ring from its lines", () => {
    const breakdown = calculateRingPrice(getDefaultRingConfig());
    expect(breakdown.total).toBe(650 + 1600 + 0 + 6200 + 0);
    expect(breakdown.options.map((l) => l.key)).toEqual(["metal", "setting", "stone", "band"]);
  });

  it("grows faster than linearly with carat and orders stones by rarity", () => {
    expect(stonePrice("diamond", "round-brilliant", "2.0")).toBeGreaterThan(2 * stonePrice("diamond", "round-brilliant", "1.0"));
    expect(stonePrice("sapphire", "oval", "1.0")).toBeLessThan(stonePrice("diamond", "oval", "1.0"));
  });

  it("prices three-stone side diamonds by center carat and adds engraving", () => {
    const small = calculateRingPrice({ ...getDefaultRingConfig(), setting: "three-stone", carat: "0.5" });
    const big = calculateRingPrice({ ...getDefaultRingConfig(), setting: "three-stone", carat: "2.0", engraving: "Always" });
    const settingDelta = (b: typeof small) => b.options.find((l) => (l.key as string) === "setting")!.delta;
    expect(settingDelta(big)).toBeGreaterThan(settingDelta(small));
    expect(big.options.at(-1)).toMatchObject({ key: "engraving", delta: 75 });
  });

  it("maps US sizes to inner diameters", () => {
    expect(ringInnerDiameterMm("6")).toBeCloseTo(16.5, 1);
    expect(ringInnerDiameterMm("11")).toBeGreaterThan(ringInnerDiameterMm("4"));
  });
});

describe("ring prompt parser (EN/AR)", () => {
  it.each([
    [
      "1.5 ct oval sapphire with a diamond halo in white gold under $12,000",
      { metal: "18k-white-gold", setting: "halo", stone: "sapphire", shape: "oval", carat: "1.5" },
      12000,
    ],
    [
      "Platinum three-stone ring, 2 carat emerald cut diamond, knife edge band",
      { metal: "platinum", setting: "three-stone", stone: "diamond", shape: "emerald-cut", carat: "2.0", band: "knife-edge" },
      null,
    ],
    [
      "خاتم ذهب وردي مع ألماس دائري قيراط واحد وحلقة مرصعة بحد أقصى 10000 دولار",
      { metal: "18k-rose-gold", stone: "diamond", shape: "round-brilliant", carat: "1.0", band: "pave" },
      10000,
    ],
    ["خاتم زمرد قطع أميرة بإطار مغلق ذهب أصفر", { metal: "18k-yellow-gold", setting: "bezel-set", stone: "emerald", shape: "princess" }, null],
    ["ruby solitaire, size 7.5, engrave 'Always'", { stone: "ruby", setting: "solitaire", ringSize: "7.5", engraving: "Always", cameraPreset: "profile" }, null],
  ])("%s", (prompt, patch, budget) => {
    const parsed = parseRingPrompt(prompt);
    expect(parsed.patch).toEqual(patch);
    expect(parsed.budget).toBe(budget);
  });

  it("snaps odd carats and sizes to the nearest offered value", () => {
    expect(parseRingPrompt("a 1.3 carat stone").patch.carat).toBe("1.5");
    expect(parseRingPrompt("size 14").patch.ringSize).toBe("11");
  });

  it("returns an empty patch for unrelated text", () => {
    expect(parseRingPrompt("hello there").patch).toEqual({});
  });
});

describe("ring budget + configure", () => {
  it("keeps requested fields and downgrades the rest to fit", () => {
    const current: RingConfig = { ...getDefaultRingConfig(), band: "pave", setting: "halo" };
    const result = enforceRingBudget(current, { stone: "diamond", carat: "1.5" }, 13000);
    expect(result.matchedBudget).toBe(true);
    expect(result.total).toBeLessThanOrEqual(13000);
    expect(result.config.stone).toBe("diamond");
    expect(result.config.carat).toBe("1.5");
    expect(result.adjustedKeys.length).toBeGreaterThan(0);
  });

  it("answers in the prompt's language with a minimal patch", async () => {
    const result = await configureRing(
      { product: "ring", prompt: "خاتم ذهب وردي مع ألماس دائري قيراط واحد وحلقة مرصعة بحد أقصى 10000 دولار", currentConfig: getDefaultRingConfig() },
      { llm: null },
    );
    expect(result.lang).toBe("ar");
    expect(result.matchedBudget).toBe(true);
    expect(result.total).toBeLessThanOrEqual(10000);
    expect(result.patch).toEqual({ metal: "18k-rose-gold", band: "pave" });
    expect(result.explanation).toContain("ذهب وردي");
  });

  it("validates LLM output strictly", () => {
    expect(validateRingLlmOutput({ metal: "platinum", stone: null, carat: "2.0", budgetUsd: 9000 })).toEqual({
      patch: { metal: "platinum", carat: "2.0" },
      budget: 9000,
    });
    expect(() => validateRingLlmOutput({ metal: "silver" })).toThrow();
  });
});

describe("POST /api/configure with product: ring", () => {
  it("configures a ring", async () => {
    const res = await post({ product: "ring", prompt: "1.5 ct oval sapphire halo in white gold under $12,000", currentConfig: DEFAULT_RING_CONFIG });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { patch: Record<string, string>; matchedBudget: boolean; total: number };
    expect(body.patch).toMatchObject({ stone: "sapphire", shape: "oval", setting: "halo", metal: "18k-white-gold" });
    expect(body.matchedBudget).toBe(true);
    expect(body.total).toBeLessThanOrEqual(12000);
  });

  it("rejects a watch config sent as a ring and vice versa", async () => {
    expect((await post({ product: "ring", prompt: "x", currentConfig: { caseMaterial: "platinum" } })).status).toBe(400);
    expect((await post({ product: "watch", prompt: "x", currentConfig: { metal: "platinum" } })).status).toBe(400);
    expect((await post({ product: "bracelet", prompt: "x", currentConfig: {} })).status).toBe(400);
  });
});

describe("watch parser: new options", () => {
  it.each([
    [
      "black ceramic 38mm with a diamond bezel, salmon clous de paris dial on suede",
      { caseMaterial: "black-ceramic", caseSize: "38mm", bezelStyle: "gem-set", dialColor: "salmon-pink", dialFinish: "clous-de-paris", strapMaterial: "suede-taupe" },
    ],
    ["ساعة كبيرة من السيراميك الأسود مع مينا رمادي مطلي بالمينا", { caseMaterial: "black-ceramic", caseSize: "44mm", dialColor: "slate-grey", dialFinish: "grand-feu-enamel" }],
    ["make it smaller with a gem-set bezel and grey dial", { caseSize: "38mm", bezelStyle: "gem-set", dialColor: "slate-grey" }],
  ])("%s", (prompt, patch) => {
    expect(parsePrompt(prompt).patch).toEqual(patch);
  });

  it("does not read sizes inside quoted engraving", () => {
    expect(parsePrompt("engrave 'BIG 44mm'").patch.caseSize).toBeUndefined();
  });
});
