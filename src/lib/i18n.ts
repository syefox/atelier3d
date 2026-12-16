import type {
  BezelStyle,
  CameraPreset,
  CaseMaterial,
  CaseSize,
  DialColor,
  DialFinish,
  HandFinish,
  Lang,
  PricedKey,
  StrapMaterial,
} from "./config-schema";

export const DIRECTION: Record<Lang, "ltr" | "rtl"> = { en: "ltr", ar: "rtl" };

type OptionLabels = {
  caseMaterial: Record<CaseMaterial, string>;
  caseSize: Record<CaseSize, string>;
  dialFinish: Record<DialFinish, string>;
  bezelStyle: Record<BezelStyle, string>;
  dialColor: Record<DialColor, string>;
  strapMaterial: Record<StrapMaterial, string>;
  handFinish: Record<HandFinish, string>;
  cameraPreset: Record<CameraPreset, string>;
};

export interface Dictionary {
  brandTagline: string;
  configure: string;
  tabs: { case: string; bezel: string; dial: string; strap: string; engraving: string };
  sections: Record<PricedKey | "cameraPreset", string>;
  options: OptionLabels;
  basePrice: string;
  total: string;
  included: string;
  priceBreakdown: string;
  share: string;
  copied: string;
  copyFailed: string;
  telemetry: string;
  language: string;
  engravingLabel: string;
  engravingHint: string;
  engravingPlaceholder: string;
  engravingErrorChars: string;
  engravingErrorLength: string;
  viewClasp: string;
  camera: string;
  collapse: string;
  expand: string;
  reset: string;
  chronoHint: string;
  telemetryLabels: { fps: string; calls: string; triangles: string; ready: string; dpr: string; tier: string; mobile: string; desktop: string };
  ai: {
    placeholder: string;
    submit: string;
    thinking: string;
    examples: string;
    error: string;
    budgetMet: string;
    budgetMissed: string;
    source: { llm: string; rules: string };
  };
}

export const DICTIONARIES: Record<Lang, Dictionary> = {
  en: {
    brandTagline: "Chronographe Automatique · Configurator",
    configure: "Your chronograph",
    tabs: { case: "Case", bezel: "Bezel", dial: "Dial", strap: "Strap", engraving: "Engraving" },
    sections: {
      caseMaterial: "Case",
      caseSize: "Case size",
      bezelStyle: "Bezel",
      dialColor: "Dial",
      dialFinish: "Dial finish",
      strapMaterial: "Strap",
      handFinish: "Hands",
      engraving: "Engraving",
      cameraPreset: "View",
    },
    options: {
      caseMaterial: {
        "brushed-steel": "Brushed Steel",
        "18k-yellow-gold": "18k Yellow Gold",
        "18k-rose-gold": "18k Rose Gold",
        platinum: "Platinum",
        "matte-titanium": "Matte Titanium",
        "black-ceramic": "Black Ceramic",
      },
      caseSize: { "38mm": "38 mm", "41mm": "41 mm", "44mm": "44 mm" },
      dialFinish: { sunburst: "Sunburst", "clous-de-paris": "Clous de Paris", "grand-feu-enamel": "Grand Feu Enamel" },
      bezelStyle: {
        "smooth-polished": "Smooth Polished",
        "tachymeter-ceramic": "Tachymeter Ceramic",
        "fluted-gold": "Fluted Gold",
        "gem-set": "Diamond Set",
      },
      dialColor: {
        "obsidian-black": "Obsidian Black",
        "salmon-pink": "Salmon",
        "slate-grey": "Slate Grey",
        "midnight-blue": "Midnight Blue",
        "emerald-green": "Emerald Green",
        "champagne-silver": "Champagne Silver",
        "arctic-white": "Arctic White",
      },
      strapMaterial: {
        "alligator-black": "Black Alligator",
        "alligator-espresso": "Espresso Alligator",
        "oyster-metal": "Three-Link Bracelet",
        "fluoro-rubber": "Fluoro Rubber",
        "suede-taupe": "Taupe Suede",
      },
      handFinish: { rhodium: "Rhodium", "gold-plated": "Gold Plated", "blued-steel": "Blued Steel" },
      cameraPreset: { hero: "Hero", "dial-macro": "Dial Macro", "side-profile": "Profile", clasp: "Clasp" },
    },
    basePrice: "Base chronograph",
    total: "Total",
    included: "Included",
    priceBreakdown: "Price breakdown",
    share: "Share",
    copied: "Link copied to clipboard",
    copyFailed: "Copy failed. The link is in the address bar.",
    telemetry: "Telemetry",
    language: "العربية",
    engravingLabel: "Clasp & caseback engraving",
    engravingHint: "Up to 16 letters, digits or spaces. Engraved on the clasp and caseback.",
    engravingPlaceholder: "e.g. FOR ADAM 2026",
    engravingErrorChars: "Only Latin letters, digits and spaces can be engraved.",
    engravingErrorLength: "Maximum 16 characters.",
    viewClasp: "View clasp",
    camera: "Camera",
    collapse: "Collapse panel",
    expand: "Expand panel",
    reset: "Reset",
    chronoHint: "Tip: click the upper pusher to start the chronograph, the lower one to reset.",
    telemetryLabels: {
      fps: "FPS",
      calls: "Draw calls",
      triangles: "Triangles",
      ready: "Scene ready",
      dpr: "DPR",
      tier: "Tier",
      mobile: "Mobile",
      desktop: "Desktop",
    },
    ai: {
      placeholder: "Describe your watch… e.g. rose gold with emerald dial under $6,500",
      submit: "Apply",
      thinking: "Composing…",
      examples: "Try",
      error: "The copilot could not apply that request.",
      budgetMet: "Within budget",
      budgetMissed: "Over budget",
      source: { llm: "LLM", rules: "Offline parser" },
    },
  },
  ar: {
    brandTagline: "كرونوغراف أوتوماتيكي · أداة التصميم",
    configure: "ساعتك الكرونوغراف",
    tabs: { case: "العلبة", bezel: "الإطار", dial: "المينا", strap: "السوار", engraving: "النقش" },
    sections: {
      caseMaterial: "العلبة",
      caseSize: "مقاس العلبة",
      bezelStyle: "الإطار",
      dialColor: "المينا",
      dialFinish: "تشطيب المينا",
      strapMaterial: "السوار",
      handFinish: "العقارب",
      engraving: "النقش",
      cameraPreset: "العرض",
    },
    options: {
      caseMaterial: {
        "brushed-steel": "فولاذ مصقول بالفرشاة",
        "18k-yellow-gold": "ذهب أصفر عيار 18",
        "18k-rose-gold": "ذهب وردي عيار 18",
        platinum: "بلاتين",
        "matte-titanium": "تيتانيوم مطفأ",
        "black-ceramic": "سيراميك أسود",
      },
      caseSize: { "38mm": "38 ملم", "41mm": "41 ملم", "44mm": "44 ملم" },
      dialFinish: { sunburst: "أشعة الشمس", "clous-de-paris": "مسامير باريس", "grand-feu-enamel": "مينا مزججة بالنار" },
      bezelStyle: {
        "smooth-polished": "أملس لامع",
        "tachymeter-ceramic": "سيراميك بمقياس سرعة",
        "fluted-gold": "ذهب مضلّع",
        "gem-set": "مرصع بالألماس",
      },
      dialColor: {
        "obsidian-black": "أسود أوبسيديان",
        "salmon-pink": "سلموني",
        "slate-grey": "رمادي أردوازي",
        "midnight-blue": "أزرق ليلي",
        "emerald-green": "أخضر زمردي",
        "champagne-silver": "فضي شمبانيا",
        "arctic-white": "أبيض قطبي",
      },
      strapMaterial: {
        "alligator-black": "جلد تمساح أسود",
        "alligator-espresso": "جلد تمساح بني",
        "oyster-metal": "سوار معدني ثلاثي الحلقات",
        "fluoro-rubber": "مطاط فلوري",
        "suede-taupe": "شمواه رمادي بني",
      },
      handFinish: { rhodium: "روديوم", "gold-plated": "مطلية بالذهب", "blued-steel": "فولاذ مزرّق" },
      cameraPreset: { hero: "رئيسي", "dial-macro": "المينا عن قرب", "side-profile": "جانبي", clasp: "المشبك" },
    },
    basePrice: "الكرونوغراف الأساسي",
    total: "الإجمالي",
    included: "مشمول",
    priceBreakdown: "تفاصيل السعر",
    share: "مشاركة",
    copied: "تم نسخ الرابط",
    copyFailed: "تعذّر النسخ. الرابط موجود في شريط العنوان.",
    telemetry: "القياسات",
    language: "English",
    engravingLabel: "نقش المشبك والغطاء الخلفي",
    engravingHint: "حتى 16 حرفًا لاتينيًا أو رقمًا أو مسافة. يُنقش على المشبك والغطاء الخلفي.",
    engravingPlaceholder: "مثال: FOR ADAM 2026",
    engravingErrorChars: "يمكن نقش الأحرف اللاتينية والأرقام والمسافات فقط.",
    engravingErrorLength: "الحد الأقصى 16 حرفًا.",
    viewClasp: "عرض المشبك",
    camera: "الكاميرا",
    collapse: "طي اللوحة",
    expand: "فتح اللوحة",
    reset: "إعادة ضبط",
    chronoHint: "نصيحة: اضغط الزر العلوي لتشغيل الكرونوغراف، والسفلي لإعادة الضبط.",
    telemetryLabels: {
      fps: "إطار/ث",
      calls: "استدعاءات الرسم",
      triangles: "المثلثات",
      ready: "جاهزية المشهد",
      dpr: "كثافة البكسل",
      tier: "الفئة",
      mobile: "جوال",
      desktop: "حاسوب",
    },
    ai: {
      placeholder: "صف ساعتك… مثال: ذهب وردي ومينا أخضر بحد أقصى 6500 دولار",
      submit: "تطبيق",
      thinking: "جارٍ التصميم…",
      examples: "جرّب",
      error: "تعذّر على المساعد تطبيق الطلب.",
      budgetMet: "ضمن الميزانية",
      budgetMissed: "فوق الميزانية",
      source: { llm: "نموذج لغوي", rules: "محلل محلي" },
    },
  },
};

export function t(lang: Lang): Dictionary {
  return DICTIONARIES[lang];
}

export function formatUSD(value: number, lang: Lang): string {
  // Latin digits in both languages keep prices scannable and aligned with the URL/API values.
  return new Intl.NumberFormat(lang === "ar" ? "ar-AE-u-nu-latn" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDelta(value: number, lang: Lang, includedLabel: string): string {
  if (value === 0) return includedLabel;
  return value > 0 ? `+${formatUSD(value, lang)}` : `−${formatUSD(-value, lang)}`;
}
