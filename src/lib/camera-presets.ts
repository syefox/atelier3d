import type { CameraPreset } from "./config-schema";
import type { RingCameraPreset } from "./ring-schema";

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_POSES: Record<CameraPreset, CameraPose> = {
  hero: { position: [3.6, 1.7, 5.6], target: [0, -0.1, -0.75] },
  "dial-macro": { position: [0.6, 0.4, 3.1], target: [0, 0, 0.1] },
  "side-profile": { position: [5.6, 0.5, -0.75], target: [0, -0.05, -0.85] },
  clasp: { position: [2.7, -1.25, -7.6], target: [0, -0.05, -1.45] },
};

/**
 * Portrait viewports need the camera further back to keep the watch in frame.
 * Returns a distance multiplier ≥ 1.
 */
/**
 * In portrait the orbit target is pulled toward the case so the off-axis hero angle
 * does not push the dial out of a narrow frame.
 */
export function targetBlendForAspect(aspect: number): number {
  if (!Number.isFinite(aspect) || aspect >= 1) return 0;
  return Math.min(0.7, (1 - aspect) * 1.2);
}

export function distanceScaleForAspect(aspect: number): number {
  if (!Number.isFinite(aspect) || aspect >= 1) return 1;
  return Math.min(2.6, Math.pow(1 / Math.max(aspect, 0.3), 1.1));
}

/** Ring presets (ring axis = Z, head up). */
export const RING_CAMERA_POSES: Record<RingCameraPreset, CameraPose> = {
  hero: { position: [3.9, 2.1, 5.7], target: [0, 0.62, 0] },
  "top-down": { position: [0.5, 5.4, 1.6], target: [0, 0.9, 0] },
  profile: { position: [6.2, 0.9, 0.02], target: [0, 0.35, 0] },
  macro: { position: [1.1, 2.3, 1.9], target: [0, 1.2, 0] },
};
