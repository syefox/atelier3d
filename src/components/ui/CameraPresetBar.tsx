"use client";

import { Camera } from "lucide-react";

export function CameraPresetBar<P extends string>({
  value,
  presets,
  labels,
  label,
  onSelect,
}: {
  value: P;
  presets: readonly P[];
  labels: Record<P, string>;
  label: string;
  onSelect: (preset: P) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1">
      <Camera className="mx-2 hidden h-3.5 w-3.5 text-champagne-200/60 sm:block" aria-hidden />
      {presets.map((preset) => {
        const active = preset === value;
        return (
          <button
            key={preset}
            type="button"
            role="radio"
            aria-checked={active}
            data-testid={`camera-${preset}`}
            onClick={() => onSelect(preset)}
            className={`rounded-full px-3 py-1.5 text-xs whitespace-nowrap transition ${
              active ? "bg-champagne-300 text-ink-950" : "text-champagne-100/70 hover:text-champagne-50"
            }`}
          >
            {labels[preset]}
          </button>
        );
      })}
    </div>
  );
}
