"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  CAMERA_PRESETS,
  applyPatch,
  calculatePrice,
  encodeConfigToSearchParams,
  type CameraPreset,
  type WatchConfig,
  type WatchConfigPatch,
} from "@/lib/config-schema";
import { DIRECTION, t } from "@/lib/i18n";
import { useViewportTier } from "@/lib/use-viewport-tier";
import type { SceneInsets } from "./canvas/WatchScene";
import { TelemetryBadge } from "./TelemetryBadge";
import { AiCommandBar } from "./ui/AiCommandBar";
import { CameraPresetBar } from "./ui/CameraPresetBar";
import { LanguageToggle } from "./ui/LanguageToggle";
import { ProductSwitcher } from "./ui/ProductSwitcher";
import { rt } from "@/lib/ring-i18n";
import { StudioPanel } from "./ui/StudioPanel";
import { Toast, type ToastMessage } from "./ui/Toast";

const WatchScene = dynamic(() => import("./canvas/WatchScene"), {
  ssr: false,
  loading: () => <SceneLoader />,
});

function SceneLoader() {
  return (
    <div className="absolute inset-0 grid place-items-center" aria-hidden>
      <div className="h-24 w-24 animate-pulse rounded-full border border-champagne-300/20 bg-champagne-300/5" />
    </div>
  );
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface ConfiguratorProps {
  initialConfig: WatchConfig;
}

export function Configurator({ initialConfig }: ConfiguratorProps) {
  const [config, setConfig] = useState<WatchConfig>(initialConfig);
  const [presetNonce, setPresetNonce] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [insets, setInsets] = useState<SceneInsets>({ right: 0, bottom: 0 });
  const panelRef = useRef<HTMLElement>(null);
  const tier = useViewportTier();
  const dict = t(config.lang);
  const dir = DIRECTION[config.lang];
  const price = useMemo(() => calculatePrice(config), [config]);

  const apply = useCallback((patch: WatchConfigPatch) => {
    setConfig((prev) => applyPatch(prev, patch));
  }, []);

  // URL is the persistence layer: every change is reflected with replaceState (no history spam).
  useEffect(() => {
    const query = encodeConfigToSearchParams(config);
    const url = `${window.location.pathname}?${query}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
  }, [config]);

  useEffect(() => {
    document.documentElement.lang = config.lang;
    document.documentElement.dir = dir;
  }, [config.lang, dir]);

  // Measure how much of the canvas the panel covers so the scene can re-center the watch.
  useIsoLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (tier === "mobile") setInsets({ right: 0, bottom: Math.round(rect.height) });
      else setInsets({ right: Math.round(rect.width + 16), bottom: 0 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tier, drawerOpen]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  const share = useCallback(async () => {
    const url = `${window.location.origin}${window.location.pathname}?${encodeConfigToSearchParams(config)}`;
    try {
      await navigator.clipboard.writeText(url);
      setToast({ id: Date.now(), text: dict.copied, tone: "success" });
    } catch {
      setToast({ id: Date.now(), text: dict.copyFailed, tone: "error" });
    }
  }, [config, dict]);

  const selectPreset = useCallback(
    (preset: CameraPreset) => {
      if (preset === config.cameraPreset) setPresetNonce((n) => n + 1);
      else apply({ cameraPreset: preset });
    },
    [apply, config.cameraPreset],
  );

  return (
    <main dir={dir} lang={config.lang} className="fixed inset-0 overflow-hidden bg-ink-950 text-champagne-50">
      <div className="absolute inset-0">
        <WatchScene config={config} tier={tier} insets={insets} presetNonce={presetNonce} />
      </div>

      {/* Overlay area = the part of the screen not covered by the panel */}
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
            <ProductSwitcher current="watch" lang={config.lang} labels={rt(config.lang).products} />
            <LanguageToggle lang={config.lang} onToggle={() => apply({ lang: config.lang === "en" ? "ar" : "en" })} dict={dict} />
          </div>
        </header>

        <div className="flex justify-center px-4">
          <CameraPresetBar
            value={config.cameraPreset}
            presets={CAMERA_PRESETS}
            labels={dict.options.cameraPreset}
            label={dict.camera}
            onSelect={selectPreset}
          />
        </div>

        <div className="flex-1" />

        <div className="flex flex-col items-center gap-3 px-4 pb-4 md:pb-6">
          <AiCommandBar config={config} onApply={apply} dict={dict} />
        </div>

        <div className="absolute start-4 top-36 md:start-6 md:top-28">
          <TelemetryBadge open={telemetryOpen} onToggle={() => setTelemetryOpen((v) => !v)} dict={dict} />
        </div>
      </div>

      <StudioPanel
        ref={panelRef}
        config={config}
        price={price}
        dict={dict}
        tier={tier}
        expanded={drawerOpen}
        onToggleExpanded={() => setDrawerOpen((v) => !v)}
        onChange={apply}
        onShare={share}
        onViewClasp={() => selectPreset("clasp")}
      />

      <Toast toast={toast} />
    </main>
  );
}
