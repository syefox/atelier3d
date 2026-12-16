import { describe, expect, it } from "vitest";
import {
  DEFAULT_WATCH_CONFIG,
  WatchConfigPatchSchema,
  WatchConfigSchema,
  applyPatch,
  decodeConfigFromSearchParams,
  getDefaultConfig,
  searchParamsFromRecord,
} from "@/lib/config-schema";

describe("WatchConfigSchema", () => {
  it("fills every field with its default when given an empty object", () => {
    expect(WatchConfigSchema.parse({})).toEqual(DEFAULT_WATCH_CONFIG);
  });

  it("accepts a fully specified valid configuration", () => {
    const config = {
      caseMaterial: "platinum",
      caseSize: "44mm",
      bezelStyle: "fluted-gold",
      dialColor: "midnight-blue",
      dialFinish: "clous-de-paris",
      strapMaterial: "oyster-metal",
      handFinish: "blued-steel",
      engraving: "Happy 40th",
      cameraPreset: "clasp",
      lang: "ar",
    };
    expect(WatchConfigSchema.parse(config)).toEqual(config);
  });

  it.each([
    ["caseMaterial", "unobtainium"],
    ["bezelStyle", "diamond"],
    ["dialColor", "hot-pink"],
    ["strapMaterial", "velcro"],
    ["handFinish", "neon"],
    ["cameraPreset", "top-down"],
    ["lang", "fr"],
  ])("rejects an unknown %s value", (key, value) => {
    expect(WatchConfigSchema.safeParse({ [key]: value }).success).toBe(false);
  });

  it("rejects unknown keys (strict)", () => {
    expect(WatchConfigSchema.safeParse({ diamonds: true }).success).toBe(false);
  });

  describe("engraving", () => {
    it("allows up to 16 alphanumeric characters and spaces", () => {
      expect(WatchConfigSchema.safeParse({ engraving: "ABCDEFGHIJ 12345" }).success).toBe(true);
      expect(WatchConfigSchema.safeParse({ engraving: "" }).success).toBe(true);
    });
    it("rejects more than 16 characters", () => {
      expect(WatchConfigSchema.safeParse({ engraving: "ABCDEFGHIJKLMNOPQ" }).success).toBe(false);
    });
    it.each(["<script>", "a&b", "émile", "تيست", "line\nbreak", "100%"])("rejects %j", (engraving) => {
      expect(WatchConfigSchema.safeParse({ engraving }).success).toBe(false);
    });
  });
});

describe("WatchConfigPatchSchema", () => {
  it("accepts an empty patch and partial patches without injecting defaults", () => {
    expect(WatchConfigPatchSchema.parse({})).toEqual({});
    expect(WatchConfigPatchSchema.parse({ dialColor: "emerald-green" })).toEqual({ dialColor: "emerald-green" });
  });
  it("rejects invalid values and unknown keys", () => {
    expect(WatchConfigPatchSchema.safeParse({ dialColor: "purple" }).success).toBe(false);
    expect(WatchConfigPatchSchema.safeParse({ sceneGraph: { rotate: 1 } }).success).toBe(false);
  });
  it("applyPatch merges only provided keys", () => {
    const next = applyPatch(getDefaultConfig(), { caseMaterial: "18k-rose-gold" });
    expect(next).toEqual({ ...DEFAULT_WATCH_CONFIG, caseMaterial: "18k-rose-gold" });
  });
});

describe("decodeConfigFromSearchParams (tampered / invalid input)", () => {
  it("returns defaults for an empty query", () => {
    expect(decodeConfigFromSearchParams(new URLSearchParams())).toEqual(DEFAULT_WATCH_CONFIG);
  });

  it("falls back per field, keeping valid neighbours", () => {
    const params = new URLSearchParams("case=platinum&dial=not-a-color&strap=oyster-metal&lang=xx");
    expect(decodeConfigFromSearchParams(params)).toEqual({
      ...DEFAULT_WATCH_CONFIG,
      caseMaterial: "platinum",
      strapMaterial: "oyster-metal",
    });
  });

  it("drops an over-long or unsafe engraving", () => {
    expect(decodeConfigFromSearchParams(new URLSearchParams("engr=" + "A".repeat(40))).engraving).toBe("");
    expect(decodeConfigFromSearchParams(new URLSearchParams("engr=%3Cimg%20src%3Dx%3E")).engraving).toBe("");
  });

  it("ignores unknown params and prototype-pollution attempts", () => {
    const params = new URLSearchParams("__proto__=x&constructor=y&foo=bar&case=matte-titanium");
    const config = decodeConfigFromSearchParams(params);
    expect(config.caseMaterial).toBe("matte-titanium");
    expect(Object.keys(config).sort()).toEqual(Object.keys(DEFAULT_WATCH_CONFIG).sort());
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it("never throws on garbage input", () => {
    const garbage = ["%E0%A4%A", "case", "&&&===", "case=%00", "cam=" + "x".repeat(10_000)];
    for (const q of garbage) {
      expect(() => decodeConfigFromSearchParams(new URLSearchParams(q))).not.toThrow();
    }
    const throwingParams = { get: () => { throw new Error("boom"); } };
    expect(decodeConfigFromSearchParams(throwingParams)).toEqual(DEFAULT_WATCH_CONFIG);
  });

  it("uses the first value when a param repeats (server record helper)", () => {
    const params = searchParamsFromRecord({ case: ["platinum", "18k-rose-gold"], dial: undefined });
    expect(decodeConfigFromSearchParams(params).caseMaterial).toBe("platinum");
  });
});
