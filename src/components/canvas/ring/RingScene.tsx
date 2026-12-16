"use client";

import { useCallback } from "react";
import * as THREE from "three";
import type { RingConfig } from "@/lib/ring-schema";
import { RING_CAMERA_POSES } from "@/lib/camera-presets";
import { BAND_THICKNESS, innerRadius } from "@/lib/ring-geometry";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import { StudioStage, framePose, type SceneInsets } from "../StudioStage";
import { RingModel } from "./RingModel";

const RING_CENTER = new THREE.Vector3(0, 0.4, 0);

export interface RingSceneProps {
  config: RingConfig;
  tier: ViewportTier;
  insets: SceneInsets;
  presetNonce?: number;
}

export function RingScene({ config, tier, insets, presetNonce = 0 }: RingSceneProps) {
  const preset = config.cameraPreset;
  const frame = useCallback(
    (aspect: number) => framePose(RING_CAMERA_POSES[preset], aspect, RING_CENTER, preset === "hero"),
    [preset],
  );
  return (
    <StudioStage
      tier={tier}
      insets={insets}
      rtl={config.lang === "ar"}
      presetKey={preset}
      presetNonce={presetNonce}
      frame={frame}
      shadowPosition={[0, -(innerRadius(config.ringSize) + BAND_THICKNESS) - 0.004, 0]}
      shadowScale={5}
      minDistance={0.6}
      maxDistance={12}
      testId="ring-canvas"
    >
      <RingModel config={config} tier={tier} />
    </StudioStage>
  );
}

export default RingScene;
