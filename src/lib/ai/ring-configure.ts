import { z } from "zod";
import { ENGRAVING_MAX_LENGTH, type Lang } from "../config-schema";
import { rt } from "../ring-i18n";
import {
  BAND_PROFILES,
  CARAT_WEIGHTS,
  RING_BASE_PRICE_USD,
  RING_CAMERA_PRESETS,
  RING_ENGRAVING_PRICE_USD,
  RING_KEYS,
  RING_METALS,
  RING_PRICE_TABLE,
  RING_SETTINGS,
  RING_SIZES,
  RING_STONES,
  RingConfigPatchSchema,
  RingConfigSchema,
  STONE_PER_CARAT,
  STONE_SHAPES,
  applyRingPatch,
  calculateRingPrice,
  type RingConfig,
  type RingConfigPatch,
} from "../ring-schema";
import { diffConfigs, searchBudget } from "./budget";
import { explainChanges } from "./explain";
import { nullableEnum, requestStructured, type LlmSettings } from "./llm";
import { parseRingPrompt } from "./ring-parser";
import type { ConfigureDeps } from "./configure";
import { llmSettingsFromEnv } from "./llm";

export const RingConfigureRequestSchema = z
  .object({
    product: z.literal("ring"),
    prompt: z.string().trim().min(1, "prompt is required").max(500, "prompt is limited to 500 characters"),
    currentConfig: RingConfigSchema,
  })
  .strict();

export type RingConfigureRequest = z.infer<typeof RingConfigureRequestSchema>;

export interface RingConfigureResponse {
  patch: RingConfigPatch;
  explanation: string;
  matchedBudget: boolean;
  total: number;
  budget: number | null;
  lang: Lang;
  source: "llm" | "rules";
}

/* ------------------------------------------------------------------------------------------ */
/* LLM                                                                                         */
/* ------------------------------------------------------------------------------------------ */

export const RING_LLM_RESPONSE_JSON_SCHEMA = {
  name: "ring_config_patch",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["metal", "setting", "stone", "shape", "carat", "band", "ringSize", "engraving", "cameraPreset", "budgetUsd"],
    properties: {
      metal: nullableEnum(RING_METALS),
      setting: nullableEnum(RING_SETTINGS),
      stone: { ...nullableEnum(RING_STONES), description: "The center stone only; accent diamonds in a halo or band do not count" },
      shape: nullableEnum(STONE_SHAPES),
      carat: nullableEnum(CARAT_WEIGHTS),
      band: nullableEnum(BAND_PROFILES),
      ringSize: nullableEnum(RING_SIZES),
      engraving: { type: ["string", "null"], description: `Max ${ENGRAVING_MAX_LENGTH} chars, A-Z a-z 0-9 and spaces only` },
      cameraPreset: nullableEnum(RING_CAMERA_PRESETS),
      budgetUsd: { type: ["number", "null"], description: "Maximum total price in USD if the user stated one" },
    },
  },
} as const;

const RingLlmRawSchema = z.object({
  metal: z.string().nullable().optional(),
  setting: z.string().nullable().optional(),
  stone: z.string().nullable().optional(),
  shape: z.string().nullable().optional(),
  carat: z.string().nullable().optional(),
  band: z.string().nullable().optional(),
  ringSize: z.string().nullable().optional(),
  engraving: z.string().nullable().optional(),
  cameraPreset: z.string().nullable().optional(),
  budgetUsd: z.number().nullable().optional(),
});

export function validateRingLlmOutput(raw: unknown): { patch: RingConfigPatch; budget: number | null } {
  const { budgetUsd, ...rest } = RingLlmRawSchema.parse(raw);
  const candidate = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null && v !== undefined && v !== ""));
  const patch = RingConfigPatchSchema.parse(candidate);
  return { patch, budget: typeof budgetUsd === "number" && budgetUsd > 0 ? Math.round(budgetUsd) : null };
}

function ringSystemPrompt(current: RingConfig): string {
  return [
    "You configure a fine-jewellery engagement ring. Convert the user's request (English or Arabic) into a JSON patch.",
    "Only set a field if the user asked for it; otherwise null. Never invent values outside the enums.",
    "`stone` is the center stone. Diamonds in a halo, pavé band or side stones are part of the setting/band, not the center stone.",
    "Arabic hints: ذهب أبيض=18k-white-gold, ذهب وردي=18k-rose-gold, ذهب/ذهب أصفر=18k-yellow-gold, بلاتين=platinum,",
    "ألماس=diamond, ياقوت أزرق=sapphire, زمرد=emerald, ياقوت أحمر=ruby, دائري=round-brilliant, بيضاوي=oval, أميرة=princess, قطع زمردي=emerald-cut,",
    "هالة=halo, ثلاثة أحجار=three-stone, إطار مغلق=bezel-set, سوليتير=solitaire, مرصع=pave, حافة السكين=knife-edge, مسطح=flat-comfort, قيراط=carat, مقاس=ring size.",
    `Base price USD ${RING_BASE_PRICE_USD}; option deltas: ${JSON.stringify(RING_PRICE_TABLE)}; center stone USD per carat at 1 ct: ${JSON.stringify(STONE_PER_CARAT)} (scales with carat^1.6); engraving +${RING_ENGRAVING_PRICE_USD}.`,
    "If the user states a maximum price, put it in budgetUsd (the server enforces it).",
    `Current configuration: ${JSON.stringify(current)}.`,
  ].join("\n");
}

export async function callRingLlm(prompt: string, current: RingConfig, settings: LlmSettings, fetchImpl?: typeof fetch) {
  return validateRingLlmOutput(
    await requestStructured(ringSystemPrompt(current), prompt, RING_LLM_RESPONSE_JSON_SCHEMA, settings, fetchImpl),
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Budget + explanation                                                                         */
/* ------------------------------------------------------------------------------------------ */

const RING_PRICED_KEYS = ["metal", "setting", "stone", "shape", "carat", "band"] as const;
type RingPricedKey = (typeof RING_PRICED_KEYS)[number];

const RING_OPTIONS: { [K in RingPricedKey]: readonly RingConfig[K][] } = {
  metal: RING_METALS,
  setting: RING_SETTINGS,
  stone: RING_STONES,
  shape: STONE_SHAPES,
  carat: CARAT_WEIGHTS,
  band: BAND_PROFILES,
};

export function enforceRingBudget(current: RingConfig, patch: RingConfigPatch, budget: number | null) {
  return searchBudget<RingConfig, RingPricedKey>(
    applyRingPatch(current, patch),
    RING_OPTIONS,
    RING_PRICED_KEYS,
    (c) => calculateRingPrice(c).total,
    budget,
    Object.keys(patch),
  );
}

function ringLabels(lang: Lang) {
  const dict = rt(lang);
  const keyLabel = (key: string) => {
    const label =
      key === "ringSize"
        ? dict.ring.sections.ringSize
        : key === "stone"
          ? dict.ring.sections.centerStone
          : ((dict.ring.sections as Record<string, string>)[key] ?? key);
    return lang === "en" ? label.toLowerCase() : label;
  };
  const valueLabel = (key: string, value: string) => {
    if (key === "engraving") return `“${value}”`;
    if (key === "ringSize") return lang === "ar" ? `مقاس ${value}` : `US ${value}`;
    const table = (dict.ring.options as Record<string, Record<string, string>>)[key];
    return table?.[value] ?? value;
  };
  return { keyLabel, valueLabel };
}

export async function configureRing(request: RingConfigureRequest, deps: ConfigureDeps = {}): Promise<RingConfigureResponse> {
  const current = request.currentConfig;
  const rules = parseRingPrompt(request.prompt);
  const settings = deps.llm === undefined ? llmSettingsFromEnv() : deps.llm;

  let requested = rules.patch;
  let budget = rules.budget;
  let source: RingConfigureResponse["source"] = "rules";
  if (settings) {
    try {
      const llm = await callRingLlm(request.prompt, current, settings, deps.fetchImpl);
      requested = llm.patch;
      budget = rules.budget ?? llm.budget;
      source = "llm";
    } catch {
      // Fall back to the deterministic parser.
    }
  }
  const { lang: _ignored, ...withoutLang } = requested;
  requested = withoutLang;

  const enforced = enforceRingBudget(current, requested, budget);
  const { keyLabel, valueLabel } = ringLabels(rules.lang);
  const explanation = explainChanges({
    lang: rules.lang,
    keys: RING_KEYS,
    requested,
    adjustedKeys: enforced.adjustedKeys,
    final: enforced.config,
    total: enforced.total,
    budget,
    matchedBudget: enforced.matchedBudget,
    keyLabel,
    valueLabel,
    hint:
      rules.lang === "ar"
        ? "لم أجد خيارات محددة في طلبك. جرّب مثلاً: «خاتم ذهب أبيض مع ياقوت بيضاوي 1.5 قيراط بحد أقصى 12000 دولار»."
        : "I couldn't find specific options in that request. Try e.g. “1.5 ct oval sapphire halo in white gold under $12,000”.",
  });

  return {
    patch: diffConfigs<RingConfig, RingConfigPatch>(current, enforced.config),
    explanation,
    matchedBudget: enforced.matchedBudget,
    total: enforced.total,
    budget,
    lang: rules.lang,
    source,
  };
}
