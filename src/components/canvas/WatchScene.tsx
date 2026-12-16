"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import type { CameraPreset, WatchConfig } from "@/lib/config-schema";
import { CAMERA_POSES, distanceScaleForAspect, targetBlendForAspect } from "@/lib/camera-presets";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import { TelemetryProbe } from "../TelemetryBadge";
import { dampFactor } from "./hooks";
import { WatchModel } from "./WatchModel";

/** The subset of drei's OrbitControls we drive (avoids a direct three-stdlib dependency). */
interface ControlsLike {
  target: THREE.Vector3;
  update(): void;
  addEventListener(type: "start", listener: () => void): void;
  removeEventListener(type: "start", listener: () => void): void;
}

export interface SceneInsets {
  /** Pixels covered by UI on the inline-end side (desktop panel). */
  right: number;
  /** Pixels covered by UI at the bottom (mobile drawer). */
  bottom: number;
}

export interface WatchSceneProps {
  config: WatchConfig;
  tier: ViewportTier;
  insets: SceneInsets;
  /** Bumps when the user re-selects the current preset, to re-run the transition. */
  presetNonce?: number;
  fx?: boolean;
}

/* ------------------------------------------------------------------------------------------ */

const CASE_CENTER = new THREE.Vector3(0, 0.1, 0);

/** Preset pose adapted to the viewport aspect (portrait: closer target, longer distance). */
function framedPose(preset: CameraPreset, aspect: number) {
  const pose = CAMERA_POSES[preset];
  const target = new THREE.Vector3(...pose.target);
  const offset = new THREE.Vector3(...pose.position).sub(target).multiplyScalar(distanceScaleForAspect(aspect));
  target.lerp(CASE_CENTER, preset === "clasp" ? 0 : targetBlendForAspect(aspect));
  return { target, position: target.clone().add(offset) };
}

function initialAspect() {
  return typeof window === "undefined" ? 1.6 : window.innerWidth / Math.max(1, window.innerHeight);
}

/**
 * Damped camera transitions between presets. Writes only to the camera and controls objects
 * (no React state) and yields to the user the moment OrbitControls reports a drag/zoom.
 */
function CameraRig({ preset, nonce }: { preset: CameraPreset; nonce: number }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const size = useThree((s) => s.size);
  const animating = useRef(true);
  const goalPos = useRef(new THREE.Vector3());
  const goalTarget = useRef(new THREE.Vector3());

  useEffect(() => {
    const { position, target } = framedPose(preset, size.width / Math.max(1, size.height));
    goalTarget.current.copy(target);
    goalPos.current.copy(position);
    animating.current = true;
  }, [preset, nonce, size.width, size.height]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      animating.current = false;
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame((_, dt) => {
    if (!animating.current || !controls) return;
    const k = dampFactor(3.2, dt);
    camera.position.lerp(goalPos.current, k);
    controls.target.lerp(goalTarget.current, k);
    controls.update();
    if (camera.position.distanceToSquared(goalPos.current) < 1e-6 && controls.target.distanceToSquared(goalTarget.current) < 1e-6) {
      animating.current = false;
    }
  });
  return null;
}

/**
 * Keeps the watch centered in the part of the canvas not covered by UI by shifting the
 * projection center (setViewOffset). The 3D world itself is never mirrored or moved,
 * so RTL layouts only change which side the panel lives on.
 */
function ViewportFraming({ insets, rtl }: { insets: SceneInsets; rtl: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const key = useRef("");
  useFrame(() => {
    const k = `${size.width}x${size.height}:${insets.right}:${insets.bottom}:${rtl}`;
    if (k === key.current) return;
    key.current = k;
    const fullW = size.width + insets.right;
    const fullH = size.height + insets.bottom;
    if (insets.right === 0 && insets.bottom === 0) {
      camera.clearViewOffset();
      camera.aspect = size.width / size.height;
    } else {
      camera.aspect = fullW / fullH;
      // LTR: panel on the right → view the left part of a wider virtual frame. RTL: mirrored.
      camera.setViewOffset(fullW, fullH, rtl ? 0 : insets.right, insets.bottom, size.width, size.height);
    }
    camera.updateProjectionMatrix();
  }, -50);
  return null;
}

function StudioEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#050505"]} />
      {/* Overhead softbox */}
      <Lightformer form="rect" intensity={3} color="#fff7ea" position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
      {/* Long strip lights give the case its crisp edge highlights */}
      <Lightformer form="rect" intensity={4} color="#ffffff" position={[-5, 1, 1]} rotation-y={Math.PI / 2} scale={[10, 0.6, 1]} />
      <Lightformer form="rect" intensity={2.5} color="#ffe9c7" position={[5, 0.5, -1]} rotation-y={-Math.PI / 2} scale={[10, 0.8, 1]} />
      <Lightformer form="rect" intensity={1.6} color="#ffffff" position={[0, 1, 6]} scale={[6, 2, 1]} />
      <Lightformer form="ring" intensity={2} color="#ffd9a8" position={[2, 3, -5]} scale={2.5} />
      <Lightformer form="rect" intensity={0.35} color="#d8d2c8" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[8, 8, 1]} />
    </Environment>
  );
}


export function WatchScene({ config, tier, insets, presetNonce = 0, fx = true }: WatchSceneProps) {
  const [dpr, setDpr] = useState<number | [number, number]>([1, 2]);
  // First frame = the configured preset, so shared links open on the right view.
  const [initialPose] = useState(() => framedPose(config.cameraPreset, initialAspect()));
  const mobile = tier === "mobile";
  const rtl = config.lang === "ar";
  const useFx = fx && !mobile;

  return (
    <Canvas
      dpr={dpr}
      camera={{ position: initialPose.position.toArray(), fov: 30, near: 0.1, far: 50 }}
      gl={{
        antialias: !useFx,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      data-testid="watch-canvas"
    >
      <color attach="background" args={["#0b0a09"]} />
      <fog attach="fog" args={["#0b0a09", 9, 18]} />
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr([1, 2])} flipflops={3} />
      <TelemetryProbe tier={tier} />
      <ViewportFraming insets={insets} rtl={rtl} />
      <Suspense fallback={null}>
        <StudioEnvironment />
      </Suspense>
      <group position={[0, 0.1, 0]}>
        <WatchModel config={config} tier={tier} />
      </group>
      <ContactShadows
        position={[0, -1.6, -0.9]}
        scale={7}
        far={2.5}
        blur={2.6}
        opacity={0.6}
        resolution={mobile ? 256 : 512}
        color="#000000"
      />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={1.1}
        maxDistance={20}
        target={initialPose.target.toArray()}
      />
      <CameraRig preset={config.cameraPreset} nonce={presetNonce} />
      {useFx && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={0.95} intensity={0.35} />
          <Vignette offset={0.28} darkness={0.55} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

export default WatchScene;
