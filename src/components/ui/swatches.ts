import type { BezelStyle, CaseMaterial, CaseSize, DialColor, DialFinish, HandFinish, StrapMaterial } from "@/lib/config-schema";
import { CASE_PBR, DIAL_PBR, FLUTED_GOLD_PBR, HAND_PBR, STRAP_PBR } from "@/lib/materials";

/** CSS backgrounds for option swatches, derived from the same PBR tables as the 3D scene. */
const metal = (hex: string) => `radial-gradient(circle at 30% 25%, #ffffff 0%, ${hex} 38%, color-mix(in srgb, ${hex} 55%, #000) 100%)`;
const flat = (hex: string) => `radial-gradient(circle at 30% 25%, color-mix(in srgb, ${hex} 70%, #fff) 0%, ${hex} 55%, color-mix(in srgb, ${hex} 70%, #000) 100%)`;

export const SWATCHES = {
  caseMaterial: Object.fromEntries(Object.entries(CASE_PBR).map(([k, v]) => [k, metal(v.color)])) as Record<CaseMaterial, string>,
  bezelStyle: {
    "smooth-polished": metal("#d4d6da"),
    "tachymeter-ceramic": "radial-gradient(circle, #0a0b0d 52%, #e9e2d2 54%, #e9e2d2 58%, #0a0b0d 60%)",
    "fluted-gold": `repeating-conic-gradient(${FLUTED_GOLD_PBR.color} 0deg 8deg, #b48a3c 8deg 16deg)`,
    "gem-set": "repeating-conic-gradient(#ffffff 0deg 10deg, #c9d4ff 10deg 20deg, #f3f3f3 20deg 30deg)",
  } satisfies Record<BezelStyle, string>,
  dialColor: Object.fromEntries(Object.entries(DIAL_PBR).map(([k, v]) => [k, `repeating-conic-gradient(${v.color} 0deg 3deg, color-mix(in srgb, ${v.color} 85%, #fff) 3deg 6deg)`])) as Record<DialColor, string>,
  strapMaterial: {
    ...(Object.fromEntries(Object.entries(STRAP_PBR).map(([k, v]) => [k, flat(v.color)])) as Record<StrapMaterial, string>),
    "oyster-metal": "linear-gradient(90deg, #9da1a7 0 30%, #e7e9ec 30% 70%, #9da1a7 70%)",
    "suede-taupe": "radial-gradient(circle at 30% 25%, #9a8a7b 0%, #7a6a5c 60%, #5b4e43 100%)",
  },
  caseSize: { "38mm": metal("#c9ccd1"), "41mm": metal("#c9ccd1"), "44mm": metal("#c9ccd1") } satisfies Record<CaseSize, string>,
  dialFinish: {
    sunburst: "repeating-conic-gradient(#2a2c33 0deg 3deg, #3b3e47 3deg 6deg)",
    "clous-de-paris": "repeating-linear-gradient(45deg, #2a2c33 0 4px, #44474f 4px 6px), repeating-linear-gradient(-45deg, transparent 0 4px, #44474f 4px 6px)",
    "grand-feu-enamel": "radial-gradient(circle at 30% 25%, #ffffff 0%, #e9e6dc 30%, #c9c4b4 100%)",
  } satisfies Record<DialFinish, string>,
  handFinish: Object.fromEntries(Object.entries(HAND_PBR).map(([k, v]) => [k, metal(v.color)])) as Record<HandFinish, string>,
};
