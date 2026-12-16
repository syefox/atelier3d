"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { BezelStyle, StrapMaterial, WatchConfig } from "@/lib/config-schema";
import { createEngravingTexture, createSubdialScaleTexture } from "@/lib/procedural-textures";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import {
  CASEBACK_Z,
  DIAL_RADIUS,
  DIAL_Z,
  SUBDIAL_CENTERS,
  SUBDIAL_DEPTH,
  SUBDIAL_RADIUS,
  computeBezelGemMatrices,
  computeBraceletLayout,
  createBrilliantGeometry,
  computeIndexLayout,
  computeLugMatrices,
  createBezelGeometry,
  createCaseGeometry,
  createCasebackGeometry,
  createChronoHandGeometry,
  createCrownGeometry,
  createDialGeometry,
  createFlutedBezelGeometry,
  createHourHandGeometry,
  createIndexGeometry,
  createLugGeometry,
  createLumeGeometry,
  createMinuteHandGeometry,
  createRing,
  createStrapBandGeometry,
  createStrapCurve,
  createSubHandGeometry,
  createSubdialWallGeometry,
  createUnitLinkGeometry,
  latheZ,
  strapFrameAt,
} from "@/lib/watch-geometry";
import { CASE_SCALE, isLeather } from "@/lib/materials";
import { dampFactor, useDisposable } from "./hooks";
import { WatchMaterialsProvider, useWatchMaterials } from "./WatchMaterials";

/* ------------------------------------------------------------------------------------------ */
/* Instanced helper                                                                            */
/* ------------------------------------------------------------------------------------------ */

function Instances({
  geometry,
  material,
  matrices,
  castShadow = false,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: THREE.Matrix4[];
  castShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.count = matrices.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(1, matrices.length)]} castShadow={castShadow} />;
}

/* ------------------------------------------------------------------------------------------ */
/* Case                                                                                        */
/* ------------------------------------------------------------------------------------------ */

interface ChronoState {
  running: boolean;
  elapsed: number;
}

export function WatchCase({ engraving, chrono }: { engraving: string; chrono: React.RefObject<ChronoState> }) {
  const m = useWatchMaterials();
  const geo = useDisposable(
    () => ({
      case: createCaseGeometry(),
      caseback: createCasebackGeometry(),
      lug: createLugGeometry(),
      crown: createCrownGeometry(),
      tube: new THREE.CylinderGeometry(0.055, 0.055, 0.12, 24).rotateZ(Math.PI / 2),
      pusher: new THREE.CylinderGeometry(0.062, 0.062, 0.13, 32).rotateZ(Math.PI / 2),
      pusherStem: new THREE.CylinderGeometry(0.035, 0.035, 0.12, 16).rotateZ(Math.PI / 2),
      engravingPlane: new THREE.PlaneGeometry(0.9, 0.225),
    }),
    [],
  );
  const lugMatrices = useMemo(() => computeLugMatrices(), []);
  const engravingTexture = useDisposable(() => createEngravingTexture(engraving), [engraving]);
  const engravingMaterial = useDisposable(() => {
    const mat = m.engraved.clone();
    mat.alphaMap = engravingTexture;
    return mat;
  }, [m.engraved, engravingTexture]);

  const pushers = useRef<Array<THREE.Group | null>>([]);
  const press = useRef([0, 0]);
  useFrame((_, dt) => {
    pushers.current.forEach((g, i) => {
      if (!g) return;
      const p = press.current[i] ?? 0;
      press.current[i] = p + (0 - p) * dampFactor(10, dt);
      g.position.x = 1.02 + 0.1 - (press.current[i] ?? 0) * 0.04;
    });
  });

  const onPusher = (i: number) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    press.current[i] = 1;
    const state = chrono.current;
    if (!state) return;
    if (i === 0) state.running = !state.running;
    else if (!state.running) state.elapsed = 0;
  };

  return (
    <group>
      <mesh geometry={geo.case} material={m.caseMetal} />
      <mesh geometry={geo.caseback} material={m.caseMetal} />
      <mesh
        geometry={geo.engravingPlane}
        material={engravingMaterial}
        position={[0, -0.05, CASEBACK_Z - 0.002]}
        rotation={[0, Math.PI, 0]}
        visible={engraving.trim().length > 0}
      />
      <Instances geometry={geo.lug} material={m.caseMetal} matrices={lugMatrices} />
      {/* Crown at 3 o'clock */}
      <mesh geometry={geo.tube} material={m.caseMetal} position={[1.06, 0, -0.06]} />
      <mesh geometry={geo.crown} material={m.caseMetal} position={[1.17, 0, -0.06]} />
      {/* Chronograph pushers at 2 and 4 o'clock */}
      {[Math.PI / 6, -Math.PI / 6].map((angle, i) => (
        <group key={angle} rotation={[0, 0, angle]} position={[0, 0, -0.06]}>
          <mesh geometry={geo.pusherStem} material={m.caseMetal} position={[1.06, 0, 0]} />
          <group
            ref={(g) => {
              pushers.current[i] = g;
            }}
            position={[1.12, 0, 0]}
          >
            <mesh geometry={geo.pusher} material={m.caseMetal} onClick={onPusher(i)} />
          </group>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Bezel                                                                                       */
/* ------------------------------------------------------------------------------------------ */

export function WatchBezel({ style }: { style: BezelStyle }) {
  const m = useWatchMaterials();
  const gemMatrices = useMemo(() => computeBezelGemMatrices(), []);
  const geo = useDisposable(
    () => ({
      gem: createBrilliantGeometry(12),
      smooth: createBezelGeometry(),
      fluted: createFlutedBezelGeometry(),
      insert: createRing(0.862, 0.99, 0.2815, 128),
    }),
    [],
  );
  const insertMaterial = useDisposable(() => {
    const mat = m.ceramic.clone();
    return mat;
  }, [m.ceramic]);
  const scaleMaterial = useDisposable(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#efe7d6",
        map: m.textures.tachymeter,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [m.textures.tachymeter],
  );

  // Ceramic insert rises/sinks smoothly instead of popping.
  const insertGroup = useRef<THREE.Group>(null);
  const showInsert = style === "tachymeter-ceramic";
  useFrame((_, dt) => {
    const g = insertGroup.current;
    if (!g) return;
    const target = showInsert ? 1 : 0.0001;
    const s = g.scale.z + (target - g.scale.z) * dampFactor(8, dt);
    g.scale.set(1, 1, s);
    g.visible = s > 0.01;
  });

  return (
    <group>
      <mesh geometry={geo.smooth} material={m.caseMetal} visible={style !== "fluted-gold"} />
      <mesh geometry={geo.fluted} material={m.flutedGold} visible={style === "fluted-gold"} />
      {style === "gem-set" && <Instances geometry={geo.gem} material={m.diamond} matrices={gemMatrices} />}
      <group ref={insertGroup} scale={[1, 1, showInsert ? 1 : 0.0001]}>
        <mesh geometry={geo.insert} material={insertMaterial} />
        <mesh geometry={geo.insert} material={scaleMaterial} position={[0, 0, 0.0005]} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Dial                                                                                        */
/* ------------------------------------------------------------------------------------------ */

const SUBDIAL_NUMERALS = [
  ["60", "15", "30", "45"],
  ["30", "10", "20"],
  ["12", "3", "6", "9"],
];
const SUBDIAL_DIVISIONS = [60, 30, 12 * 5];

export function WatchDial({ tier }: { tier: ViewportTier }) {
  const m = useWatchMaterials();
  const geo = useDisposable(
    () => ({
      plate: createDialGeometry(),
      subdial: new THREE.CircleGeometry(SUBDIAL_RADIUS, 64).translate(0, 0, DIAL_Z - SUBDIAL_DEPTH),
      wall: createSubdialWallGeometry(),
      track: createRing(0.7, 0.835, DIAL_Z + 0.0008, 128),
      print: new THREE.PlaneGeometry(DIAL_RADIUS * 2, DIAL_RADIUS * 2).translate(0, 0, DIAL_Z + 0.0009),
      index: createIndexGeometry(),
      lume: createLumeGeometry(),
      rehaut: latheZ(
        [
          [0.845, DIAL_Z],
          [0.85, DIAL_Z + 0.07],
        ],
        128,
      ),
    }),
    [],
  );
  const scaleTextures = useDisposable(
    () => SUBDIAL_NUMERALS.map((numerals, i) => createSubdialScaleTexture(tier === "mobile" ? 128 : 256, SUBDIAL_DIVISIONS[i], numerals)),
    [tier],
  );
  const scaleMaterials = useDisposable(
    () =>
      scaleTextures.map((tex) => {
        const mat = m.print.clone();
        mat.map = tex;
        // Share the damped color instance so subdial printing follows the dial.
        mat.color = m.print.color;
        return mat;
      }),
    [scaleTextures, m.print],
  );
  const trackMaterial = useDisposable(() => {
    const mat = m.print.clone();
    mat.map = m.textures.minuteTrack;
    mat.color = m.print.color;
    return mat;
  }, [m.print, m.textures.minuteTrack]);
  const layout = useMemo(() => computeIndexLayout(), []);

  return (
    <group>
      <mesh geometry={geo.plate} material={m.dial} />
      <mesh geometry={geo.rehaut} material={m.dial} />
      <mesh geometry={geo.track} material={trackMaterial} />
      <mesh geometry={geo.print} material={m.print} />
      {SUBDIAL_CENTERS.map(([x, y], i) => (
        <group key={i} position={[x, y, 0]}>
          <mesh geometry={geo.subdial} material={m.subdial} />
          <mesh geometry={geo.wall} material={m.subdial} position={[0, 0, DIAL_Z - SUBDIAL_DEPTH / 2]} />
          <mesh geometry={geo.subdial} material={scaleMaterials[i]} position={[0, 0, 0.0006]} />
        </group>
      ))}
      <Instances geometry={geo.index} material={m.indices} matrices={layout.matrices} />
      <Instances geometry={geo.lume} material={m.lume} matrices={layout.lumeMatrices} />
    </group>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Hands                                                                                       */
/* ------------------------------------------------------------------------------------------ */

export function WatchHands({ chrono }: { chrono: React.RefObject<ChronoState> }) {
  const m = useWatchMaterials();
  const geo = useDisposable(
    () => ({
      hour: createHourHandGeometry(),
      minute: createMinuteHandGeometry(),
      chrono: createChronoHandGeometry(),
      sub: createSubHandGeometry(),
      cap: new THREE.CylinderGeometry(0.03, 0.03, 0.012, 32).rotateX(Math.PI / 2),
      subCap: new THREE.CylinderGeometry(0.014, 0.014, 0.008, 24).rotateX(Math.PI / 2),
    }),
    [],
  );
  const hour = useRef<THREE.Group>(null);
  const minute = useRef<THREE.Group>(null);
  const chronoHand = useRef<THREE.Group>(null);
  const subs = useRef<Array<THREE.Group | null>>([]);

  useFrame((_, dt) => {
    const now = new Date();
    // 8 beats per second sweep (28,800 vph), quantized like a real mechanical movement.
    const ms = Math.floor(now.getMilliseconds() / 125) * 125;
    const seconds = now.getSeconds() + ms / 1000;
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (now.getHours() % 12) + minutes / 60;
    const tau = Math.PI * 2;
    if (hour.current) hour.current.rotation.z = -(hours / 12) * tau;
    if (minute.current) minute.current.rotation.z = -(minutes / 60) * tau;
    const state = chrono.current;
    if (state?.running) state.elapsed += Math.min(dt, 0.1);
    const elapsed = state?.elapsed ?? 0;
    const chronoSeconds = Math.floor((elapsed % 60) * 8) / 8;
    if (chronoHand.current) chronoHand.current.rotation.z = -(chronoSeconds / 60) * tau;
    const [running, counter30, counter12] = subs.current;
    if (running) running.rotation.z = -(seconds / 60) * tau;
    if (counter30) counter30.rotation.z = -(((elapsed / 60) % 30) / 30) * tau;
    if (counter12) counter12.rotation.z = -(((elapsed / 3600) % 12) / 12) * tau;
  });

  return (
    <group>
      <group ref={hour} position={[0, 0, DIAL_Z + 0.03]}>
        <mesh geometry={geo.hour} material={m.hands} />
      </group>
      <group ref={minute} position={[0, 0, DIAL_Z + 0.042]}>
        <mesh geometry={geo.minute} material={m.hands} />
      </group>
      <group ref={chronoHand} position={[0, 0, DIAL_Z + 0.054]}>
        <mesh geometry={geo.chrono} material={m.hands} />
      </group>
      <mesh geometry={geo.cap} material={m.hands} position={[0, 0, DIAL_Z + 0.062]} />
      {SUBDIAL_CENTERS.map(([x, y], i) => (
        <group key={i} position={[x, y, DIAL_Z - SUBDIAL_DEPTH + 0.004]}>
          <group
            ref={(g) => {
              subs.current[i] = g;
            }}
          >
            <mesh geometry={geo.sub} material={m.hands} />
          </group>
          <mesh geometry={geo.subCap} material={m.hands} position={[0, 0, 0.006]} />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Crystal                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export function WatchCrystal() {
  const m = useWatchMaterials();
  const geometry = useDisposable(() => {
    const profile: Array<[number, number]> = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const r = 0.85 * (1 - i / steps);
      // Shallow box-domed sapphire.
      profile.push([r, 0.262 + 0.035 * Math.sqrt(1 - Math.pow(r / 0.85, 2))]);
    }
    return latheZ(profile, 96);
  }, []);
  return <mesh geometry={geometry} material={m.crystal} renderOrder={10} />;
}

/* ------------------------------------------------------------------------------------------ */
/* Strap / bracelet                                                                            */
/* ------------------------------------------------------------------------------------------ */

export function WatchStrap({ strap, engraving }: { strap: StrapMaterial; engraving: string }) {
  const m = useWatchMaterials();
  const curve = useMemo(() => createStrapCurve(), []);
  const geo = useDisposable(
    () => ({
      leather: createStrapBandGeometry(curve, 0.085),
      rubber: createStrapBandGeometry(curve, 0.11),
      link: createUnitLinkGeometry(),
      clasp: createUnitLinkGeometry(),
      engravingPlane: new THREE.PlaneGeometry(0.46, 0.115),
    }),
    [curve],
  );
  const bracelet = useMemo(() => computeBraceletLayout(curve), [curve]);
  const claspFrame = useMemo(() => {
    const f = strapFrameAt(curve, 0.5);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.binormal, f.tangent, f.outward));
    // Text reads correctly from outside the loop: rotate 180° about the outward axis.
    const textQ = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(f.binormal.clone().negate(), f.tangent.clone().negate(), f.outward),
    );
    return { f, q, textQ };
  }, [curve]);
  const engravingTexture = useDisposable(() => createEngravingTexture(engraving), [engraving]);
  const engravingMaterial = useDisposable(() => {
    const mat = m.engraved.clone();
    mat.alphaMap = engravingTexture;
    return mat;
  }, [m.engraved, engravingTexture]);

  const metal = strap === "oyster-metal";
  const band = metal ? null : isLeather(strap) ? geo.leather : geo.rubber;
  const claspOffset = metal ? 0.05 : 0.07;
  const claspPos = claspFrame.f.position.clone().addScaledVector(claspFrame.f.outward, claspOffset);
  const engravingPos = claspFrame.f.position.clone().addScaledVector(claspFrame.f.outward, claspOffset + 0.0265);

  return (
    <group>
      {band && <mesh geometry={band} material={m.strap} />}
      {metal && (
        <>
          <Instances geometry={geo.link} material={m.caseMetal} matrices={bracelet.center} />
          <Instances geometry={geo.link} material={m.caseMetal} matrices={bracelet.outer} />
        </>
      )}
      {/* Folding clasp cover (deployant on leather/rubber) */}
      <mesh
        geometry={geo.clasp}
        material={m.caseMetal}
        position={claspPos}
        quaternion={claspFrame.q}
        scale={[metal ? 0.74 : 0.56, 0.62, 0.05]}
      />
      <mesh
        geometry={geo.engravingPlane}
        material={engravingMaterial}
        position={engravingPos}
        quaternion={claspFrame.textQ}
        visible={engraving.trim().length > 0}
      />
    </group>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Assembly                                                                                    */
/* ------------------------------------------------------------------------------------------ */

export interface WatchModelProps {
  config: WatchConfig;
  tier: ViewportTier;
}

export function WatchModel({ config, tier }: WatchModelProps) {
  const chrono = useRef<ChronoState>({ running: false, elapsed: 0 });
  const sized = useRef<THREE.Group>(null);
  const targetScale = CASE_SCALE[config.caseSize];
  useFrame((_, dt) => {
    const g = sized.current;
    if (!g || Math.abs(g.scale.x - targetScale) < 1e-4) return;
    const s = g.scale.x + (targetScale - g.scale.x) * dampFactor(6, dt);
    g.scale.setScalar(s);
  });
  return (
    <WatchMaterialsProvider config={config} tier={tier}>
      <group ref={sized} scale={targetScale}>
        <WatchCase engraving={config.engraving} chrono={chrono} />
        <WatchBezel style={config.bezelStyle} />
        <WatchDial tier={tier} />
        <WatchHands chrono={chrono} />
        <WatchCrystal />
        <WatchStrap strap={config.strapMaterial} engraving={config.engraving} />
      </group>
    </WatchMaterialsProvider>
  );
}
