import {
  ENGRAVING_MAX_LENGTH,
  WatchConfigPatchSchema,
  type BezelStyle,
  type CameraPreset,
  type CaseMaterial,
  type CaseSize,
  type DialFinish,
  type DialColor,
  type HandFinish,
  type Lang,
  type StrapMaterial,
  type WatchConfigPatch,
} from "../config-schema";
import { parseBudget } from "./budget";
import { hasArabic, normalize } from "./text";

/**
 * Deterministic bilingual (EN/AR) prompt parser. Used when no LLM is configured, when the LLM
 * fails, and as the budget extractor in every case. It never throws, and its output is always
 * a valid WatchConfigPatch.
 *
 * Approach: match vocabulary terms (longest phrases first, consuming spans), then bind each
 * ambiguous term ("gold", "black", "blue") to the nearest component noun inside its clause.
 * English adjectives precede the noun ("emerald dial"); Arabic adjectives follow it
 * ("مينا أخضر"), so the preferred search direction depends on the script.
 */

type Component = "case" | "bezel" | "dial" | "strap" | "hands";

interface Candidates {
  case?: CaseMaterial;
  bezel?: BezelStyle;
  dial?: DialColor;
  strap?: StrapMaterial | "leather" | "brown";
  hands?: HandFinish;
}

interface Term {
  pattern: RegExp;
  candidates: Candidates;
  fallback: Component;
}

interface Noun {
  pattern: RegExp;
  component: Component;
}

// Patterns run on normalized text (lowercase; Arabic أإآ→ا, ة→ه, ى→ي).
const TERMS: Term[] = [
  // multi-word first
  { pattern: /blued[\s-]*steel|blue[\s-]*steel|فولاذ مزرق|ستيل مزرق|مزرق/g, candidates: { hands: "blued-steel" }, fallback: "hands" },
  { pattern: /(?:18\s*k(?:t|arat)?\s*)?(?:rose|pink|red)\s*gold|rose[\s-]*gold|ذهب(?:ي)? وردي|روز ?جولد|روز ?قولد/g, candidates: { case: "18k-rose-gold", hands: "gold-plated", bezel: "fluted-gold" }, fallback: "case" },
  { pattern: /(?:18\s*k(?:t|arat)?\s*)?yellow\s*gold|ذهب(?:ي)? اصفر/g, candidates: { case: "18k-yellow-gold", hands: "gold-plated", bezel: "fluted-gold" }, fallback: "case" },
  { pattern: /(?:18\s*k(?:t|arat)?\s*)?\bgold(?:en)?\b|gold[\s-]*plated|ذهبي|ذهب/g, candidates: { case: "18k-yellow-gold", hands: "gold-plated", bezel: "fluted-gold" }, fallback: "case" },
  { pattern: /black[\s-]*ceramic|(?:ال)?سيراميك (?:ال)?(?:اسود|سودا)/g, candidates: { case: "black-ceramic", bezel: "tachymeter-ceramic" }, fallback: "case" },
  { pattern: /gem[\s-]*set|diamonds?(?:[\s-]*set)?|gems?\b|jewel(?:led|ed)?|pave|مرصع|بالماس|الماس|ماس|احجار كريمه/g, candidates: { bezel: "gem-set" }, fallback: "bezel" },
  { pattern: /fluted|مضلع|مخدد|مسنن/g, candidates: { bezel: "fluted-gold" }, fallback: "bezel" },
  { pattern: /tachymet(?:er|re)|ceramic|سيراميك|تاكيميتر|مقياس سرعه/g, candidates: { bezel: "tachymeter-ceramic" }, fallback: "bezel" },
  { pattern: /smooth|plain|املس/g, candidates: { bezel: "smooth-polished" }, fallback: "bezel" },
  { pattern: /platinum|plat\b|بلاتين/g, candidates: { case: "platinum" }, fallback: "case" },
  { pattern: /titanium|\bti\b|تيتانيوم|تيتانيم/g, candidates: { case: "matte-titanium" }, fallback: "case" },
  { pattern: /stainless(?:\s*steel)?|\bsteel\b|فولاذ|ستيل|ستانلس/g, candidates: { case: "brushed-steel", strap: "oyster-metal", hands: "rhodium" }, fallback: "case" },
  { pattern: /rhodium|روديوم/g, candidates: { hands: "rhodium" }, fallback: "hands" },
  { pattern: /emerald|green|زمردي|زمرد|اخضر|خضرا/g, candidates: { dial: "emerald-green" }, fallback: "dial" },
  { pattern: /midnight(?:\s*blue)?|navy|\bblue\b|ازرق|زرقا|كحلي/g, candidates: { dial: "midnight-blue", hands: "blued-steel" }, fallback: "dial" },
  { pattern: /obsidian|\bblack\b|اسود|سودا/g, candidates: { dial: "obsidian-black", strap: "alligator-black" }, fallback: "dial" },
  { pattern: /champagne|\bsilver\b|شمبانيا|شامبانيا|فضي|فضه/g, candidates: { dial: "champagne-silver", hands: "rhodium" }, fallback: "dial" },
  { pattern: /arctic|\bwhite\b|ivory|cream|ابيض|بيضا|عاجي/g, candidates: { dial: "arctic-white" }, fallback: "dial" },
  { pattern: /salmon|\bpink\b|coral|سلموني|سالمون|وردي/g, candidates: { dial: "salmon-pink" }, fallback: "dial" },
  { pattern: /slate|gr[ae]y|anthracite|gunmetal|رمادي|رصاصي|انثراسيت/g, candidates: { dial: "slate-grey" }, fallback: "dial" },
  { pattern: /suede|nubuck|taupe|شامواه|سويد|نوبوك/g, candidates: { strap: "suede-taupe" }, fallback: "strap" },
  { pattern: /espresso|brown|chocolate|cognac|\btan\b|بني|قهوه|قهوي|اسبريسو/g, candidates: { strap: "brown" }, fallback: "strap" },
  { pattern: /alligator|croc(?:odile)?|leather|تمساح|جلد/g, candidates: { strap: "leather" }, fallback: "strap" },
  { pattern: /fluoro[\s-]*rubber|rubber|fkm|silicone|sport\s*strap|مطاط|كاوتشوك|ربر|سيليكون/g, candidates: { strap: "fluoro-rubber" }, fallback: "strap" },
  { pattern: /bracelet|oyster|metal\s*(?:strap|band)|links?\b|three[\s-]*link|سوار معدني|اسواره معدنيه|معدني|حلقات/g, candidates: { strap: "oyster-metal" }, fallback: "strap" },
];

const NOUNS: Noun[] = [
  { pattern: /\bcase\b|\bwatch\b|\bhousing\b|العلبه|علبه|الساعه|ساعه|الهيكل|هيكل/g, component: "case" },
  { pattern: /\bbezel\b|\bring\b|الاطار|اطار|البيزل|بيزل|الحلقه/g, component: "bezel" },
  { pattern: /\bdial\b|\bface\b|المينا|مينا|الميناء|ميناء|الوجه|وجه/g, component: "dial" },
  { pattern: /\bstrap\b|\bband\b|\bbracelet\b|السوار|سوار|الحزام|حزام|الاسوره|اسوره/g, component: "strap" },
  { pattern: /\bhands?\b|العقارب|عقارب|العقرب|عقرب/g, component: "hands" },
];

const FINISH_TERMS: Array<[RegExp, DialFinish]> = [
  [/clous|hobnail|paris|pyramid|كلو دو باري|مسامير|هرمي/, "clous-de-paris"],
  [/enamel|grand[\s-]*feu|ايناميل|مطلي بالمينا|ناري/, "grand-feu-enamel"],
  [/sunburst|sun[\s-]*ray|radial|شمسي|اشعاع/, "sunburst"],
];

const SIZE_TERMS: Array<[RegExp, CaseSize]> = [
  [/\b38\s*(?:mm|ملم|مم)|small(?:er)?\b|petite|compact|slim(?:mer)?|اصغر|صغير|صغيره/, "38mm"],
  [/\b44\s*(?:mm|ملم|مم)|larg(?:e|er)\b|bigg?(?:er)?\b|oversized?|اكبر|كبير|كبيره/, "44mm"],
  [/\b41\s*(?:mm|ملم|مم)|medium|standard size|regular size|متوسط|وسط/, "41mm"],
];

const CAMERA_TERMS: Array<[RegExp, CameraPreset]> = [
  [/clasp|caseback|case back|المشبك|مشبك|الغطاء الخلفي|من الخلف/, "clasp"],
  [/macro|close[\s-]?up|zoom(?: in)?|عن قرب|قريب|تكبير/, "dial-macro"],
  [/profile|side view|from the side|جانبي|من الجانب/, "side-profile"],
  [/\bhero\b|front view|overview|الواجهه|منظر رئيسي/, "hero"],
];

const CLAUSE_BREAK = /[,;.!?،؛\n]|\bwith\b|\band\b|\bplus\b|\bbut\b| مع | لكن /g;

interface Match {
  start: number;
  end: number;
}

function collect(text: string, pattern: RegExp, consumed: boolean[]): Match[] {
  const out: Match[] = [];
  pattern.lastIndex = 0;
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    const start = m.index;
    const end = start + m[0].length;
    if (m[0].length === 0) {
      pattern.lastIndex++;
      continue;
    }
    let free = true;
    for (let i = start; i < end; i++) if (consumed[i]) free = false;
    if (!free) continue;
    for (let i = start; i < end; i++) consumed[i] = true;
    out.push({ start, end });
  }
  return out;
}

function clauseBounds(text: string): number[] {
  const bounds = [0];
  CLAUSE_BREAK.lastIndex = 0;
  for (let m = CLAUSE_BREAK.exec(text); m; m = CLAUSE_BREAK.exec(text)) bounds.push(m.index);
  bounds.push(text.length);
  return bounds;
}

function clauseOf(pos: number, bounds: number[]): [number, number] {
  for (let i = 0; i < bounds.length - 1; i++) {
    if (pos >= bounds[i]! && pos < bounds[i + 1]!) return [bounds[i]!, bounds[i + 1]!];
  }
  return [0, Number.MAX_SAFE_INTEGER];
}

/** Arabic "و" (and) glued to the next word marks a new clause: " ومينا" → boundary. */
function arabicConjunctionBounds(text: string, nounStarts: number[]): number[] {
  return nounStarts.filter((s) => s > 0 && text[s - 1] === "و" && (s < 2 || text[s - 2] === " ")).map((s) => s - 1);
}

export function extractEngraving(prompt: string): string | null {
  const quoted = /(?:engrav\w*|inscri\w*|نقش|انقش|اكتب|كتابه|حفر|احفر)[^"'“”«»]*["'“”«»]([^"'“”«»]{1,40})["'“”«»]/i.exec(prompt);
  const bare = /(?:\bengrave(?:d)?(?: with| it with)?|\bengraving\s*:|\binscription\s*:)\s*([A-Za-z0-9 ]{1,40}?)(?=\s+(?:on|at)\b|\s*[,.]|\s*$)/i.exec(prompt);
  const raw = quoted?.[1] ?? bare?.[1];
  if (!raw) return null;
  const cleaned = raw.replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, ENGRAVING_MAX_LENGTH).trim();
  return cleaned.length > 0 ? cleaned : null;
}

export interface ParsedPrompt {
  patch: WatchConfigPatch;
  budget: number | null;
  lang: Lang;
  /** Keys the user explicitly asked for (locked during budget enforcement). */
  requestedKeys: Array<keyof WatchConfigPatch>;
}

export function parsePrompt(prompt: string): ParsedPrompt {
  const lang: Lang = hasArabic(prompt) ? "ar" : "en";
  const text = normalize(prompt);
  const consumed = new Array<boolean>(text.length).fill(false);

  // Engraving text and budget numbers must not be read as materials ("18k" in "under 18k").
  const engraving = extractEngraving(prompt);
  const quoteSpan = /["'][^"']{1,40}["']/g;
  for (let m = quoteSpan.exec(text); m; m = quoteSpan.exec(text)) {
    for (let i = m.index; i < m.index + m[0].length; i++) consumed[i] = true;
  }

  const nouns: Array<Match & { component: Component }> = [];
  const nounConsumed = new Array<boolean>(text.length).fill(false);
  for (const noun of NOUNS) {
    for (const m of collect(text, noun.pattern, nounConsumed)) nouns.push({ ...m, component: noun.component });
  }
  const bounds = [...clauseBounds(text), ...arabicConjunctionBounds(text, nouns.map((n) => n.start))].sort((a, b) => a - b);

  const resolved: Partial<Record<Component, string[]>> = {};
  const push = (c: Component, v: string) => {
    (resolved[c] ??= []).push(v);
  };

  for (const term of TERMS) {
    for (const m of collect(text, term.pattern, consumed)) {
      const options = Object.keys(term.candidates) as Component[];
      let target: Component = term.fallback;
      if (options.length > 1) {
        const [cs, ce] = clauseOf(m.start, bounds);
        const inClause = nouns.filter((n) => n.start >= cs && n.end <= ce && options.includes(n.component));
        const after = inClause.filter((n) => n.start >= m.end).sort((a, b) => a.start - b.start);
        const before = inClause.filter((n) => n.end <= m.start).sort((a, b) => b.end - a.end);
        const preferred = lang === "ar" ? [...before, ...after] : [...after, ...before];
        if (preferred[0]) target = preferred[0].component;
      } else if (options[0]) {
        target = options[0];
      }
      const value = term.candidates[target];
      if (value) push(target, value);
    }
  }

  const patch: WatchConfigPatch = {};
  const first = <T extends string>(c: Component) => resolved[c]?.[0] as T | undefined;
  const caseMaterial = first<CaseMaterial>("case");
  if (caseMaterial) patch.caseMaterial = caseMaterial;
  const bezel = first<BezelStyle>("bezel");
  if (bezel) patch.bezelStyle = bezel;
  const dial = first<DialColor>("dial");
  if (dial) patch.dialColor = dial;
  const hands = first<HandFinish>("hands");
  if (hands) patch.handFinish = hands;

  const strapTerms = resolved.strap ?? [];
  if (strapTerms.includes("suede-taupe")) patch.strapMaterial = "suede-taupe";
  else if (strapTerms.includes("fluoro-rubber")) patch.strapMaterial = "fluoro-rubber";
  else if (strapTerms.includes("oyster-metal")) patch.strapMaterial = "oyster-metal";
  else if (strapTerms.includes("brown")) patch.strapMaterial = "alligator-espresso";
  else if (strapTerms.includes("leather") || strapTerms.includes("alligator-black")) patch.strapMaterial = "alligator-black";

  for (const [pattern, finish] of FINISH_TERMS) {
    if (pattern.test(text)) {
      patch.dialFinish = finish;
      break;
    }
  }
  // Sizes are read outside quoted engraving text ("engrave 'BIG 44'" is not a size request).
  const unquoted = text.replace(/["'][^"']{1,40}["']/g, " ");
  for (const [pattern, size] of SIZE_TERMS) {
    if (pattern.test(unquoted)) {
      patch.caseSize = size;
      break;
    }
  }

  if (engraving) patch.engraving = engraving;
  for (const [pattern, preset] of CAMERA_TERMS) {
    if (pattern.test(text)) {
      patch.cameraPreset = preset;
      break;
    }
  }
  // A clasp/caseback request with a new engraving should show it.
  if (engraving && !patch.cameraPreset) patch.cameraPreset = "clasp";

  const safe = WatchConfigPatchSchema.safeParse(patch);
  const finalPatch = safe.success ? safe.data : {};
  return {
    patch: finalPatch,
    budget: parseBudget(prompt),
    lang,
    requestedKeys: Object.keys(finalPatch) as Array<keyof WatchConfigPatch>,
  };
}
