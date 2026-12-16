"use client";

import { Camera } from "lucide-react";
import { CAMERA_PRESETS, type CameraPreset } from "@/lib/config-schema";
import type { Dictionary } from "@/lib/i18n";

export function CameraPresetBar({
  value,
  onSelect,
  dict,
}: {
  value: CameraPreset;
  onSelect: (preset: CameraPreset) => void;
  dict: Dictionary;
}) {
  return (
    <div role="radiogroup" aria-label={dict.camera} className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1">
      <Camera className="mx-2 hidden h-3.5 w-3.5 text-champagne-200/60 sm:block" aria-hidden />
      {CAMERA_PRESETS.map((preset) => {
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
            {dict.options.cameraPreset[preset]}
          </button>
        );
      })}
    </div>
  );
}
