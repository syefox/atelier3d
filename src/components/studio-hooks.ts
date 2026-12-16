"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import type { Lang } from "@/lib/config-schema";
import { DIRECTION } from "@/lib/i18n";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import type { SceneInsets } from "./canvas/StudioStage";
import type { ToastMessage } from "./ui/Toast";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Measures how much of the canvas the studio panel covers so the scene can re-center. */
export function usePanelInsets(panelRef: React.RefObject<HTMLElement | null>, tier: ViewportTier, drawerOpen: boolean): SceneInsets {
  const [insets, setInsets] = useState<SceneInsets>({ right: 0, bottom: 0 });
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
  }, [tier, drawerOpen, panelRef]);
  return insets;
}

/** Mirrors the configuration into the URL with replaceState (no history spam). */
export function useUrlSync(query: string): void {
  useEffect(() => {
    const url = `${window.location.pathname}?${query}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
  }, [query]);
}

export function useDocumentLang(lang: Lang): void {
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = DIRECTION[lang];
  }, [lang]);
}

export function useToast(): [ToastMessage | null, (text: string, tone: ToastMessage["tone"]) => void] {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);
  return [toast, (text, tone) => setToast({ id: Date.now(), text, tone })];
}

export async function copyShareLink(path: string, query: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${path}?${query}`);
    return true;
  } catch {
    return false;
  }
}
