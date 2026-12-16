"use client";

import { useRef, useSyncExternalStore } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Activity, X } from "lucide-react";
import { RollingAverage, telemetryStore } from "@/lib/telemetry-store";
import type { Dictionary } from "@/lib/i18n";
import type { ViewportTier } from "@/lib/use-viewport-tier";

const PUBLISH_INTERVAL_S = 0.25;

/**
 * Lives inside <Canvas>. Runs at negative priority, i.e. before every other frame callback
 * and before the render. It reads gl.info accumulated over the *previous* frame (all passes,
 * including transmission and post-processing), then resets the counters manually.
 */
export function TelemetryProbe({ tier }: { tier: ViewportTier }) {
  const gl = useThree((s) => s.gl);
  const avg = useRef(new RollingAverage(60));
  const sinceLastPublish = useRef(0);
  const first = useRef(true);

  useFrame((_, dt) => {
    if (gl.info.autoReset) gl.info.autoReset = false;
    const calls = gl.info.render.calls;
    const triangles = gl.info.render.triangles;
    gl.info.reset();

    if (first.current) {
      first.current = false;
      telemetryStore.set({ readyMs: Math.round(performance.now()), dpr: gl.getPixelRatio(), tier });
      return;
    }
    const mean = avg.current.push(dt);
    sinceLastPublish.current += dt;
    if (sinceLastPublish.current >= PUBLISH_INTERVAL_S) {
      sinceLastPublish.current = 0;
      telemetryStore.set({
        fps: mean > 0 ? 1 / mean : 0,
        frameMs: mean * 1000,
        calls,
        triangles,
        dpr: gl.getPixelRatio(),
        tier,
      });
    }
  }, -100);

  return null;
}

function formatInt(n: number) {
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

/** DOM overlay. Subscribes to the telemetry store (≈4 updates/s), never to the render loop. */
export function TelemetryBadge({
  open,
  onToggle,
  dict,
}: {
  open: boolean;
  onToggle: () => void;
  dict: Dictionary;
}) {
  const snap = useSyncExternalStore(telemetryStore.subscribe, telemetryStore.get, telemetryStore.get);
  const labels = dict.telemetryLabels;
  const fpsTone = snap.fps >= 55 ? "text-emerald-300" : snap.fps >= 30 ? "text-amber-300" : "text-rose-300";

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={dict.telemetry}
        className="glass pointer-events-auto flex h-9 items-center gap-2 rounded-full px-3 text-xs text-champagne-100/80 transition hover:text-champagne-50"
      >
        <Activity className="h-3.5 w-3.5" aria-hidden />
        <span className={`font-mono tabular-nums ${fpsTone}`}>{snap.fps ? Math.round(snap.fps) : "--"}</span>
        <span className="hidden sm:inline">{labels.fps}</span>
      </button>
    );
  }

  const rows: Array<[string, string, string?]> = [
    [labels.fps, snap.fps ? `${snap.fps.toFixed(0)} (${snap.frameMs.toFixed(1)} ms)` : "--", fpsTone],
    [labels.calls, formatInt(snap.calls)],
    [labels.triangles, formatInt(snap.triangles)],
    [labels.ready, snap.readyMs === null ? "--" : `${formatInt(snap.readyMs)} ms`],
    [labels.dpr, snap.dpr.toFixed(2)],
    [labels.tier, snap.tier === "mobile" ? labels.mobile : labels.desktop],
  ];

  return (
    <div
      role="status"
      aria-live="off"
      data-testid="telemetry-badge"
      className="glass pointer-events-auto w-56 rounded-2xl p-3 text-xs text-champagne-100/90"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-medium tracking-wide uppercase text-champagne-200/80">
          <Activity className="h-3.5 w-3.5" aria-hidden />
          {dict.telemetry}
        </span>
        <button type="button" onClick={onToggle} aria-label={dict.collapse} className="rounded p-0.5 hover:bg-white/10">
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
        {rows.map(([k, v, tone]) => (
          <div key={k} className="contents">
            <dt className="text-champagne-100/60">{k}</dt>
            <dd className={`text-end font-mono tabular-nums ${tone ?? ""}`} dir="ltr">
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
