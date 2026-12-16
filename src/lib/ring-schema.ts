import { z } from "zod";
import { EngravingSchema, LangSchema, humanize } from "./config-schema";
import type { PriceBreakdown, PriceLine } from "./config-schema";

/**
 * Canonical ring configuration: same contract as the watch (Zod defaults, pure pricing,
 * deterministic URL state with per-field fallback, strict partial patch for the AI layer).
 */

export const RING_METALS = ["18k-yellow-gold", "18k-rose-gold", "18k-white-gold", "platinum"] as const;
export const RING_SETTINGS = ["solitaire", "halo", "three-stone", "bezel-set"] as const;
export const RING_STONES = ["diamond", "sapphire", "emerald", "ruby"] as const;
export const STONE_SHAPES = ["round-brilliant", "oval", "princess", "emerald-cut"] as const;
export const CARAT_WEIGHTS = ["0.5", "1.0", "1.5", "2.0"] as const;
export const BAND_PROFILES = ["classic-dome", "knife-edge", "flat-comfort", "pave"] as const;
export const RING_SIZES = ["4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11"] as const;
export const RING_CAMERA_PRESETS = ["hero", "top-down", "profile", "macro"] as const;

export const RingMetalSchema = z.enum(RING_METALS);
export const RingSettingSchema = z.enum(RING_SETTINGS);
export const RingStoneSchema = z.enum(RING_STONES);
export const StoneShapeSchema = z.enum(STONE_SHAPES);
export const CaratWeightSchema = z.enum(CARAT_WEIGHTS);
export const BandProfileSchema = z.enum(BAND_PROFILES);
export const RingSizeSchema = z.enum(RING_SIZES);
export const RingCameraPresetSchema = z.enum(RING_CAMERA_PRESETS);

export type RingMetal = z.infer<typeof RingMetalSchema>;
export type RingSetting = z.infer<typeof RingSettingSchema>;
export type RingStone = z.infer<typeof RingStoneSchema>;
export type StoneShape = z.infer<typeof StoneShapeSchema>;
export type CaratWeight = z.infer<typeof CaratWeightSchema>;
export type BandProfile = z.infer<typeof BandProfileSchema>;
export type RingSize = z.infer<typeof RingSizeSchema>;
export type RingCameraPreset = z.infer<typeof RingCameraPresetSchema>;

export const DEFAULT_RING_CONFIG = Object.freeze({
  metal: "platinum",
  setting: "solitaire",
  stone: "diamond",
  shape: "round-brilliant",
  carat: "1.0",
  band: "classic-dome",
  ringSize: "6",
  engraving: "",
  cameraPreset: "hero",
  lang: "en",
} as const);

export const RingConfigSchema = z
  .object({
    metal: RingMetalSchema.default(DEFAULT_RING_CONFIG.metal),
    setting: RingSettingSchema.default(DEFAULT_RING_CONFIG.setting),
    stone: RingStoneSchema.default(DEFAULT_RING_CONFIG.stone),
    shape: StoneShapeSchema.default(DEFAULT_RING_CONFIG.shape),
    carat: CaratWeightSchema.default(DEFAULT_RING_CONFIG.carat),
    band: BandProfileSchema.default(DEFAULT_RING_CONFIG.band),
    ringSize: RingSizeSchema.default(DEFAULT_RING_CONFIG.ringSize),
    engraving: EngravingSchema.default(DEFAULT_RING_CONFIG.engraving),
    cameraPreset: RingCameraPresetSchema.default(DEFAULT_RING_CONFIG.cameraPreset),
    lang: LangSchema.default(DEFAULT_RING_CONFIG.lang),
  })
  .strict();

export type RingConfig = z.infer<typeof RingConfigSchema>;

export const RingConfigPatchSchema = z
  .object({
    metal: RingMetalSchema,
    setting: RingSettingSchema,
    stone: RingStoneSchema,
    shape: StoneShapeSchema,
    carat: CaratWeightSchema,
    band: BandProfileSchema,
    ringSize: RingSizeSchema,
    engraving: EngravingSchema,
    cameraPreset: RingCameraPresetSchema,
    lang: LangSchema,
  })
  .partial()
  .strict();

export type RingConfigPatch = z.infer<typeof RingConfigPatchSchema>;

export const RING_KEYS = [
  "metal",
  "setting",
  "stone",
  "shape",
  "carat",
  "band",
  "ringSize",
  "engraving",
  "cameraPreset",
  "lang",
] as const satisfies ReadonlyArray<keyof RingConfig>;

export function getDefaultRingConfig(): RingConfig {
  return { ...DEFAULT_RING_CONFIG };
}

export function applyRingPatch(config: RingConfig, patch: RingConfigPatch): RingConfig {
  const merged: Record<string, unknown> = { ...config };
  for (const key of RING_KEYS) {
    if (patch[key] !== undefined) merged[key] = patch[key];
  }
  return RingConfigSchema.parse(merged);
}

/* ------------------------------------------------------------------------------------------ */
/* Pricing                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export const RING_BASE_PRICE_USD = 650;
export const RING_ENGRAVING_PRICE_USD = 75;

export const RING_PRICE_TABLE = {
  metal: { "18k-yellow-gold": 900, "18k-rose-gold": 900, "18k-white-gold": 1000, platinum: 1600 },
  setting: { solitaire: 0, "bezel-set": 250, halo: 1400, "three-stone": 0 /* priced by carat, see below */ },
  band: { "classic-dome": 0, "flat-comfort": 100, "knife-edge": 150, pave: 1200 },
} as const satisfies {
  metal: Record<RingMetal, number>;
  setting: Record<RingSetting, number>;
  band: Record<BandProfile, number>;
};

/** USD per carat at 1.0 ct. Larger stones are rarer: price scales with carat^1.6. */
export const STONE_PER_CARAT: Record<RingStone, number> = {
  diamond: 6200,
  sapphire: 2400,
  emerald: 3000,
  ruby: 3400,
};
export const SHAPE_FACTOR: Record<StoneShape, number> = {
  "round-brilliant": 1,
  oval: 0.92,
  "emerald-cut": 0.9,
  princess: 0.88,
};

const roundTo10 = (n: number) => Math.round(n / 10) * 10;

export function stonePrice(stone: RingStone, shape: StoneShape, carat: CaratWeight): number {
  return roundTo10(STONE_PER_CARAT[stone] * Math.pow(Number(carat), 1.6) * SHAPE_FACTOR[shape]);
}

/** Two diamond side stones at 30% of the center weight each. */
export function sideStonesPrice(carat: CaratWeight): number {
  return 2 * roundTo10(STONE_PER_CARAT.diamond * Math.pow(Number(carat) * 0.3, 1.6));
}

export type RingPricedKey = "metal" | "setting" | "stone" | "band" | "engraving";

export function calculateRingPrice(config: RingConfig): PriceBreakdown {
  const lines: PriceLine[] = [];
  const push = (key: RingPricedKey, value: string, label: string, delta: number) =>
    lines.push({ key: key as PriceLine["key"], value, label, delta });

  push("metal", config.metal, `Metal: ${humanize(config.metal)}`, RING_PRICE_TABLE.metal[config.metal]);
  const settingDelta = config.setting === "three-stone" ? sideStonesPrice(config.carat) : RING_PRICE_TABLE.setting[config.setting];
  push("setting", config.setting, `Setting: ${humanize(config.setting)}`, settingDelta);
  push(
    "stone",
    `${config.carat}|${config.stone}|${config.shape}`,
    `Center stone: ${config.carat} ct ${humanize(config.shape)} ${humanize(config.stone)}`,
    stonePrice(config.stone, config.shape, config.carat),
  );
  push("band", config.band, `Band: ${humanize(config.band)}`, RING_PRICE_TABLE.band[config.band]);
  if (config.engraving.trim().length > 0) {
    push("engraving", config.engraving, `Engraving: "${config.engraving}"`, RING_ENGRAVING_PRICE_USD);
  }
  const total = lines.reduce((sum, l) => sum + l.delta, RING_BASE_PRICE_USD);
  return { base: RING_BASE_PRICE_USD, options: lines, total };
}

/* ------------------------------------------------------------------------------------------ */
/* URL                                                                                         */
/* ------------------------------------------------------------------------------------------ */

export const RING_URL_KEYS = {
  metal: "metal",
  setting: "setting",
  stone: "stone",
  shape: "shape",
  carat: "ct",
  band: "band",
  ringSize: "size",
  engraving: "engr",
  cameraPreset: "cam",
  lang: "lang",
} as const satisfies Record<keyof RingConfig, string>;

export function encodeRingConfig(config: RingConfig): string {
  const safe = RingConfigSchema.parse(config);
  const params = new URLSearchParams();
  for (const key of RING_KEYS) params.set(RING_URL_KEYS[key], String(safe[key]));
  return params.toString();
}

export function decodeRingConfig(params: { get(name: string): string | null }): RingConfig {
  const result: Record<string, unknown> = { ...DEFAULT_RING_CONFIG };
  const shape = RingConfigSchema.shape;
  for (const key of RING_KEYS) {
    let raw: string | null = null;
    try {
      raw = params.get(RING_URL_KEYS[key]);
    } catch {
      raw = null;
    }
    if (raw === null) continue;
    const parsed = shape[key].safeParse(raw);
    if (parsed.success) result[key] = parsed.data;
  }
  const final = RingConfigSchema.safeParse(result);
  return final.success ? final.data : getDefaultRingConfig();
}

/** Inner diameter in mm for a US ring size (ISO 8653 linear approximation). */
export function ringInnerDiameterMm(size: RingSize): number {
  return 11.63 + 0.8128 * Number(size);
}
