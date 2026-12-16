import type { BezelStyle, CaseMaterial, CaseSize, DialColor, DialFinish, HandFinish, StrapMaterial } from "./config-schema";
import type { RingMetal, RingStone } from "./ring-schema";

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
  // High-tech zirconia ceramic: dielectric, mirror glaze.
  "black-ceramic": { color: "#0e0e10", metalness: 0.05, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03, normalScale: 0 },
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
  "salmon-pink": { color: "#e2a08a", print: "#2b211d", subdial: "#d8907a", metalness: 0.5, roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.12, normalScale: 0.45 },
  "slate-grey": { color: "#4a4f57", print: "#f0efea", subdial: "#3b3f46", metalness: 0.6, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12, normalScale: 0.5 },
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
  "suede-taupe": { color: "#7a6a5c", metalness: 0, roughness: 0.95, clearcoat: 0, clearcoatRoughness: 1, normalScale: 0.25 },
};

/** Per-finish dial response: how strongly the dial's normal map shows and how glossy it is. */
export const DIAL_FINISH_TUNING: Record<DialFinish, { normalScale: number; roughness: number; clearcoat: number }> = {
  sunburst: { normalScale: 1, roughness: 1, clearcoat: 1 },
  "clous-de-paris": { normalScale: 1.6, roughness: 1.1, clearcoat: 0.8 },
  // Fired enamel: no grain, deep gloss.
  "grand-feu-enamel": { normalScale: 0, roughness: 0.35, clearcoat: 1.6 },
};

export const CASE_SCALE: Record<CaseSize, number> = {
  "38mm": 38 / 41,
  "41mm": 1,
  "44mm": 44 / 41,
};

/** Brilliant-cut diamonds on the gem-set bezel. */
export const DIAMOND_PBR = {
  color: "#ffffff",
  metalness: 0,
  roughness: 0,
  ior: 2.42,
  dispersion: 5,
};

export function isLeather(strap: StrapMaterial): boolean {
  return strap === "alligator-black" || strap === "alligator-espresso" || strap === "suede-taupe";
}

export function bezelUsesCaseMetal(style: BezelStyle): boolean {
  return style !== "fluted-gold";
}

/* Rings ------------------------------------------------------------------------------------ */

export const RING_METAL_PBR: Record<RingMetal, PbrTarget> = {
  "18k-yellow-gold": { color: "#e8c372", metalness: 1, roughness: 0.1, clearcoat: 0.3, clearcoatRoughness: 0.05, normalScale: 0 },
  "18k-rose-gold": { color: "#e7a98f", metalness: 1, roughness: 0.1, clearcoat: 0.3, clearcoatRoughness: 0.05, normalScale: 0 },
  "18k-white-gold": { color: "#e9e9ec", metalness: 1, roughness: 0.08, clearcoat: 0.5, clearcoatRoughness: 0.04, normalScale: 0 },
  platinum: { color: "#d9dadd", metalness: 1, roughness: 0.12, clearcoat: 0.4, clearcoatRoughness: 0.05, normalScale: 0 },
};

export const STONE_OPTICS: Record<RingStone, { color: string; ior: number; dispersion: number; attenuation: number }> = {
  diamond: { color: "#ffffff", ior: 2.42, dispersion: 5, attenuation: 4 },
  sapphire: { color: "#1f47c4", ior: 1.77, dispersion: 0.5, attenuation: 0.35 },
  emerald: { color: "#119a5e", ior: 1.58, dispersion: 0.4, attenuation: 0.4 },
  ruby: { color: "#c3102f", ior: 1.77, dispersion: 0.5, attenuation: 0.35 },
};
