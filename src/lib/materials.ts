import type { BezelStyle, CaseMaterial, DialColor, HandFinish, StrapMaterial } from "./config-schema";

/** Target PBR parameters the scene damps toward. Plain data so it is testable and serializable. */
export interface PbrTarget {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  /** Strength of the procedural normal map (brushing / grain). */
  normalScale: number;
}

export const CASE_PBR: Record<CaseMaterial, PbrTarget> = {
  "brushed-steel": { color: "#c9ccd1", metalness: 1, roughness: 0.32, clearcoat: 0, clearcoatRoughness: 0.2, normalScale: 0.35 },
  "18k-yellow-gold": { color: "#e8c372", metalness: 1, roughness: 0.16, clearcoat: 0.3, clearcoatRoughness: 0.1, normalScale: 0.12 },
  "18k-rose-gold": { color: "#e7a98f", metalness: 1, roughness: 0.17, clearcoat: 0.3, clearcoatRoughness: 0.1, normalScale: 0.12 },
  platinum: { color: "#dcdcdf", metalness: 1, roughness: 0.12, clearcoat: 0.4, clearcoatRoughness: 0.05, normalScale: 0.08 },
  "matte-titanium": { color: "#8f9296", metalness: 0.95, roughness: 0.52, clearcoat: 0, clearcoatRoughness: 0.4, normalScale: 0.5 },
};

export const FLUTED_GOLD_PBR: PbrTarget = {
  color: "#ecc777",
  metalness: 1,
  roughness: 0.12,
  clearcoat: 0.4,
  clearcoatRoughness: 0.05,
  normalScale: 0.05,
};

export const CERAMIC_INSERT_PBR: PbrTarget = {
  color: "#0a0b0d",
  metalness: 0,
  roughness: 0.18,
  clearcoat: 1,
  clearcoatRoughness: 0.04,
  normalScale: 0,
};

export interface DialTarget extends PbrTarget {
  /** Color of printed markings (minute track, text). */
  print: string;
  /** Subdial tone (slightly offset from the main dial). */
  subdial: string;
}

export const DIAL_PBR: Record<DialColor, DialTarget> = {
  "obsidian-black": { color: "#111216", print: "#e9e6df", subdial: "#1c1d22", metalness: 0.45, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.12, normalScale: 0.45 },
  "midnight-blue": { color: "#13255a", print: "#eef0f5", subdial: "#0c1838", metalness: 0.55, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12, normalScale: 0.5 },
  "emerald-green": { color: "#0e5a40", print: "#f1ede2", subdial: "#093a2a", metalness: 0.55, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12, normalScale: 0.5 },
  "champagne-silver": { color: "#d8c7a1", print: "#2a2622", subdial: "#c6b48b", metalness: 0.6, roughness: 0.33, clearcoat: 0.5, clearcoatRoughness: 0.15, normalScale: 0.45 },
  "arctic-white": { color: "#eceef1", print: "#1d1f24", subdial: "#d9dce1", metalness: 0.15, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.15, normalScale: 0.25 },
};

export const HAND_PBR: Record<HandFinish, PbrTarget> = {
  rhodium: { color: "#e4e6ea", metalness: 1, roughness: 0.1, clearcoat: 0.5, clearcoatRoughness: 0.05, normalScale: 0 },
  "gold-plated": { color: "#e9c46f", metalness: 1, roughness: 0.12, clearcoat: 0.5, clearcoatRoughness: 0.05, normalScale: 0 },
  "blued-steel": { color: "#24409a", metalness: 0.85, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.05, normalScale: 0 },
};

/** Applied indices follow the hand finish, except blued hands get rhodium indices. */
export const INDEX_PBR: Record<HandFinish, PbrTarget> = {
  rhodium: HAND_PBR.rhodium,
  "gold-plated": HAND_PBR["gold-plated"],
  "blued-steel": HAND_PBR.rhodium,
};

export const STRAP_PBR: Record<StrapMaterial, PbrTarget> = {
  "alligator-black": { color: "#121212", metalness: 0, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.35, normalScale: 0.8 },
  "alligator-espresso": { color: "#3d2416", metalness: 0, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.35, normalScale: 0.8 },
  // Bracelet uses the case metal; this target is only used if the band is shown during a transition.
  "oyster-metal": { color: "#c9ccd1", metalness: 1, roughness: 0.3, clearcoat: 0, clearcoatRoughness: 0.2, normalScale: 0.3 },
  "fluoro-rubber": { color: "#1b1c1f", metalness: 0, roughness: 0.78, clearcoat: 0.05, clearcoatRoughness: 0.6, normalScale: 0.15 },
};

export function isLeather(strap: StrapMaterial): boolean {
  return strap === "alligator-black" || strap === "alligator-espresso";
}

export function bezelUsesCaseMetal(style: BezelStyle): boolean {
  return style !== "fluted-gold";
}
