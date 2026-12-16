"use client";

import { createContext, useContext } from "react";
import * as THREE from "three";
import type { WatchConfig } from "@/lib/config-schema";
import { CASE_PBR, CERAMIC_INSERT_PBR, DIAL_PBR, FLUTED_GOLD_PBR, HAND_PBR, INDEX_PBR, STRAP_PBR } from "@/lib/materials";
import {
  createBrushedMetalMaps,
  createDialPrintTexture,
  createGuillocheNormal,
  createLeatherMaps,
  createMinuteTrackTexture,
  createSunburstNormal,
  createTachymeterTexture,
} from "@/lib/procedural-textures";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import { makePhysical, useDampedColor, useDampedMaterial, useDisposable } from "./hooks";

/**
 * Shared materials for the whole watch. One instance per role keeps shader programs and
 * per-frame damping work constant regardless of how many meshes use them.
 */
export interface WatchMaterialSet {
  caseMetal: THREE.MeshPhysicalMaterial;
  flutedGold: THREE.MeshPhysicalMaterial;
  ceramic: THREE.MeshPhysicalMaterial;
  dial: THREE.MeshPhysicalMaterial;
  subdial: THREE.MeshPhysicalMaterial;
  print: THREE.MeshBasicMaterial;
  hands: THREE.MeshPhysicalMaterial;
  indices: THREE.MeshPhysicalMaterial;
  lume: THREE.MeshStandardMaterial;
  strap: THREE.MeshPhysicalMaterial;
  crystal: THREE.MeshPhysicalMaterial;
  engraved: THREE.MeshStandardMaterial;
  textures: {
    tachymeter: THREE.Texture;
    minuteTrack: THREE.Texture;
    dialPrint: THREE.Texture;
  };
}

const WatchMaterialsContext = createContext<WatchMaterialSet | null>(null);

export function useWatchMaterials(): WatchMaterialSet {
  const ctx = useContext(WatchMaterialsContext);
  if (!ctx) throw new Error("useWatchMaterials must be used inside <WatchMaterialsProvider>");
  return ctx;
}

function createMaterialSet(config: WatchConfig, tier: ViewportTier) {
  const brushed = createBrushedMetalMaps(tier === "mobile" ? 128 : 256);
  brushed.normal.repeat.set(6, 1);
  brushed.roughness.repeat.set(6, 1);
  const leather = createLeatherMaps(tier === "mobile" ? 128 : 256, tier === "mobile" ? 256 : 512);
  leather.normal.repeat.set(1, 1);
  const sunburst = createSunburstNormal(512);
  const guilloche = createGuillocheNormal(256);
  const tachymeter = createTachymeterTexture(tier === "mobile" ? 512 : 1024);
  const minuteTrack = createMinuteTrackTexture(tier === "mobile" ? 512 : 1024);
  const dialPrint = createDialPrintTexture(tier === "mobile" ? 512 : 1024);

  const dialTarget = DIAL_PBR[config.dialColor];
  const caseTarget = CASE_PBR[config.caseMaterial];

  const materials = {
    caseMetal: makePhysical(caseTarget, { normalMap: brushed.normal, roughnessMap: brushed.roughness }),
    flutedGold: makePhysical(FLUTED_GOLD_PBR),
    ceramic: makePhysical(CERAMIC_INSERT_PBR),
    dial: makePhysical(dialTarget, { normalMap: sunburst }),
    subdial: makePhysical({ ...dialTarget, color: dialTarget.subdial }, { normalMap: guilloche, side: THREE.DoubleSide }),
    print: new THREE.MeshBasicMaterial({
      color: dialTarget.print,
      map: dialPrint,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    hands: makePhysical(HAND_PBR[config.handFinish]),
    indices: makePhysical(INDEX_PBR[config.handFinish]),
    lume: new THREE.MeshStandardMaterial({ color: "#eef3e4", emissive: "#9fb89a", emissiveIntensity: 0.12, roughness: 0.6 }),
    strap: makePhysical(STRAP_PBR[config.strapMaterial], {
      normalMap: leather.normal,
      roughnessMap: leather.roughness,
    }),
    crystal:
      tier === "mobile"
        ? new THREE.MeshPhysicalMaterial({
            color: "#ffffff",
            metalness: 0,
            roughness: 0.02,
            transparent: true,
            opacity: 0.12,
            clearcoat: 1,
            clearcoatRoughness: 0,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: "#ffffff",
            metalness: 0,
            roughness: 0.02,
            transmission: 1,
            thickness: 0.06,
            ior: 1.77, // sapphire
            clearcoat: 1,
            clearcoatRoughness: 0,
            attenuationColor: new THREE.Color("#eaf2ff"),
            attenuationDistance: 2,
            specularIntensity: 1,
            transparent: true,
            depthWrite: false,
          }),
    engraved: new THREE.MeshStandardMaterial({
      color: "#1d1d1f",
      metalness: 0.6,
      roughness: 0.55,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  };
  const textures = { brushed, leather, sunburst, guilloche, tachymeter, minuteTrack, dialPrint };
  return { materials, textures };
}

export function WatchMaterialsProvider({
  config,
  tier,
  children,
}: {
  config: WatchConfig;
  tier: ViewportTier;
  children: React.ReactNode;
}) {
  // Created once per tier; config changes are applied by damping, never by re-creation.
  const bundle = useDisposable(() => createMaterialSet(config, tier), [tier]);
  const { materials } = bundle;

  const dialTarget = DIAL_PBR[config.dialColor];
  useDampedMaterial(materials.caseMetal, CASE_PBR[config.caseMaterial]);
  useDampedMaterial(materials.dial, dialTarget);
  useDampedMaterial(materials.subdial, subdialTargetCache(config.dialColor));
  useDampedColor(materials.print.color, dialTarget.print);
  useDampedMaterial(materials.hands, HAND_PBR[config.handFinish]);
  useDampedMaterial(materials.indices, INDEX_PBR[config.handFinish]);
  useDampedMaterial(materials.strap, STRAP_PBR[config.strapMaterial]);

  const value: WatchMaterialSet = {
    ...materials,
    textures: {
      tachymeter: bundle.textures.tachymeter,
      minuteTrack: bundle.textures.minuteTrack,
      dialPrint: bundle.textures.dialPrint,
    },
  };
  return <WatchMaterialsContext.Provider value={value}>{children}</WatchMaterialsContext.Provider>;
}

const subdialTargets = new Map<string, ReturnType<typeof makeSubdialTarget>>();
function makeSubdialTarget(color: WatchConfig["dialColor"]) {
  const d = DIAL_PBR[color];
  return { ...d, color: d.subdial, normalScale: 0.6 };
}
/** Stable object identity per dial color so the damping hook only restarts on real changes. */
function subdialTargetCache(color: WatchConfig["dialColor"]) {
  let t = subdialTargets.get(color);
  if (!t) {
    t = makeSubdialTarget(color);
    subdialTargets.set(color, t);
  }
  return t;
}
