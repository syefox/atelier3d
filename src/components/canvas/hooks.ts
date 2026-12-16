"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { PbrTarget } from "@/lib/materials";

interface Disposable {
  dispose(): void;
}

/**
 * Memoizes a GPU resource (geometry, texture, material, or a record of them) and disposes it
 * deterministically when deps change or the component unmounts.
 */
export function useDisposable<T>(factory: () => T, deps: React.DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(factory, deps);
  useEffect(() => () => disposeAll(value), [value]);
  return value;
}

export function disposeAll(value: unknown): void {
  if (!value) return;
  if (Array.isArray(value)) {
    value.forEach(disposeAll);
    return;
  }
  if (typeof (value as Disposable).dispose === "function") {
    (value as Disposable).dispose();
    return;
  }
  if (typeof value === "object") {
    Object.values(value as Record<string, unknown>).forEach(disposeAll);
  }
}

/** Frame-rate independent exponential damping factor. */
export function dampFactor(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * Math.min(dt, 0.1));
}

const tmpColor = new THREE.Color();

/**
 * Damps a MeshPhysicalMaterial toward a target every frame (no React re-render).
 * Targets live in a ref so changing them never re-creates the material.
 */
export function useDampedMaterial(
  material: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial,
  target: PbrTarget,
  lambda = 6,
): void {
  const targetRef = useRef(target);
  targetRef.current = target;
  const settled = useRef(false);
  useEffect(() => {
    settled.current = false;
  }, [target]);

  useFrame((_, dt) => {
    if (settled.current) return;
    const t = targetRef.current;
    const k = dampFactor(lambda, dt);
    tmpColor.set(t.color);
    material.color.lerp(tmpColor, k);
    material.metalness += (t.metalness - material.metalness) * k;
    material.roughness += (t.roughness - material.roughness) * k;
    material.normalScale.x += (t.normalScale - material.normalScale.x) * k;
    material.normalScale.y = material.normalScale.x;
    if (material instanceof THREE.MeshPhysicalMaterial) {
      material.clearcoat += (t.clearcoat - material.clearcoat) * k;
      material.clearcoatRoughness += (t.clearcoatRoughness - material.clearcoatRoughness) * k;
    }
    const remaining =
      Math.abs(material.color.r - tmpColor.r) +
      Math.abs(material.color.g - tmpColor.g) +
      Math.abs(material.color.b - tmpColor.b) +
      Math.abs(material.roughness - t.roughness) +
      Math.abs(material.metalness - t.metalness) +
      Math.abs(material.normalScale.x - t.normalScale) +
      (material instanceof THREE.MeshPhysicalMaterial ? Math.abs(material.clearcoat - t.clearcoat) : 0);
    if (remaining < 1e-3) {
      material.color.copy(tmpColor);
      material.roughness = t.roughness;
      material.metalness = t.metalness;
      material.normalScale.set(t.normalScale, t.normalScale);
      settled.current = true;
    }
  });
}

/** Damps a plain color (e.g. printed markings) toward a target. */
export function useDampedColor(color: THREE.Color, target: string, lambda = 6): void {
  const targetRef = useRef(new THREE.Color(target));
  useEffect(() => {
    targetRef.current.set(target);
  }, [target]);
  useFrame((_, dt) => {
    color.lerp(targetRef.current, dampFactor(lambda, dt));
  });
}

/** Creates a physical material initialized at its target (no transition on first paint). */
export function makePhysical(target: PbrTarget, extra: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: target.color,
    metalness: target.metalness,
    roughness: target.roughness,
    clearcoat: target.clearcoat,
    clearcoatRoughness: target.clearcoatRoughness,
    normalScale: new THREE.Vector2(target.normalScale, target.normalScale),
    ...extra,
  });
}
