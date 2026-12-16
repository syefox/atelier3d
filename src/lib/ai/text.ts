/** Text normalization shared by the rule parser and budget extraction. */

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

export function hasArabic(text: string): boolean {
  return /[؀-ۿ]/.test(text);
}

/**
 * Lowercases, converts Arabic-Indic/Persian digits and separators to ASCII, unifies Arabic
 * letter variants (أ/إ/آ → ا, ة → ه, ى → ي) and strips tatweel/diacritics.
 */
export function normalize(text: string): string {
  let out = "";
  for (const ch of text.normalize("NFKC")) {
    const a = ARABIC_INDIC.indexOf(ch);
    const p = PERSIAN.indexOf(ch);
    if (a >= 0) out += String(a);
    else if (p >= 0) out += String(p);
    else if (ch === "٬") out += ",";
    else if (ch === "٫") out += ".";
    else out += ch;
  }
  return out
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "") // harakat + tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'");
}
