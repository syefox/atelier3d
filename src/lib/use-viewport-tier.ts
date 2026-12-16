"use client";

import { useSyncExternalStore } from "react";

export type ViewportTier = "mobile" | "desktop";

const QUERY = "(max-width: 767px), (pointer: coarse) and (max-width: 1024px)";

function subscribe(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

export function getViewportTier(): ViewportTier {
  if (typeof window === "undefined") return "desktop";
  return window.matchMedia(QUERY).matches ? "mobile" : "desktop";
}

export function useViewportTier(): ViewportTier {
  return useSyncExternalStore(subscribe, getViewportTier, () => "desktop");
}
