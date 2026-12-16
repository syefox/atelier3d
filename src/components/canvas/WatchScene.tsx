"use client";

import { useCallback } from "react";
import * as THREE from "three";
import type { WatchConfig } from "@/lib/config-schema";
import { CAMERA_POSES } from "@/lib/camera-presets";
import type { ViewportTier } from "@/lib/use-viewport-tier";
import { StudioStage, framePose, type SceneInsets } from "./StudioStage";
import { WatchModel } from "./WatchModel";

export type { SceneInsets } from "./StudioStage";

export interface WatchSceneProps {
  config: WatchConfig;
  tier: ViewportTier;
  insets: SceneInsets;
  /** Bumps when the user re-selects the current preset, to re-run the transition. */
  presetNonce?: number;
  fx?: boolean;
}

const CASE_CENTER = new THREE.Vector3(0, 0.1, 0);

export function WatchScene({ config, tier, insets, presetNonce = 0, fx = true }: WatchSceneProps) {
  const preset = config.cameraPreset;
  const frame = useCallback(
    (aspect: number) => framePose(CAMERA_POSES[preset], aspect, CASE_CENTER, preset !== "clasp"),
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
      shadowPosition={[0, -1.6, -0.9]}
      fx={fx}
      testId="watch-canvas"
    >
      <group position={[0, 0.1, 0]}>
        <WatchModel config={config} tier={tier} />
      </group>
    </StudioStage>
  );
}

export default WatchScene;
