import {
  BEZEL_STYLES,
  CASE_MATERIALS,
  CASE_SIZES,
  DIAL_COLORS,
  DIAL_FINISHES,
  HAND_FINISHES,
  PRICED_KEYS,
  STRAP_MATERIALS,
  applyPatch,
  calculatePrice,
  type WatchConfig,
  type WatchConfigPatch,
} from "../config-schema";
import { normalize } from "./text";

type PricedKey = (typeof PRICED_KEYS)[number];

const OPTIONS: { [K in PricedKey]: readonly WatchConfig[K][] } = {
  caseMaterial: CASE_MATERIALS,
  caseSize: CASE_SIZES,
  bezelStyle: BEZEL_STYLES,
  dialColor: DIAL_COLORS,
  dialFinish: DIAL_FINISHES,
  strapMaterial: STRAP_MATERIALS,
  handFinish: HAND_FINISHES,
};

const NUMBER = String.raw`(\d{1,3}(?:[,\s]\d{3})+|\d+(?:\.\d+)?)\s*(k|الف|آلاف|الاف)?`;

const BUDGET_PATTERNS: RegExp[] = [
  // English: "under $6,500", "below 7k", "max 8000", "budget of $9,000", "up to 6.5k", "no more than"
  new RegExp(String.raw`(?:under|below|less than|max(?:imum)?|budget(?:\s+of)?|up to|within|no more than|cap(?:ped)? at|at most|<=?)\s*(?:usd|us\$|\$)?\s*` + NUMBER, "i"),
  // "$6,500 budget", "6500 dollars max", "$7k or less"
  new RegExp(String.raw`(?:usd|us\$|\$)\s*` + NUMBER + String.raw`\s*(?:budget|max|or less|limit|cap)`, "i"),
  new RegExp(NUMBER + String.raw`\s*(?:usd|dollars?|\$)\s*(?:budget|max|or less|limit|cap)`, "i"),
  // Arabic (normalized: أ→ا): "بحد اقصي 6500", "اقل من 7000", "ميزانيه 9000", "لا يتجاوز", "في حدود", "تحت"
  new RegExp(String.raw`(?:بحد اقصي|حد اقصي|الحد الاقصي|اقصي|اقل من|لا يتجاوز|لا تتجاوز|ميزانيه|ميزانيتي|في حدود|بحدود|تحت|ما يزيد عن|ما تزيد عن)\s*(?:\$|دولار)?\s*` + NUMBER, "i"),
];

/** Extracts a USD budget ceiling from an English or Arabic prompt, or null if none. */
export function parseBudget(prompt: string): number | null {
  const text = normalize(prompt);
  for (const pattern of BUDGET_PATTERNS) {
    const m = pattern.exec(text);
    if (!m || !m[1]) continue;
    const raw = m[1].replace(/[,\s]/g, "");
    let value = Number.parseFloat(raw);
    if (!Number.isFinite(value)) continue;
    if (m[2]) value *= 1000;
    if (value > 0 && value < 10_000_000) return Math.round(value);
  }
  return null;
}

export interface BudgetResult<C = WatchConfig, K extends string = PricedKey> {
  config: C;
  total: number;
  matchedBudget: boolean;
  /** Priced keys changed beyond what the user explicitly asked for. */
  adjustedKeys: K[];
}

/**
 * Product-agnostic budget search. Keys the user explicitly asked for are locked. Every
 * combination of the remaining priced options is evaluated (a few thousand at most), and we
 * pick the one that:
 *   1. fits the budget,
 *   2. changes the fewest unlocked fields,
 *   3. keeps the highest total (least downgrade),
 *   4. tie-breaks by declaration order (stable).
 * If nothing fits, we return the cheapest combination and `matchedBudget: false`.
 */
export function searchBudget<C extends Record<string, unknown>, K extends keyof C & string>(
  requested: C,
  options: { readonly [P in K]: readonly C[P][] },
  pricedKeys: readonly K[],
  price: (config: C) => number,
  budget: number | null,
  lockedKeys: ReadonlyArray<string>,
): BudgetResult<C, K> {
  const requestedTotal = price(requested);
  if (budget === null || requestedTotal <= budget) {
    return { config: requested, total: requestedTotal, matchedBudget: true, adjustedKeys: [] };
  }

  const free = pricedKeys.filter((k) => !lockedKeys.includes(k));
  let best: { config: C; total: number; changes: number } | null = null;
  let cheapest: { config: C; total: number; changes: number } | null = null;

  const visit = (index: number, candidate: C) => {
    if (index === free.length) {
      const total = price(candidate);
      const changes = free.filter((k) => candidate[k] !== requested[k]).length;
      if (!cheapest || total < cheapest.total || (total === cheapest.total && changes < cheapest.changes)) {
        cheapest = { config: candidate, total, changes };
      }
      if (total <= budget && (!best || changes < best.changes || (changes === best.changes && total > best.total))) {
        best = { config: candidate, total, changes };
      }
      return;
    }
    const key = free[index]!;
    for (const value of options[key]) visit(index + 1, { ...candidate, [key]: value });
  };
  visit(0, requested);

  const chosen = (best ?? cheapest)! as { config: C; total: number };
  return {
    config: chosen.config,
    total: chosen.total,
    matchedBudget: best !== null,
    adjustedKeys: free.filter((k) => chosen.config[k] !== requested[k]),
  };
}

/** Watch budget enforcement (see searchBudget). */
export function enforceBudget(
  current: WatchConfig,
  patch: WatchConfigPatch,
  budget: number | null,
  lockedKeys: ReadonlyArray<keyof WatchConfig> = Object.keys(patch) as Array<keyof WatchConfig>,
): BudgetResult {
  const requested = applyPatch(current, patch);
  return searchBudget<WatchConfig, PricedKey>(
    requested,
    OPTIONS,
    PRICED_KEYS,
    (c) => calculatePrice(c).total,
    budget,
    lockedKeys,
  );
}

/** Keys whose value differs between two configs, as a patch. */
export function diffConfigs<C extends Record<string, unknown> = WatchConfig, P = WatchConfigPatch>(from: C, to: C): P {
  const patch: Record<string, unknown> = {};
  for (const key of Object.keys(to) as Array<keyof C & string>) {
    if (from[key] !== to[key]) patch[key] = to[key];
  }
  return patch as P;
}
