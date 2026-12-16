"use client";

import { useCallback, useRef, useState } from "react";
import { ArrowUp, CircleAlert, CircleCheck, LoaderCircle, Sparkles, X } from "lucide-react";
import type { z } from "zod";
import { WatchConfigPatchSchema, type Lang } from "@/lib/config-schema";
import type { Dictionary } from "@/lib/i18n";

export const EXAMPLE_PROMPTS: ReadonlyArray<{ text: string; lang: Lang }> = [
  { text: "18k rose gold case with emerald dial and black alligator strap under $6,500", lang: "en" },
  { text: "Platinum, midnight blue dial, blued steel hands on a bracelet", lang: "en" },
  { text: "خلي الساعة ذهب وردي ومينا أخضر وبحد أقصى 6500 دولار", lang: "ar" },
  { text: "علبة تيتانيوم ومينا أبيض وسوار مطاط أسود", lang: "ar" },
];

interface CopilotReply {
  explanation: string;
  matchedBudget: boolean;
  budget: number | null;
  lang: Lang;
  source: "llm" | "rules";
}

export interface AiCommandBarProps<C, P> {
  config: C;
  onApply: (patch: P) => void;
  dict: Dictionary;
  /** Which configurator the request targets (sent as `product`). */
  product?: "watch" | "ring";
  examples?: ReadonlyArray<{ text: string; lang: Lang }>;
  /** Client-side re-validation schema for the returned patch. */
  patchSchema?: z.ZodType<P>;
  /** Injected for tests; defaults to window.fetch. */
  fetchImpl?: typeof fetch;
}

export function AiCommandBar<C, P = z.infer<typeof WatchConfigPatchSchema>>({
  config,
  onApply,
  dict,
  product = "watch",
  examples = EXAMPLE_PROMPTS,
  patchSchema,
  fetchImpl,
}: AiCommandBarProps<C, P>) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<CopilotReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);
      try {
        const res = await (fetchImpl ?? fetch)("/api/configure", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(product === "watch" ? { prompt: trimmed, currentConfig: config } : { product, prompt: trimmed, currentConfig: config }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as CopilotReply & { patch: unknown };
        // Defense in depth: the client re-validates before touching scene state.
        const patch = (patchSchema ?? (WatchConfigPatchSchema as unknown as z.ZodType<P>)).parse(json.patch);
        onApply(patch);
        setReply({
          explanation: json.explanation,
          matchedBudget: json.matchedBudget,
          budget: json.budget ?? null,
          lang: json.lang === "ar" ? "ar" : "en",
          source: json.source === "llm" ? "llm" : "rules",
        });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setReply(null);
        setError(dict.ai.error);
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
          abortRef.current = null;
        }
      }
    },
    [config, dict.ai.error, fetchImpl, onApply, patchSchema, product],
  );

  return (
    <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-2" data-testid="ai-command-bar">
      {(reply || error) && (
        <div
          role="status"
          aria-live="polite"
          dir={reply ? (reply.lang === "ar" ? "rtl" : "ltr") : undefined}
          lang={reply?.lang}
          data-testid="ai-reply"
          className="glass animate-toast-in flex items-start gap-2 rounded-2xl px-4 py-3 text-sm text-champagne-50"
        >
          {error ? (
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden />
          ) : reply && reply.budget !== null && !reply.matchedBudget ? (
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden />
          ) : (
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden />
          )}
          <div className="min-w-0 flex-1">
            <p>{error ?? reply?.explanation}</p>
            {reply && (
              <p className="mt-1 flex flex-wrap gap-2 text-[11px] text-champagne-200/60">
                {reply.budget !== null && (
                  <span className={reply.matchedBudget ? "text-emerald-300/80" : "text-amber-300/80"}>
                    {reply.matchedBudget ? dict.ai.budgetMet : dict.ai.budgetMissed}
                  </span>
                )}
                <span>· {dict.ai.source[reply.source]}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={dict.collapse}
            onClick={() => {
              setReply(null);
              setError(null);
            }}
            className="rounded p-0.5 text-champagne-200/60 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(prompt);
        }}
        className="glass flex items-center gap-2 rounded-full py-1.5 ps-4 pe-1.5"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-champagne-300" aria-hidden />
        <input
          ref={inputRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          dir="auto"
          maxLength={500}
          disabled={loading}
          aria-label={dict.ai.placeholder}
          placeholder={dict.ai.placeholder}
          data-testid="ai-input"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-champagne-50 placeholder:text-champagne-100/35 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || prompt.trim().length === 0}
          aria-label={loading ? dict.ai.thinking : dict.ai.submit}
          data-testid="ai-submit"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-champagne-300 text-ink-950 transition hover:bg-champagne-200 disabled:opacity-40"
        >
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <ArrowUp className="h-4 w-4" aria-hidden />}
        </button>
      </form>

      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin" aria-label={dict.ai.examples}>
        {examples.map((example) => (
          <button
            key={example.text}
            type="button"
            disabled={loading}
            dir={example.lang === "ar" ? "rtl" : "ltr"}
            lang={example.lang}
            onClick={() => {
              setPrompt(example.text);
              void submit(example.text);
            }}
            className="glass shrink-0 rounded-full px-3 py-1.5 text-xs whitespace-nowrap text-champagne-100/80 transition hover:text-champagne-50 disabled:opacity-50"
          >
            {example.text}
          </button>
        ))}
      </div>
    </div>
  );
}
