import { CONFIG_KEYS, type Lang, type WatchConfig, type WatchConfigPatch } from "../config-schema";
import { formatUSD, t } from "../i18n";

type Key = keyof WatchConfig;

function valueLabel(key: Key, value: string, lang: Lang): string {
  const dict = t(lang);
  if (key === "engraving") return `“${value}”`;
  if (key === "lang") return value === "ar" ? "العربية" : "English";
  const table = (dict.options as Record<string, Record<string, string>>)[key];
  return table?.[value] ?? value;
}

function keyLabel(key: Key, lang: Lang): string {
  const dict = t(lang);
  if (key === "lang") return lang === "ar" ? "اللغة" : "language";
  const label = (dict.sections as Record<string, string>)[key] ?? key;
  return lang === "en" ? label.toLowerCase() : label;
}

function list(items: string[], lang: Lang): string {
  if (items.length <= 1) return items.join("");
  const and = lang === "ar" ? " و" : " and ";
  return `${items.slice(0, -1).join(lang === "ar" ? "، " : ", ")}${and}${items.at(-1)}`;
}

export interface ExplainInput {
  lang: Lang;
  requested: WatchConfigPatch;
  adjustedKeys: Key[];
  final: WatchConfig;
  total: number;
  budget: number | null;
  matchedBudget: boolean;
}

/** Brief, deterministic confirmation in the prompt's language. */
export function explain(input: ExplainInput): string {
  return explainChanges({
    ...input,
    keys: CONFIG_KEYS,
    keyLabel: (k) => keyLabel(k as Key, input.lang),
    valueLabel: (k, v) => valueLabel(k as Key, v, input.lang),
    hint:
      input.lang === "ar"
        ? "لم أجد خيارات محددة في طلبك. جرّب مثلاً: «ذهب وردي ومينا أخضر بحد أقصى 6500 دولار»."
        : "I couldn't find specific options in that request. Try e.g. “rose gold case with emerald dial under $6,500”.",
  });
}

export interface ExplainChangesInput {
  lang: Lang;
  keys: readonly string[];
  requested: Record<string, unknown>;
  adjustedKeys: readonly string[];
  final: Record<string, unknown>;
  total: number;
  budget: number | null;
  matchedBudget: boolean;
  keyLabel: (key: string) => string;
  valueLabel: (key: string, value: string) => string;
  /** Shown when nothing was recognised. */
  hint: string;
}

/** Product-agnostic explanation used by the watch and the ring. */
export function explainChanges({
  lang,
  keys,
  requested,
  adjustedKeys,
  final,
  total,
  budget,
  matchedBudget,
  keyLabel: kl,
  valueLabel: vl,
  hint,
}: ExplainChangesInput): string {
  const parts: string[] = [];
  const requestedKeys = keys.filter((k) => requested[k] !== undefined);
  const set = requestedKeys.map((k) =>
    lang === "ar" ? `${kl(k)}: ${vl(k, String(final[k]))}` : `${kl(k)} to ${vl(k, String(final[k]))}`,
  );

  if (set.length === 0 && budget === null) return hint;

  if (set.length > 0) parts.push(lang === "ar" ? `تم التعديل: ${list(set, lang)}.` : `Set ${list(set, lang)}.`);

  if (adjustedKeys.length > 0) {
    const adj = adjustedKeys.map((k) =>
      lang === "ar" ? `${kl(k)} ← ${vl(k, String(final[k]))}` : `${kl(k)} → ${vl(k, String(final[k]))}`,
    );
    parts.push(lang === "ar" ? `للبقاء ضمن الميزانية غيّرت أيضاً: ${list(adj, lang)}.` : `To fit your budget I also changed ${list(adj, lang)}.`);
  }

  const totalText = formatUSD(total, lang);
  if (budget === null) {
    parts.push(lang === "ar" ? `الإجمالي ${totalText}.` : `Total ${totalText}.`);
  } else if (matchedBudget) {
    parts.push(
      lang === "ar"
        ? `الإجمالي ${totalText} ضمن ميزانيتك ${formatUSD(budget, lang)}.`
        : `Total ${totalText}, within your ${formatUSD(budget, lang)} budget.`,
    );
  } else {
    parts.push(
      lang === "ar"
        ? `أقرب سعر ممكن مع اختياراتك هو ${totalText}، وهو أعلى من ميزانيتك ${formatUSD(budget, lang)}.`
        : `The closest I can get with your choices is ${totalText}, above your ${formatUSD(budget, lang)} budget.`,
    );
  }
  return parts.join(" ");
}
