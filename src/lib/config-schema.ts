import { z } from "zod";

/**
 * Canonical watch configuration.
 *
 * This file is the single source of truth for:
 *  - the shape and defaults of a configuration,
 *  - pricing,
 *  - URL serialization (share links),
 *  - the patch shape the AI copilot is allowed to emit.
 */

export const CASE_MATERIALS = [
  "brushed-steel",
  "18k-yellow-gold",
  "18k-rose-gold",
  "platinum",
  "matte-titanium",
] as const;
export const BEZEL_STYLES = ["smooth-polished", "tachymeter-ceramic", "fluted-gold"] as const;
export const DIAL_COLORS = [
  "obsidian-black",
  "midnight-blue",
  "emerald-green",
  "champagne-silver",
  "arctic-white",
] as const;
export const STRAP_MATERIALS = [
  "alligator-black",
  "alligator-espresso",
  "oyster-metal",
  "fluoro-rubber",
] as const;
export const HAND_FINISHES = ["rhodium", "gold-plated", "blued-steel"] as const;
export const CAMERA_PRESETS = ["hero", "dial-macro", "side-profile", "clasp"] as const;
export const LANGS = ["en", "ar"] as const;

export const ENGRAVING_MAX_LENGTH = 16;
export const ENGRAVING_PATTERN = /^[A-Za-z0-9 ]*$/;

export const CaseMaterialSchema = z.enum(CASE_MATERIALS);
export const BezelStyleSchema = z.enum(BEZEL_STYLES);
export const DialColorSchema = z.enum(DIAL_COLORS);
export const StrapMaterialSchema = z.enum(STRAP_MATERIALS);
export const HandFinishSchema = z.enum(HAND_FINISHES);
export const CameraPresetSchema = z.enum(CAMERA_PRESETS);
export const LangSchema = z.enum(LANGS);
export const EngravingSchema = z
  .string()
  .max(ENGRAVING_MAX_LENGTH, { message: `Engraving is limited to ${ENGRAVING_MAX_LENGTH} characters` })
  .regex(ENGRAVING_PATTERN, { message: "Engraving allows letters, digits and spaces only" });

export type CaseMaterial = z.infer<typeof CaseMaterialSchema>;
export type BezelStyle = z.infer<typeof BezelStyleSchema>;
export type DialColor = z.infer<typeof DialColorSchema>;
export type StrapMaterial = z.infer<typeof StrapMaterialSchema>;
export type HandFinish = z.infer<typeof HandFinishSchema>;
export type CameraPreset = z.infer<typeof CameraPresetSchema>;
export type Lang = z.infer<typeof LangSchema>;

export const DEFAULT_WATCH_CONFIG = Object.freeze({
  caseMaterial: "brushed-steel",
  bezelStyle: "tachymeter-ceramic",
  dialColor: "obsidian-black",
  strapMaterial: "alligator-black",
  handFinish: "rhodium",
  engraving: "",
  cameraPreset: "hero",
  lang: "en",
} as const satisfies {
  caseMaterial: CaseMaterial;
  bezelStyle: BezelStyle;
  dialColor: DialColor;
  strapMaterial: StrapMaterial;
  handFinish: HandFinish;
  engraving: string;
  cameraPreset: CameraPreset;
  lang: Lang;
});

/** Full configuration; every field has a default so `parse({})` yields the house configuration. */
export const WatchConfigSchema = z
  .object({
    caseMaterial: CaseMaterialSchema.default(DEFAULT_WATCH_CONFIG.caseMaterial),
    bezelStyle: BezelStyleSchema.default(DEFAULT_WATCH_CONFIG.bezelStyle),
    dialColor: DialColorSchema.default(DEFAULT_WATCH_CONFIG.dialColor),
    strapMaterial: StrapMaterialSchema.default(DEFAULT_WATCH_CONFIG.strapMaterial),
    handFinish: HandFinishSchema.default(DEFAULT_WATCH_CONFIG.handFinish),
    engraving: EngravingSchema.default(DEFAULT_WATCH_CONFIG.engraving),
    cameraPreset: CameraPresetSchema.default(DEFAULT_WATCH_CONFIG.cameraPreset),
    lang: LangSchema.default(DEFAULT_WATCH_CONFIG.lang),
  })
  .strict();

export type WatchConfig = z.infer<typeof WatchConfigSchema>;

/**
 * Patch shape: every field optional, no defaults (an omitted key means "leave as is"),
 * unknown keys rejected. This is the only shape the AI layer may return.
 */
export const WatchConfigPatchSchema = z
  .object({
    caseMaterial: CaseMaterialSchema,
    bezelStyle: BezelStyleSchema,
    dialColor: DialColorSchema,
    strapMaterial: StrapMaterialSchema,
    handFinish: HandFinishSchema,
    engraving: EngravingSchema,
    cameraPreset: CameraPresetSchema,
    lang: LangSchema,
  })
  .partial()
  .strict();

export type WatchConfigPatch = z.infer<typeof WatchConfigPatchSchema>;

export const CONFIG_KEYS = [
  "caseMaterial",
  "bezelStyle",
  "dialColor",
  "strapMaterial",
  "handFinish",
  "engraving",
  "cameraPreset",
  "lang",
] as const satisfies ReadonlyArray<keyof WatchConfig>;

export function getDefaultConfig(): WatchConfig {
  return { ...DEFAULT_WATCH_CONFIG };
}

export function applyPatch(config: WatchConfig, patch: WatchConfigPatch): WatchConfig {
  const merged = { ...config };
  for (const key of CONFIG_KEYS) {
    const value = patch[key];
    if (value !== undefined) {
      (merged as Record<string, unknown>)[key] = value;
    }
  }
  return WatchConfigSchema.parse(merged);
}

/* ------------------------------------------------------------------------------------------ */
/* Pricing                                                                                     */
/* ------------------------------------------------------------------------------------------ */

/** Base price (USD) of the chronograph in steel, smooth bezel, black dial, rubber, rhodium hands. */
export const BASE_PRICE_USD = 2950;
export const ENGRAVING_PRICE_USD = 95;

export const PRICE_TABLE = {
  caseMaterial: {
    "brushed-steel": 0,
    "matte-titanium": 450,
    "18k-yellow-gold": 2400,
    "18k-rose-gold": 2600,
    platinum: 4800,
  },
  bezelStyle: {
    "smooth-polished": 0,
    "tachymeter-ceramic": 650,
    "fluted-gold": 1200,
  },
  dialColor: {
    "obsidian-black": 0,
    "arctic-white": 120,
    "midnight-blue": 180,
    "champagne-silver": 220,
    "emerald-green": 250,
  },
  strapMaterial: {
    "fluoro-rubber": 0,
    "alligator-black": 450,
    "alligator-espresso": 450,
    "oyster-metal": 900,
  },
  handFinish: {
    rhodium: 0,
    "blued-steel": 160,
    "gold-plated": 280,
  },
} as const satisfies {
  caseMaterial: Record<CaseMaterial, number>;
  bezelStyle: Record<BezelStyle, number>;
  dialColor: Record<DialColor, number>;
  strapMaterial: Record<StrapMaterial, number>;
  handFinish: Record<HandFinish, number>;
};

export type PricedKey = keyof typeof PRICE_TABLE | "engraving";

export const PRICED_KEYS = [
  "caseMaterial",
  "bezelStyle",
  "dialColor",
  "strapMaterial",
  "handFinish",
] as const satisfies ReadonlyArray<keyof typeof PRICE_TABLE>;

export interface PriceLine {
  /** English label, stable for logs/tests; the UI localizes via `key` + `value`. */
  label: string;
  delta: number;
  key: PricedKey;
  value: string;
}

export interface PriceBreakdown {
  base: number;
  options: PriceLine[];
  total: number;
}

const KEY_LABELS: Record<PricedKey, string> = {
  caseMaterial: "Case",
  bezelStyle: "Bezel",
  dialColor: "Dial",
  strapMaterial: "Strap",
  handFinish: "Hands",
  engraving: "Engraving",
};

export function humanize(value: string): string {
  return value
    .split("-")
    .map((part) => (/^\d+k$/i.test(part) ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(" ");
}

export function priceOf<K extends keyof typeof PRICE_TABLE>(key: K, value: keyof (typeof PRICE_TABLE)[K]): number {
  return PRICE_TABLE[key][value] as number;
}

/** Pure and deterministic: same config in, same breakdown out (integer USD). */
export function calculatePrice(config: WatchConfig): PriceBreakdown {
  const options: PriceLine[] = PRICED_KEYS.map((key) => {
    const value = config[key];
    const table = PRICE_TABLE[key] as Record<string, number>;
    return {
      key,
      value,
      label: `${KEY_LABELS[key]}: ${humanize(value)}`,
      delta: table[value] ?? 0,
    };
  });
  if (config.engraving.trim().length > 0) {
    options.push({
      key: "engraving",
      value: config.engraving,
      label: `${KEY_LABELS.engraving}: "${config.engraving}"`,
      delta: ENGRAVING_PRICE_USD,
    });
  }
  const total = options.reduce((sum, line) => sum + line.delta, BASE_PRICE_USD);
  return { base: BASE_PRICE_USD, options, total };
}

/* ------------------------------------------------------------------------------------------ */
/* URL serialization                                                                           */
/* ------------------------------------------------------------------------------------------ */

/** Short, stable query keys. Order here is the serialization order (deterministic URLs). */
export const URL_KEYS = {
  caseMaterial: "case",
  bezelStyle: "bezel",
  dialColor: "dial",
  strapMaterial: "strap",
  handFinish: "hands",
  engraving: "engr",
  cameraPreset: "cam",
  lang: "lang",
} as const satisfies Record<keyof WatchConfig, string>;

const FIELD_SCHEMAS = WatchConfigSchema.shape;

/**
 * Serializes every field in a fixed order. All fields are written (even defaults) so a
 * shared link keeps its meaning if house defaults change later.
 */
export function encodeConfigToSearchParams(config: WatchConfig): string {
  const safe = WatchConfigSchema.parse(config);
  const params = new URLSearchParams();
  for (const key of CONFIG_KEYS) {
    params.set(URL_KEYS[key], String(safe[key]));
  }
  return params.toString();
}

type ParamsLike = URLSearchParams | { get(name: string): string | null };

/**
 * Field-by-field decoding: a tampered or invalid value falls back to that field's default
 * while valid neighbours are kept. Never throws.
 */
export function decodeConfigFromSearchParams(params: ParamsLike): WatchConfig {
  const result: Record<string, unknown> = { ...DEFAULT_WATCH_CONFIG };
  for (const key of CONFIG_KEYS) {
    let raw: string | null = null;
    try {
      raw = params.get(URL_KEYS[key]);
    } catch {
      raw = null;
    }
    if (raw === null) continue;
    const parsed = FIELD_SCHEMAS[key].safeParse(raw);
    if (parsed.success) result[key] = parsed.data;
  }
  const final = WatchConfigSchema.safeParse(result);
  return final.success ? final.data : getDefaultConfig();
}

/** Helper for server components where Next.js hands us a plain record. */
export function searchParamsFromRecord(record: Record<string, string | string[] | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(record)) {
    if (typeof value === "string") params.set(name, value);
    else if (Array.isArray(value) && typeof value[0] === "string") params.set(name, value[0]);
  }
  return params;
}

export function configsEqual(a: WatchConfig, b: WatchConfig): boolean {
  return CONFIG_KEYS.every((key) => a[key] === b[key]);
}
