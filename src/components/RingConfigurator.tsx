"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  RING_CAMERA_PRESETS,
  RingConfigPatchSchema,
  applyRingPatch,
  calculateRingPrice,
  encodeRingConfig,
  type RingCameraPreset,
  type RingConfig,
  type RingConfigPatch,
} from "@/lib/ring-schema";
import { DIRECTION } from "@/lib/i18n";
import { rt } from "@/lib/ring-i18n";
import { useViewportTier } from "@/lib/use-viewport-tier";
import { TelemetryBadge } from "./TelemetryBadge";
import { AiCommandBar } from "./ui/AiCommandBar";
import { CameraPresetBar } from "./ui/CameraPresetBar";
import { LanguageToggle } from "./ui/LanguageToggle";
import { ProductSwitcher } from "./ui/ProductSwitcher";
import { RingStudioPanel } from "./ui/RingStudioPanel";
import { Toast } from "./ui/Toast";
import { copyShareLink, useDocumentLang, usePanelInsets, useToast, useUrlSync } from "./studio-hooks";

const RingScene = dynamic(() => import("./canvas/ring/RingScene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center" aria-hidden>
      <div className="h-20 w-20 animate-pulse rounded-full border border-champagne-300/20 bg-champagne-300/5" />
    </div>
  ),
});

export const RING_EXAMPLE_PROMPTS = [
  { text: "1.5 ct oval sapphire with a diamond halo in white gold under $12,000", lang: "en" },
  { text: "Platinum three-stone ring, 2 carat emerald cut diamond, knife edge band", lang: "en" },
  { text: "خاتم ذهب وردي مع ألماس دائري قيراط واحد وحلقة مرصعة بحد أقصى 10000 دولار", lang: "ar" },
  { text: "خاتم زمرد قطع أميرة بإطار مغلق ذهب أصفر", lang: "ar" },
] as const;

export function RingConfigurator({ initialConfig }: { initialConfig: RingConfig }) {
  const [config, setConfig] = useState<RingConfig>(initialConfig);
  const [presetNonce, setPresetNonce] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [toast, showToast] = useToast();
  const panelRef = useRef<HTMLElement>(null);
  const tier = useViewportTier();
  const dict = rt(config.lang);
  const dir = DIRECTION[config.lang];
  const price = useMemo(() => calculateRingPrice(config), [config]);
  const query = useMemo(() => encodeRingConfig(config), [config]);
  const insets = usePanelInsets(panelRef, tier, drawerOpen);
  useUrlSync(query);
  useDocumentLang(config.lang);

  const apply = useCallback((patch: RingConfigPatch) => setConfig((prev) => applyRingPatch(prev, patch)), []);
  const selectPreset = useCallback(
    (preset: RingCameraPreset) => {
      if (preset === config.cameraPreset) setPresetNonce((n) => n + 1);
      else apply({ cameraPreset: preset });
    },
    [apply, config.cameraPreset],
  );
  const share = useCallback(async () => {
    const ok = await copyShareLink(window.location.pathname, query);
    showToast(ok ? dict.copied : dict.copyFailed, ok ? "success" : "error");
  }, [query, dict, showToast]);

  return (
    <main dir={dir} lang={config.lang} className="fixed inset-0 overflow-hidden bg-ink-950 text-champagne-50">
      <div className="absolute inset-0">
        <RingScene config={config} tier={tier} insets={insets} presetNonce={presetNonce} />
      </div>

      <div
        className="pointer-events-none absolute inset-0 z-20 flex flex-col"
        style={tier === "mobile" ? { paddingBottom: insets.bottom } : { paddingInlineEnd: insets.right }}
      >
        <header className="flex items-start justify-between gap-3 p-4 md:p-6">
          <div className="pointer-events-auto">
            <h1 className="font-display text-2xl tracking-[0.3em] text-champagne-50 md:text-3xl" dir="ltr">
              ATELIER<span className="text-champagne-300">3D</span>
            </h1>
            <p className="mt-1 text-[11px] tracking-[0.2em] text-champagne-200/60 uppercase">{dict.brandTagline}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ProductSwitcher current="ring" lang={config.lang} labels={dict.products} />
            <LanguageToggle lang={config.lang} onToggle={() => apply({ lang: config.lang === "en" ? "ar" : "en" })} dict={dict} />
          </div>
        </header>

        <div className="flex justify-center px-4">
          <CameraPresetBar
            value={config.cameraPreset}
            presets={RING_CAMERA_PRESETS}
            labels={dict.ring.options.cameraPreset}
            label={dict.camera}
            onSelect={selectPreset}
          />
        </div>

        <div className="flex-1" />

        <div className="flex flex-col items-center gap-3 px-4 pb-4 md:pb-6">
          <AiCommandBar<RingConfig, RingConfigPatch>
            config={config}
            onApply={apply}
            dict={dict}
            product="ring"
            examples={RING_EXAMPLE_PROMPTS}
            patchSchema={RingConfigPatchSchema}
          />
        </div>

        <div className="absolute start-4 top-36 md:start-6 md:top-28">
          <TelemetryBadge open={telemetryOpen} onToggle={() => setTelemetryOpen((v) => !v)} dict={dict} />
        </div>
      </div>

      <RingStudioPanel
        ref={panelRef}
        config={config}
        price={price}
        dict={dict}
        tier={tier}
        expanded={drawerOpen}
        onToggleExpanded={() => setDrawerOpen((v) => !v)}
        onChange={apply}
        onShare={share}
        onViewInside={() => selectPreset("profile")}
      />

      <Toast toast={toast} />
    </main>
  );
}
