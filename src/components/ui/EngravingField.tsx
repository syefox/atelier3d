"use client";

import { useId, useState } from "react";
import { Eye } from "lucide-react";
import { ENGRAVING_MAX_LENGTH, ENGRAVING_PATTERN, EngravingSchema } from "@/lib/config-schema";
import type { Dictionary } from "@/lib/i18n";

export function EngravingField({
  value,
  onCommit,
  onViewClasp,
  dict,
}: {
  value: string;
  onCommit: (value: string) => void;
  onViewClasp: () => void;
  dict: Dictionary;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  // Sync external changes (URL, AI patch) into the draft without an effect.
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }

  const tooLong = draft.length > ENGRAVING_MAX_LENGTH;
  const badChars = !ENGRAVING_PATTERN.test(draft);
  const error = badChars ? dict.engravingErrorChars : tooLong ? dict.engravingErrorLength : null;

  return (
    <div className="space-y-3">
      <label htmlFor={id} className="block text-[11px] font-medium tracking-[0.18em] text-champagne-200/60 uppercase">
        {dict.engravingLabel}
      </label>
      <div className="relative">
        <input
          id={id}
          value={draft}
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          placeholder={dict.engravingPlaceholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          data-testid="engraving-input"
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            if (EngravingSchema.safeParse(next).success) onCommit(next);
          }}
          className={`w-full rounded-xl border bg-black/30 px-3 py-2.5 font-display text-lg tracking-[0.2em] text-champagne-50 uppercase placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:normal-case placeholder:text-champagne-100/30 focus:outline-none ${
            error ? "border-rose-400/60" : "border-white/10 focus:border-champagne-300/60"
          }`}
        />
        <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 font-mono text-xs text-champagne-200/50" dir="ltr">
          {draft.length}/{ENGRAVING_MAX_LENGTH}
        </span>
      </div>
      <p id={`${id}-hint`} className={`text-xs ${error ? "text-rose-300" : "text-champagne-100/50"}`} role={error ? "alert" : undefined}>
        {error ?? dict.engravingHint}
      </p>
      <button
        type="button"
        onClick={onViewClasp}
        className="inline-flex items-center gap-2 rounded-full border border-champagne-300/30 px-3 py-1.5 text-xs text-champagne-100 transition hover:bg-champagne-300/10"
      >
        <Eye className="h-3.5 w-3.5" aria-hidden />
        {dict.viewClasp}
      </button>
    </div>
  );
}
