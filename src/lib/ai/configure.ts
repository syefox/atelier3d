import { z } from "zod";
import { WatchConfigSchema, type Lang, type WatchConfig, type WatchConfigPatch } from "../config-schema";
import { diffConfigs, enforceBudget } from "./budget";
import { explain } from "./explain";
import { callLlm, llmSettingsFromEnv, type LlmSettings } from "./llm";
import { parsePrompt } from "./rule-parser";

export const ConfigureRequestSchema = z
  .object({
    product: z.literal("watch").optional(),
    prompt: z.string().trim().min(1, "prompt is required").max(500, "prompt is limited to 500 characters"),
    currentConfig: WatchConfigSchema,
  })
  .strict();

export type ConfigureRequest = z.infer<typeof ConfigureRequestSchema>;

export interface ConfigureResponse {
  patch: WatchConfigPatch;
  explanation: string;
  matchedBudget: boolean;
  /** Additive metadata for the UI. */
  total: number;
  budget: number | null;
  lang: Lang;
  source: "llm" | "rules";
}

export interface ConfigureDeps {
  llm?: LlmSettings | null;
  fetchImpl?: typeof fetch;
}

/**
 * Core of POST /api/configure, framework-free for testing:
 * prompt → (LLM | rules) → strict patch → budget enforcement → diff + explanation.
 */
export async function configure(request: ConfigureRequest, deps: ConfigureDeps = {}): Promise<ConfigureResponse> {
  const current: WatchConfig = request.currentConfig;
  const rules = parsePrompt(request.prompt);
  const settings = deps.llm === undefined ? llmSettingsFromEnv() : deps.llm;

  let requested = rules.patch;
  let budget = rules.budget;
  let source: ConfigureResponse["source"] = "rules";

  if (settings) {
    try {
      const llm = await callLlm(request.prompt, current, settings, deps.fetchImpl);
      requested = llm.patch;
      // The deterministic extractor wins when it found a budget; the LLM fills gaps.
      budget = rules.budget ?? llm.budget;
      source = "llm";
    } catch {
      // Invalid output, timeout or network error: the offline parser keeps the demo working.
    }
  }

  // The UI language is the user's choice; the copilot never flips it.
  const { lang: _ignored, ...withoutLang } = requested;
  requested = withoutLang;

  const enforced = enforceBudget(current, requested, budget, Object.keys(requested) as Array<keyof WatchConfig>);
  const patch = diffConfigs(current, enforced.config);
  return {
    patch,
    explanation: explain({
      lang: rules.lang,
      requested,
      adjustedKeys: enforced.adjustedKeys,
      final: enforced.config,
      total: enforced.total,
      budget,
      matchedBudget: enforced.matchedBudget,
    }),
    matchedBudget: enforced.matchedBudget,
    total: enforced.total,
    budget,
    lang: rules.lang,
    source,
  };
}
