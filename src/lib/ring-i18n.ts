import type { Lang } from "./config-schema";
import { DICTIONARIES, type Dictionary } from "./i18n";
import type {
  BandProfile,
  CaratWeight,
  RingCameraPreset,
  RingMetal,
  RingSetting,
  RingStone,
  StoneShape,
} from "./ring-schema";

export interface RingDictionary extends Dictionary {
  ring: {
    tabs: { metal: string; setting: string; stone: string; band: string; engraving: string };
    sections: {
      metal: string;
      setting: string;
      stone: string;
      shape: string;
      carat: string;
      band: string;
      ringSize: string;
      engraving: string;
      cameraPreset: string;
      centerStone: string;
    };
    options: {
      metal: Record<RingMetal, string>;
      setting: Record<RingSetting, string>;
      stone: Record<RingStone, string>;
      shape: Record<StoneShape, string>;
      carat: Record<CaratWeight, string>;
      band: Record<BandProfile, string>;
      cameraPreset: Record<RingCameraPreset, string>;
    };
    sizeHint: string;
    ct: string;
  };
  products: { watch: string; ring: string };
}

const carat = (unit: string): Record<CaratWeight, string> => ({
  "0.5": `0.5 ${unit}`,
  "1.0": `1.0 ${unit}`,
  "1.5": `1.5 ${unit}`,
  "2.0": `2.0 ${unit}`,
});

export const RING_DICTIONARIES: Record<Lang, RingDictionary> = {
  en: {
    ...DICTIONARIES.en,
    brandTagline: "Haute Joaillerie · Ring Configurator",
    configure: "Your ring",
    basePrice: "Setting & craftsmanship",
    engravingLabel: "Inside-band engraving",
    engravingHint: "Up to 16 letters, digits or spaces, engraved inside the band.",
    engravingPlaceholder: "e.g. FOREVER 2026",
    viewClasp: "View inside band",
    chronoHint: "Tip: drag to rotate. The macro view shows the stone up close.",
    ai: {
      ...DICTIONARIES.en.ai,
      placeholder: "Describe your ring… e.g. 1.5 ct oval sapphire with a halo in white gold under $12,000",
    },
    products: { watch: "Watch", ring: "Ring" },
    ring: {
      tabs: { metal: "Metal", setting: "Setting", stone: "Stone", band: "Band", engraving: "Engraving" },
      sections: {
        metal: "Metal",
        setting: "Setting",
        stone: "Gemstone",
        shape: "Shape",
        carat: "Carat weight",
        band: "Band profile",
        ringSize: "Ring size (US)",
        engraving: "Engraving",
        cameraPreset: "View",
        centerStone: "Center stone",
      },
      options: {
        metal: { "18k-yellow-gold": "18k Yellow Gold", "18k-rose-gold": "18k Rose Gold", "18k-white-gold": "18k White Gold", platinum: "Platinum" },
        setting: { solitaire: "Solitaire", halo: "Halo", "three-stone": "Three Stone", "bezel-set": "Bezel Set" },
        stone: { diamond: "Diamond", sapphire: "Blue Sapphire", emerald: "Emerald", ruby: "Ruby" },
        shape: { "round-brilliant": "Round Brilliant", oval: "Oval", princess: "Princess", "emerald-cut": "Emerald Cut" },
        carat: carat("ct"),
        band: { "classic-dome": "Classic Dome", "knife-edge": "Knife Edge", "flat-comfort": "Flat Comfort", pave: "Pavé" },
        cameraPreset: { hero: "Hero", "top-down": "Top", profile: "Profile", macro: "Macro" },
      },
      sizeHint: "US sizing. Inner diameter updates live.",
      ct: "ct",
    },
  },
  ar: {
    ...DICTIONARIES.ar,
    brandTagline: "مجوهرات راقية · أداة تصميم الخواتم",
    configure: "خاتمك",
    basePrice: "الترصيع والصياغة",
    engravingLabel: "نقش داخل الخاتم",
    engravingHint: "حتى 16 حرفًا لاتينيًا أو رقمًا أو مسافة، يُنقش داخل الخاتم.",
    engravingPlaceholder: "مثال: FOREVER 2026",
    viewClasp: "عرض داخل الخاتم",
    chronoHint: "نصيحة: اسحب للتدوير، والعرض القريب يُظهر الحجر بالتفصيل.",
    ai: {
      ...DICTIONARIES.ar.ai,
      placeholder: "صف خاتمك… مثال: ياقوت أزرق بيضاوي 1.5 قيراط مع هالة ذهب أبيض بحد أقصى 12000 دولار",
    },
    products: { watch: "ساعة", ring: "خاتم" },
    ring: {
      tabs: { metal: "المعدن", setting: "الترصيع", stone: "الحجر", band: "الحلقة", engraving: "النقش" },
      sections: {
        metal: "المعدن",
        setting: "نوع الترصيع",
        stone: "الحجر الكريم",
        shape: "القَطع",
        carat: "الوزن بالقيراط",
        band: "شكل الحلقة",
        ringSize: "مقاس الخاتم (أمريكي)",
        engraving: "النقش",
        cameraPreset: "العرض",
        centerStone: "الحجر الأوسط",
      },
      options: {
        metal: { "18k-yellow-gold": "ذهب أصفر عيار 18", "18k-rose-gold": "ذهب وردي عيار 18", "18k-white-gold": "ذهب أبيض عيار 18", platinum: "بلاتين" },
        setting: { solitaire: "سوليتير", halo: "هالة", "three-stone": "ثلاثة أحجار", "bezel-set": "إطار مغلق" },
        stone: { diamond: "ألماس", sapphire: "ياقوت أزرق", emerald: "زمرد", ruby: "ياقوت أحمر" },
        shape: { "round-brilliant": "دائري لامع", oval: "بيضاوي", princess: "أميرة (مربع)", "emerald-cut": "قطع زمردي" },
        carat: carat("قيراط"),
        band: { "classic-dome": "مقبب كلاسيكي", "knife-edge": "حافة السكين", "flat-comfort": "مسطح مريح", pave: "مرصع (بافيه)" },
        cameraPreset: { hero: "رئيسي", "top-down": "من الأعلى", profile: "جانبي", macro: "عن قرب" },
      },
      sizeHint: "المقاس الأمريكي. يتحدّث القطر الداخلي مباشرةً.",
      ct: "قيراط",
    },
  },
};

export function rt(lang: Lang): RingDictionary {
  return RING_DICTIONARIES[lang];
}
