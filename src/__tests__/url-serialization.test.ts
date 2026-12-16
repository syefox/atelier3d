import { describe, expect, it } from "vitest";
import {
  BEZEL_STYLES,
  CAMERA_PRESETS,
  CASE_MATERIALS,
  DIAL_COLORS,
  HAND_FINISHES,
  LANGS,
  STRAP_MATERIALS,
  DEFAULT_WATCH_CONFIG,
  decodeConfigFromSearchParams,
  encodeConfigToSearchParams,
  type WatchConfig,
} from "@/lib/config-schema";

const roundTrip = (config: WatchConfig) => decodeConfigFromSearchParams(new URLSearchParams(encodeConfigToSearchParams(config)));

describe("URL serialization", () => {
  it("round-trips the default configuration", () => {
    expect(roundTrip({ ...DEFAULT_WATCH_CONFIG })).toEqual(DEFAULT_WATCH_CONFIG);
  });

  it("round-trips every material combination", () => {
    let count = 0;
    for (const caseMaterial of CASE_MATERIALS)
      for (const bezelStyle of BEZEL_STYLES)
        for (const dialColor of DIAL_COLORS)
          for (const strapMaterial of STRAP_MATERIALS)
            for (const handFinish of HAND_FINISHES) {
              const config: WatchConfig = {
                ...DEFAULT_WATCH_CONFIG,
                caseMaterial,
                bezelStyle,
                dialColor,
                strapMaterial,
                handFinish,
                cameraPreset: CAMERA_PRESETS[count % CAMERA_PRESETS.length]!,
                lang: LANGS[count % LANGS.length]!,
              };
              expect(roundTrip(config)).toEqual(config);
              count++;
            }
    expect(count).toBe(5 * 3 * 5 * 4 * 3);
  });

  it.each(["", "A", "FOR ADAM 2026", "  leading space", "trailing  ", "0123456789ABCDEF"])(
    "round-trips engraving %j exactly",
    (engraving) => {
      const config = { ...DEFAULT_WATCH_CONFIG, engraving };
      expect(roundTrip(config)).toEqual(config);
    },
  );

  it("is deterministic: same config, same string, fixed key order", () => {
    const config: WatchConfig = { ...DEFAULT_WATCH_CONFIG, caseMaterial: "platinum", engraving: "A B" };
    const a = encodeConfigToSearchParams(config);
    const b = encodeConfigToSearchParams({ ...config });
    expect(a).toBe(b);
    expect(a).toBe("case=platinum&bezel=tachymeter-ceramic&dial=obsidian-black&strap=alligator-black&hands=rhodium&engr=A+B&cam=hero&lang=en");
  });

  it("refuses to encode an invalid config", () => {
    expect(() => encodeConfigToSearchParams({ ...DEFAULT_WATCH_CONFIG, engraving: "<b>" })).toThrow();
  });
});
