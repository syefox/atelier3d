"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RingConfig } from "@/lib/ring-schema";
import { RING_METAL_PBR, STONE_OPTICS } from "@/lib/materials";
import { createEngravingTexture } from "@/lib/procedural-textures";
import {
  BAND_WIDTH,
  computeHeadLayout,
  createBandGeometry,
  createBasketGeometry,
  createBezelRimGeometry,
  createProngGeometry,
  createStoneGeometry,
  innerRadius,
  type StonePlacement,
} from "@/lib/ring-geometry";
import { createBrilliantGeometry } from "@/lib/watch-geometry";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import { dampFactor, makePhysical, useDampedMaterial, useDisposable } from "../hooks";
import { createGemMaterial } from "../WatchMaterials";

function Instanced({ geometry, material, matrices }: { geometry: THREE.BufferGeometry; material: THREE.Material; matrices: THREE.Matrix4[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.count = matrices.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);
  // Re-create when capacity grows (halo/pavé counts vary with carat and size).
  return <instancedMesh key={matrices.length > 0 ? Math.ceil(matrices.length / 32) : 0} ref={ref} args={[geometry, material, Math.max(1, matrices.length)]} visible={matrices.length > 0} />;
}

function Stone({ placement, geometry, material }: { placement: StonePlacement; geometry: THREE.BufferGeometry; material: THREE.Material }) {
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={placement.position}
      quaternion={placement.quaternion}
      scale={placement.scale}
      renderOrder={5}
    />
  );
}

const tmpColor = new THREE.Color();

export function RingModel({ config, tier }: { config: RingConfig; tier: ViewportTier }) {
  /* ------------------------------ materials (created once per tier) ----------------------- */
  const mats = useDisposable(() => {
    const metal = makePhysical(RING_METAL_PBR[config.metal], { side: THREE.DoubleSide });
    // Coloured stones read best with transmission (depth of colour); a diamond in a dark studio
    // reads best as a high-IOR specular with iridescent fire, like the melee.
    const center = createGemMaterial(STONE_OPTICS[config.stone === "diamond" ? "sapphire" : config.stone].color, tier, 1.77);
    const melee = createGemMaterial("#ffffff", tier, 2.42, false);
    const diamond = createGemMaterial("#f4f8ff", tier, 2.42, false);
    const engraved = new THREE.MeshStandardMaterial({
      color: "#3a3127",
      metalness: 0.7,
      roughness: 0.5,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    return { metal, center, melee, diamond, engraved };
  }, [tier]);

  useDampedMaterial(mats.metal, RING_METAL_PBR[config.metal]);

  // Stone color/optics damp toward the selected gem.
  const optics = STONE_OPTICS[config.stone];
  useEffect(() => {
    mats.center.ior = optics.ior;
    if (tier === "desktop") {
      mats.center.dispersion = optics.dispersion;
      mats.center.attenuationDistance = optics.attenuation;
    }
  }, [mats.center, optics, tier]);
  useFrame((_, dt) => {
    if (config.stone === "diamond") return;
    tmpColor.set(optics.color);
    const k = dampFactor(6, dt);
    mats.center.color.lerp(tmpColor, k);
    if (tier === "desktop") mats.center.attenuationColor.lerp(tmpColor, k);
  });

  /* ------------------------------ geometry ------------------------------------------------ */
  const band = useDisposable(() => createBandGeometry(config.band, config.ringSize), [config.band, config.ringSize]);
  const stoneGeo = useDisposable(() => createStoneGeometry(config.shape), [config.shape]);
  const shared = useDisposable(() => ({ brilliant: createBrilliantGeometry(12), prong: createProngGeometry() }), []);
  const layout = useMemo(
    () => computeHeadLayout({ setting: config.setting, shape: config.shape, carat: config.carat, band: config.band, ringSize: config.ringSize }),
    [config.setting, config.shape, config.carat, config.band, config.ringSize],
  );
  const basketHeight = layout.center.position.y - layout.center.scale * 0.75 - layout.bandTop + 0.04;
  const basket = useDisposable(() => createBasketGeometry(layout.center.scale, Math.max(0.05, basketHeight)), [layout.center.scale, basketHeight]);
  const rim = useDisposable(() => createBezelRimGeometry(config.shape, layout.center.scale), [config.shape, layout.center.scale]);

  /* ------------------------------ engraving (inside the band) ----------------------------- */
  const R = innerRadius(config.ringSize);
  const engravingTexture = useDisposable(() => {
    const tex = createEngravingTexture(config.engraving, 1024, 64);
    tex.wrapS = THREE.RepeatWrapping;
    // Centre the text at the bottom of the band, readable from inside.
    tex.repeat.set(-3, 1);
    tex.offset.set(0.5, 0);
    return tex;
  }, [config.engraving]);
  const engravingGeo = useDisposable(() => {
    const g = new THREE.CylinderGeometry(R - 0.004, R - 0.004, BAND_WIDTH * 0.55, 96, 1, true);
    g.rotateX(Math.PI / 2);
    return g;
  }, [R]);
  const engravingMat = useDisposable(() => {
    const m = mats.engraved.clone();
    m.alphaMap = engravingTexture;
    return m;
  }, [mats.engraved, engravingTexture]);

  // Gentle presentation turntable that stops once the user interacts (handled by OrbitControls damping).
  const group = useRef<THREE.Group>(null);

  return (
    <group ref={group}>
      <mesh geometry={band} material={mats.metal} />
      {config.engraving.trim().length > 0 && <mesh geometry={engravingGeo} material={engravingMat} />}

      {config.setting === "bezel-set" ? (
        <mesh geometry={rim} material={mats.metal} position={layout.center.position} />
      ) : (
        <mesh geometry={basket} material={mats.metal} position={[0, layout.bandTop + basketHeight / 2 - 0.02, 0]} />
      )}

      <Stone placement={layout.center} geometry={stoneGeo} material={config.stone === "diamond" ? mats.diamond : mats.center} />
      {layout.sides.map((s, i) => (
        <Stone key={i} placement={s} geometry={shared.brilliant} material={mats.melee} />
      ))}
      <Instanced geometry={shared.brilliant} material={mats.melee} matrices={layout.melee} />
      <Instanced geometry={shared.prong} material={mats.metal} matrices={layout.prongs} />
    </group>
  );
}
