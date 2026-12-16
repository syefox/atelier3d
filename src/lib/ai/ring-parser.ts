import type { Lang } from "../config-schema";
import {
  CARAT_WEIGHTS,
  RING_SIZES,
  RingConfigPatchSchema,
  type BandProfile,
  type CaratWeight,
  type RingCameraPreset,
  type RingConfigPatch,
  type RingMetal,
  type RingSetting,
  type RingSize,
  type RingStone,
  type StoneShape,
} from "../ring-schema";
import { parseBudget } from "./budget";
import { extractEngraving } from "./rule-parser";
import { hasArabic, normalize } from "./text";

/**
 * Deterministic bilingual (EN/AR) ring prompt parser, the ring counterpart of parsePrompt.
 *
 * Rings have fewer ambiguous adjectives than the watch, so this is a span-consuming
 * vocabulary match in a fixed order: shapes first (so "emerald cut" is not read as the
 * emerald stone), then metals, settings, bands, accent stones (skipped), and finally the
 * center stone. It never throws and always returns a valid RingConfigPatch.
 */

type Rule<T> = [RegExp, T];

// Patterns run on normalized text (lowercase; Arabic أإآ→ا, ة→ه, ى→ي; Arabic digits → Latin).
const SHAPES: Array<Rule<StoneShape>> = [
  [/emerald[\s-]*cut|step[\s-]*cut|قطع زمردي|قطع الزمرد|زمردي القطع|مستطيل/g, "emerald-cut"],
  [/princess(?:[\s-]*cut)?|square[\s-]*cut|\bsquare\b|قطع اميره|اميره|مربع/g, "princess"],
  [/\boval\b|بيضاوي|بيضوي/g, "oval"],
  [/round(?:[\s-]*brilliant)?|\bbrilliant\b|\bcircular\b|دائري|مستدير|مدور/g, "round-brilliant"],
];

const METALS: Array<Rule<RingMetal>> = [
  [/white\s*gold|ذهب(?:ي)? ابيض/g, "18k-white-gold"],
  [/(?:rose|pink|red)\s*gold|ذهب(?:ي)? وردي|روز ?جولد|روز ?قولد/g, "18k-rose-gold"],
  [/yellow\s*gold|ذهب(?:ي)? اصفر/g, "18k-yellow-gold"],
  [/platinum|بلاتين/g, "platinum"],
  [/\bgold(?:en)?\b|ذهبي|ذهب/g, "18k-yellow-gold"],
];

const SETTINGS: Array<Rule<RingSetting>> = [
  [/three[\s-]*stones?|3[\s-]*stones?|trilogy|trinity|ثلاث(?:ه)? احجار|ثلاثي(?: الاحجار)?/g, "three-stone"],
  [/\bhalo\b|هاله/g, "halo"],
  [/bezel(?:[\s-]*set)?|rub[\s-]*over|اطار مغلق|باطار|اطار/g, "bezel-set"],
  [/solitaire|single[\s-]*stone|سوليتير|حجر واحد|منفرد/g, "solitaire"],
];

const BANDS: Array<Rule<BandProfile>> = [
  [/knife[\s-]*edge|سكين/g, "knife-edge"],
  [/pav[eé](?:[\s-]*(?:band|set))?|diamond[\s-]*band|eternity|(?:حلقه|حزام|طوق) مرصع(?:ه)?|مرصع(?:ه)?|بافيه/g, "pave"],
  [/flat|comfort[\s-]*fit|مسطح|مريح/g, "flat-comfort"],
  [/dome[d]?|classic band|plain band|مقبب|كلاسيكي/g, "classic-dome"],
];

/** Gem words. "Accent" uses (a diamond halo, diamond side stones) are consumed but not used. */
const STONES: Array<Rule<RingStone>> = [
  [/ruby|rubies|\bred\b|ياقوت احمر|روبي|احمر/g, "ruby"],
  [/sapphire|\bblue\b|ياقوت(?: ازرق)?|ازرق/g, "sapphire"],
  [/emerald|\bgreen\b|زمرد|اخضر/g, "emerald"],
  [/diamond|الماس|الالماس|ماس/g, "diamond"],
];

const ACCENT_AFTER = /^\s*(?:-\s*)?(?:halo|pav[eé]|accents?|side[\s-]*stones?|melee|band|surround)/;
const ACCENT_BEFORE = /(?:halo of|pav[eé](?:[\s-]*set)?(?: with)?|surrounded by|ringed by|side stones? of|هاله من|هاله|محاط ب|محاطه ب)\s*$/;

const CAMERA: Array<Rule<RingCameraPreset>> = [
  [/top[\s-]*down|from above|from the top|bird'?s?[\s-]*eye|من الاعلي|من فوق/, "top-down"],
  [/profile|side view|from the side|جانبي|من الجانب/, "profile"],
  [/macro|close[\s-]?up|zoom(?: in)?|عن قرب|قريب|تكبير/, "macro"],
  [/\bhero\b|front view|overview|منظر رئيسي/, "hero"],
];

const WORD_CARATS: Array<Rule<number>> = [
  [/half(?:\s*a)?[\s-]*carat|نصف قيراط|نص قيراط/, 0.5],
  [/one[\s-]*and[\s-]*a[\s-]*half[\s-]*carats?|قيراط ونصف/, 1.5],
  [/two[\s-]*carats?|قيراطين|قيراطان/, 2],
  [/(?:one|a|single)[\s-]*carat|قيراط واحد/, 1],
];

function snap<T extends string>(value: number, allowed: readonly T[]): T {
  let best = allowed[0]!;
  for (const option of allowed) {
    if (Math.abs(Number(option) - value) < Math.abs(Number(best) - value)) best = option;
  }
  return best;
}

function blank(text: string, start: number, end: number): string {
  return text.slice(0, start) + " ".repeat(end - start) + text.slice(end);
}

/** First match of an ordered rule list, consuming every matched span so later rules skip it. */
function takeFirst<T>(state: { text: string }, rules: Array<Rule<T>>): T | undefined {
  let found: { index: number; value: T } | undefined;
  for (const [pattern, value] of rules) {
    pattern.lastIndex = 0;
    for (let m = pattern.exec(state.text); m; m = pattern.exec(state.text)) {
      if (m[0].length === 0) {
        pattern.lastIndex++;
        continue;
      }
      if (!found || m.index < found.index) found = { index: m.index, value };
      state.text = blank(state.text, m.index, m.index + m[0].length);
    }
  }
  return found?.value;
}

export interface ParsedRingPrompt {
  patch: RingConfigPatch;
  budget: number | null;
  lang: Lang;
  requestedKeys: Array<keyof RingConfigPatch>;
}

export function parseRingPrompt(prompt: string): ParsedRingPrompt {
  const lang: Lang = hasArabic(prompt) ? "ar" : "en";
  const engraving = extractEngraving(prompt);
  const budget = parseBudget(prompt);

  // Quoted engraving text and budget phrases are not product vocabulary.
  let text = normalize(prompt).replace(/["'“”«»][^"'“”«»]{1,40}["'“”«»]/g, (s) => " ".repeat(s.length));
  text = text.replace(
    /(?:under|below|less than|max(?:imum)?|budget(?:\s+of)?|up to|within|no more than|at most|بحد اقصي|اقل من|لا يتجاوز|ميزانيه|في حدود|تحت)\s*(?:usd|\$|دولار)?\s*[\d,.\s]+(?:k|الف)?/gi,
    (s) => " ".repeat(s.length),
  );
  const state = { text };
  const patch: RingConfigPatch = {};

  // Carat: numeric ("1.5 ct", "2 carat", "1,5 قيراط") or words.
  const numeric = /(\d+(?:[.,]\d+)?)\s*(?:ct\b|cts\b|carats?|karats?|قيراط)/.exec(state.text);
  if (numeric?.[1]) {
    patch.carat = snap<CaratWeight>(Number(numeric[1].replace(",", ".")), CARAT_WEIGHTS);
    state.text = blank(state.text, numeric.index, numeric.index + numeric[0].length);
  } else {
    for (const [pattern, value] of WORD_CARATS) {
      if (pattern.test(state.text)) {
        patch.carat = snap<CaratWeight>(value, CARAT_WEIGHTS);
        break;
      }
    }
  }

  // Ring size: "size 7", "size 6.5", "مقاس 7".
  const size = /(?:ring\s*)?size\s*(\d{1,2}(?:[.,]5)?)|مقاس(?: الخاتم)?\s*(\d{1,2}(?:[.,]5)?)/.exec(state.text);
  const sizeValue = size?.[1] ?? size?.[2];
  if (size && sizeValue) {
    patch.ringSize = snap<RingSize>(Number(sizeValue.replace(",", ".")), RING_SIZES);
    state.text = blank(state.text, size.index, size.index + size[0].length);
  }

  const shape = takeFirst(state, SHAPES);
  if (shape) patch.shape = shape;
  const metal = takeFirst(state, METALS);
  if (metal) patch.metal = metal;
  // Accent gems ("diamond halo", "halo of diamonds") describe the setting, not the center stone.
  let centre: { index: number; value: RingStone } | undefined;
  let accentGem: { index: number; value: RingStone } | undefined;
  for (const [pattern, value] of STONES) {
    pattern.lastIndex = 0;
    for (let m = pattern.exec(state.text); m; m = pattern.exec(state.text)) {
      const end = m.index + m[0].length;
      const accent = ACCENT_AFTER.test(state.text.slice(end, end + 24)) || ACCENT_BEFORE.test(state.text.slice(Math.max(0, m.index - 24), m.index));
      if (!accent && (!centre || m.index < centre.index)) centre = { index: m.index, value };
      if (accent && (!accentGem || m.index < accentGem.index)) accentGem = { index: m.index, value };
    }
  }
  // Halo and pavé accents are always diamonds here, so "a sapphire halo ring" names the center.
  if (!centre && accentGem && accentGem.value !== "diamond") centre = accentGem;

  const setting = takeFirst(state, SETTINGS);
  if (setting) patch.setting = setting;

  // Settings and bands after stones, so "diamond halo" / "diamond band" are still visible as accents.
  const band = takeFirst(state, BANDS);
  if (band) patch.band = band;
  if (centre) patch.stone = centre.value;

  if (engraving) patch.engraving = engraving;
  for (const [pattern, preset] of CAMERA) {
    if (pattern.test(state.text)) {
      patch.cameraPreset = preset;
      break;
    }
  }
  // The inner-band engraving is visible from the profile view.
  if (engraving && !patch.cameraPreset) patch.cameraPreset = "profile";

  const safe = RingConfigPatchSchema.safeParse(patch);
  const finalPatch = safe.success ? safe.data : {};
  return {
    patch: finalPatch,
    budget,
    lang,
    requestedKeys: Object.keys(finalPatch) as Array<keyof RingConfigPatch>,
  };
}
