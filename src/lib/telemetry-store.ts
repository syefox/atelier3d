/**
 * Tiny external store bridging the render loop (writes ~4x/second) and the DOM HUD.
 * The render loop never calls React setState; the HUD subscribes via useSyncExternalStore.
 */
export interface TelemetrySnapshot {
  fps: number;
  frameMs: number;
  calls: number;
  triangles: number;
  readyMs: number | null;
  dpr: number;
  tier: "mobile" | "desktop";
}

type Listener = () => void;

let snapshot: TelemetrySnapshot = {
  fps: 0,
  frameMs: 0,
  calls: 0,
  triangles: 0,
  readyMs: null,
  dpr: 1,
  tier: "desktop",
};
const listeners = new Set<Listener>();

export const telemetryStore = {
  get: (): TelemetrySnapshot => snapshot,
  set(partial: Partial<TelemetrySnapshot>) {
    snapshot = { ...snapshot, ...partial };
    listeners.forEach((l) => l());
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** Rolling average over the last N frame deltas (seconds). Pure, unit-testable. */
export class RollingAverage {
  private readonly samples: Float32Array;
  private index = 0;
  private count = 0;
  private sum = 0;

  constructor(size = 60) {
    this.samples = new Float32Array(size);
  }

  push(value: number): number {
    const old = this.samples[this.index] ?? 0;
    if (this.count === this.samples.length) this.sum -= old;
    else this.count++;
    this.samples[this.index] = value;
    this.sum += value;
    this.index = (this.index + 1) % this.samples.length;
    return this.average;
  }

  get average(): number {
    return this.count === 0 ? 0 : this.sum / this.count;
  }
}
