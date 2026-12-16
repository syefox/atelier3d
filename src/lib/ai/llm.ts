import {
  BEZEL_STYLES,
  CAMERA_PRESETS,
  CASE_MATERIALS,
  CASE_SIZES,
  DIAL_COLORS,
  DIAL_FINISHES,
  ENGRAVING_MAX_LENGTH,
  HAND_FINISHES,
  PRICE_TABLE,
  BASE_PRICE_USD,
  ENGRAVING_PRICE_USD,
  STRAP_MATERIALS,
  WatchConfigPatchSchema,
  type WatchConfig,
  type WatchConfigPatch,
} from "../config-schema";
import { z } from "zod";

export interface LlmSettings {
  baseUrl: string;
  apiKey?: string;
  model: string;
  timeoutMs: number;
}

/** Reads OpenAI / OpenAI-compatible (Ollama) settings. Returns null when no LLM is configured. */
export function llmSettingsFromEnv(env: Record<string, string | undefined> = process.env): LlmSettings | null {
  const apiKey = env.OPENAI_API_KEY?.trim() || undefined;
  const baseUrl = env.LLM_BASE_URL?.trim() || (apiKey ? "https://api.openai.com/v1" : "");
  if (!baseUrl) return null;
  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey,
    model: env.LLM_MODEL?.trim() || (apiKey ? "gpt-4o-mini" : "llama3.1"),
    timeoutMs: Number(env.LLM_TIMEOUT_MS) > 0 ? Number(env.LLM_TIMEOUT_MS) : 12_000,
  };
}

export const nullableEnum = (values: readonly string[]) => ({ type: ["string", "null"], enum: [...values, null] });

/** Strict JSON schema for OpenAI structured outputs: every key required, null = "unchanged". */
export const LLM_RESPONSE_JSON_SCHEMA = {
  name: "watch_config_patch",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["caseMaterial", "caseSize", "bezelStyle", "dialColor", "dialFinish", "strapMaterial", "handFinish", "engraving", "cameraPreset", "budgetUsd"],
    properties: {
      caseMaterial: nullableEnum(CASE_MATERIALS),
      caseSize: nullableEnum(CASE_SIZES),
      bezelStyle: nullableEnum(BEZEL_STYLES),
      dialColor: nullableEnum(DIAL_COLORS),
      dialFinish: nullableEnum(DIAL_FINISHES),
      strapMaterial: nullableEnum(STRAP_MATERIALS),
      handFinish: nullableEnum(HAND_FINISHES),
      engraving: { type: ["string", "null"], description: `Max ${ENGRAVING_MAX_LENGTH} chars, A-Z a-z 0-9 and spaces only` },
      cameraPreset: nullableEnum(CAMERA_PRESETS),
      budgetUsd: { type: ["number", "null"], description: "Maximum total price in USD if the user stated one" },
    },
  },
} as const;

const LlmRawSchema = z.object({
  caseMaterial: z.string().nullable().optional(),
  caseSize: z.string().nullable().optional(),
  dialFinish: z.string().nullable().optional(),
  bezelStyle: z.string().nullable().optional(),
  dialColor: z.string().nullable().optional(),
  strapMaterial: z.string().nullable().optional(),
  handFinish: z.string().nullable().optional(),
  engraving: z.string().nullable().optional(),
  cameraPreset: z.string().nullable().optional(),
  budgetUsd: z.number().nullable().optional(),
});

export interface LlmResult {
  patch: WatchConfigPatch;
  budget: number | null;
}

/** Validates raw model JSON: drops nulls, then requires a strict WatchConfigPatch. Throws on violation. */
export function validateLlmOutput(raw: unknown): LlmResult {
  const parsed = LlmRawSchema.parse(raw);
  const { budgetUsd, ...rest } = parsed;
  const candidate = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null && v !== undefined && v !== ""));
  const patch = WatchConfigPatchSchema.parse(candidate);
  return { patch, budget: typeof budgetUsd === "number" && budgetUsd > 0 ? Math.round(budgetUsd) : null };
}

function systemPrompt(current: WatchConfig): string {
  return [
    "You configure a luxury mechanical chronograph. Convert the user's request (English or Arabic) into a JSON patch.",
    "Only set a field if the user asked for it; otherwise null. Never invent values outside the enums.",
    "Arabic hints: ذهب وردي=18k-rose-gold, ذهب/ذهب أصفر=18k-yellow-gold, بلاتين=platinum, تيتانيوم=matte-titanium, فولاذ/ستيل=brushed-steel,",
    "مينا=dial, أخضر=emerald-green, أزرق=midnight-blue, أسود=obsidian-black, أبيض=arctic-white, فضي/شمبانيا=champagne-silver,",
    "سوار/حزام=strap, جلد تمساح=alligator, بني=alligator-espresso, مطاط=fluoro-rubber, معدني=oyster-metal, عقارب=hands, إطار=bezel.",
    "سيراميك أسود=black-ceramic, مرصع بالماس=gem-set, سلموني=salmon-pink, رمادي=slate-grey, شامواه=suede-taupe,",
    "صغير=38mm, كبير=44mm, كلو دو باري=clous-de-paris, مطلي بالمينا/ناري=grand-feu-enamel, شمسي=sunburst.",
    `Base price USD ${BASE_PRICE_USD}; option deltas: ${JSON.stringify(PRICE_TABLE)}; engraving +${ENGRAVING_PRICE_USD}.`,
    "If the user states a maximum price, put it in budgetUsd (the server enforces it).",
    `Current configuration: ${JSON.stringify(current)}.`,
  ].join("\n");
}

/** Calls an OpenAI-compatible Chat Completions endpoint for the watch. */
export async function callLlm(
  prompt: string,
  current: WatchConfig,
  settings: LlmSettings,
  fetchImpl: typeof fetch = fetch,
): Promise<LlmResult> {
  return validateLlmOutput(await requestStructured(systemPrompt(current), prompt, LLM_RESPONSE_JSON_SCHEMA, settings, fetchImpl));
}

/** Product-agnostic strict structured-output request. Returns the parsed (unvalidated) JSON. */
export async function requestStructured(
  system: string,
  prompt: string,
  jsonSchema: unknown,
  settings: LlmSettings,
  fetchImpl: typeof fetch = fetch,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), settings.timeoutMs);
  try {
    const res = await fetchImpl(`${settings.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: settings.model,
        temperature: 0,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_schema", json_schema: jsonSchema },
      }),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const body = (await res.json()) as { choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }> };
    const message = body.choices?.[0]?.message;
    if (!message?.content) throw new Error(message?.refusal ? "LLM refused" : "LLM returned no content");
    return JSON.parse(message.content) as unknown;
  } finally {
    clearTimeout(timer);
  }
}
