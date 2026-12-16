// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/configure/route";
import { configure } from "@/lib/ai/configure";
import { validateLlmOutput, llmSettingsFromEnv } from "@/lib/ai/llm";
import { DEFAULT_WATCH_CONFIG, WatchConfigPatchSchema, applyPatch, calculatePrice } from "@/lib/config-schema";

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/configure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("LLM_BASE_URL", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/configure: request validation", () => {
  it("rejects malformed JSON", async () => {
    const res = await post("{not json");
    expect(res.status).toBe(400);
  });

  it.each([
    [{}],
    [{ prompt: "", currentConfig: DEFAULT_WATCH_CONFIG }],
    [{ prompt: "hi" }],
    [{ prompt: "hi", currentConfig: { ...DEFAULT_WATCH_CONFIG, dialColor: "purple" } }],
    [{ prompt: "hi", currentConfig: DEFAULT_WATCH_CONFIG, extra: true }],
    [{ prompt: "x".repeat(501), currentConfig: DEFAULT_WATCH_CONFIG }],
  ])("rejects invalid body %#", async (body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBeTruthy();
  });

  it("rejects oversized bodies", async () => {
    const res = await post({ prompt: "a", currentConfig: DEFAULT_WATCH_CONFIG, pad: "x".repeat(9000) });
    expect(res.status).toBe(413);
  });
});

describe("POST /api/configure: offline parser", () => {
  it("returns a schema-valid patch that respects the English budget", async () => {
    const res = await post({
      prompt: "18k rose gold case with emerald dial and black alligator strap under $6,500",
      currentConfig: DEFAULT_WATCH_CONFIG,
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(WatchConfigPatchSchema.safeParse(json.patch).success).toBe(true);
    expect(json.patch).toMatchObject({ caseMaterial: "18k-rose-gold", dialColor: "emerald-green", bezelStyle: "smooth-polished" });
    expect(json.matchedBudget).toBe(true);
    expect(json.source).toBe("rules");
    const total = calculatePrice(applyPatch(DEFAULT_WATCH_CONFIG, json.patch)).total;
    expect(total).toBe(json.total);
    expect(total).toBeLessThanOrEqual(6500);
    expect(json.explanation).toMatch(/within your \$6,500 budget/);
  });

  it("answers Arabic prompts in Arabic and enforces the budget", async () => {
    const res = await post({ prompt: "خلي الساعة ذهب وردي ومينا أخضر وبحد أقصى 6500 دولار", currentConfig: DEFAULT_WATCH_CONFIG });
    const json = await res.json();
    expect(json.lang).toBe("ar");
    expect(json.patch.caseMaterial).toBe("18k-rose-gold");
    expect(json.patch.dialColor).toBe("emerald-green");
    expect(json.matchedBudget).toBe(true);
    expect(json.total).toBeLessThanOrEqual(6500);
    expect(json.explanation).toMatch(/[؀-ۿ]/);
  });

  it("flags an unreachable budget instead of silently violating it", async () => {
    const res = await post({ prompt: "platinum case under $3,000", currentConfig: DEFAULT_WATCH_CONFIG });
    const json = await res.json();
    expect(json.matchedBudget).toBe(false);
    expect(json.patch.caseMaterial).toBe("platinum");
    expect(json.explanation).toMatch(/above your \$3,000 budget/);
  });

  it("never changes the UI language", async () => {
    const res = await post({ prompt: "مينا أبيض", currentConfig: DEFAULT_WATCH_CONFIG });
    const json = await res.json();
    expect(json.patch).toEqual({ dialColor: "arctic-white" });
  });
});

describe("LLM path", () => {
  const settings = { baseUrl: "http://llm.test/v1", model: "test", timeoutMs: 1000 };
  const reply = (content: unknown) =>
    vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { status: 200 }));

  it("reads OpenAI or Ollama settings from env", () => {
    expect(llmSettingsFromEnv({})).toBeNull();
    expect(llmSettingsFromEnv({ OPENAI_API_KEY: "sk-x" })).toMatchObject({ baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" });
    expect(llmSettingsFromEnv({ LLM_BASE_URL: "http://localhost:11434/v1/" })).toMatchObject({ baseUrl: "http://localhost:11434/v1", apiKey: undefined });
  });

  it("validates model output strictly", () => {
    expect(validateLlmOutput({ caseMaterial: "platinum", dialColor: null, budgetUsd: 9000 })).toEqual({ patch: { caseMaterial: "platinum" }, budget: 9000 });
    expect(() => validateLlmOutput({ caseMaterial: "unobtainium" })).toThrow();
    expect(() => validateLlmOutput({ engraving: "<img onerror=x>" })).toThrow();
  });

  it("uses a valid LLM patch but still enforces the budget server-side", async () => {
    const fetchImpl = reply({
      caseMaterial: "18k-rose-gold",
      bezelStyle: null,
      dialColor: "emerald-green",
      strapMaterial: "alligator-black",
      handFinish: null,
      engraving: null,
      cameraPreset: null,
      budgetUsd: null,
    });
    const result = await configure(
      { prompt: "18k rose gold case with emerald dial and black alligator strap under $6,500", currentConfig: { ...DEFAULT_WATCH_CONFIG } },
      { llm: settings, fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(result.source).toBe("llm");
    expect(result.budget).toBe(6500);
    expect(result.total).toBeLessThanOrEqual(6500);
    expect(result.patch.bezelStyle).toBe("smooth-polished");
  });

  it("falls back to the rule parser when the LLM returns invalid values", async () => {
    const fetchImpl = reply({ caseMaterial: "unobtainium", dialColor: "purple" });
    const result = await configure(
      { prompt: "platinum case with blue dial", currentConfig: { ...DEFAULT_WATCH_CONFIG } },
      { llm: settings, fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect(result.source).toBe("rules");
    expect(result.patch).toEqual({ caseMaterial: "platinum", dialColor: "midnight-blue" });
  });

  it("falls back on network errors and HTTP failures", async () => {
    for (const fetchImpl of [
      vi.fn(async () => {
        throw new Error("ECONNREFUSED");
      }),
      vi.fn(async () => new Response("nope", { status: 500 })),
    ]) {
      const result = await configure(
        { prompt: "emerald dial", currentConfig: { ...DEFAULT_WATCH_CONFIG } },
        { llm: settings, fetchImpl: fetchImpl as unknown as typeof fetch },
      );
      expect(result.source).toBe("rules");
      expect(result.patch).toEqual({ dialColor: "emerald-green" });
    }
  });
});
