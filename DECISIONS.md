# Architectural decisions

Eight tradeoffs that shape `atelier3d`. Each entry records the context, what we chose, what we gave up, and how to revisit it.

---

## 1. Procedural PBR + `InstancedMesh` geometry vs. external Draco `.glb` assets

**Context.** A configurator lives or dies on first impression. Asset pipelines (`.glb` + Draco + KTX2 + HDR) add 2–15 MB of downloads, CDN configuration, decoder WASM, and a long tail of failure modes: 404s after a deploy, CORS on a new domain, mismatched texture paths, a decoder that fails on an old Safari.

**Decision.** Every part is generated in code (`src/lib/watch-geometry.ts`): a lathed case and caseback, lathed or fluted (vertex-displaced) bezel, `ShapeGeometry` dial plate with real recessed subdial apertures, extruded hands, an `ExtrudeGeometry` lug instanced 4× (cyclic axis permutation plus a 180° rotation, so there is no mirroring or winding flip), applied indices and lume plots as two `InstancedMesh`es, and the bracelet as two `InstancedMesh`es laid out along a Catmull-Rom wrist curve. Surface detail (brushed grain, alligator scales, sunburst, guilloché, tachymeter and dial printing) comes from seeded canvas textures (`src/lib/procedural-textures.ts`).

**Gains.** Zero network requests for 3D content, so nothing can 404. Deterministic output: the same seed gives the same pixels on every load. Draw calls stay flat as detail grows (36 bracelet rows are 2 draw calls). Option changes swap visibility or material parameters and never reload anything.

**Costs.** No organic sculpting. Anything that is not a lathe, an extrusion, a sweep or an instance (a skull bezel, a hand-engraved movement) would need an authored asset. Geometry code needs more engineering review than an artist-exported file.

**Revisit when** the catalogue needs sculpted or photogrammetric pieces. The material and damping layer is asset-agnostic, so a `.glb` sub-component can sit next to the procedural ones.

---

## 2. Stateless URL query serialization vs. database-backed short links

**Context.** Share links must work for years, survive deploys, and cost nothing to serve.

**Decision.** The full configuration is the URL (`?case=…&bezel=…&dial=…&strap=…&hands=…&engr=…&cam=…&lang=…`). `encodeConfigToSearchParams` writes every key in a fixed order, so the same config always gives the same string. `decodeConfigFromSearchParams` validates **each field independently** against its Zod schema: one tampered value falls back to its default while the valid neighbours survive. It never throws. The server page decodes the same params, so the first paint already has the right prices, labels and RTL direction.

**Gains.** No database, no write path, no PII, no link rot, CDN-cacheable, and inspectable by humans and by the AI layer. Every field is written explicitly, including defaults, so changing a house default later never changes what an old link means.

**Costs.** Long-ish URLs (about 150 chars). No analytics on opens. No way to revoke a link. Engraving text is visible in the URL.

**Revisit when** we need private engravings, revocation, or attribution. Add an optional `/s/{id}` short-link table that stores the *same* encoded string, so the decoder stays the single source of truth.

---

## 3. `useFrame` material and camera damping vs. React state re-renders in the render loop

**Context.** Smooth transitions tempt you to animate React state (`useSpring`, `setState` per frame). At 60–120 Hz that re-renders the tree, allocates props and reconciles Three objects every frame.

**Decision.** React owns *what* the target is. `useFrame` owns *how we get there*. Materials are created once per role (`WatchMaterials.tsx`, shared by every mesh that uses them). `useDampedMaterial` exponentially damps color, metalness, roughness, clearcoat and normal scale toward a target held in a ref, and goes idle once settled. `CameraRig` damps `camera.position` and `controls.target` toward the preset pose, and stops the moment OrbitControls emits `start`, so the user always wins. The telemetry probe writes to an external store at 4 Hz and never calls `setState` per frame.

**Gains.** Zero React renders during transitions. Frame-rate-independent easing (`1 - e^{-λ·dt}`, with `dt` clamped). Settled materials cost nothing.

**Costs.** Imperative code inside components, and mutation that React DevTools cannot see. Transitions are not declarative or sequenceable the way a spring library is.

---

## 4. DPR clamping `[1, 2]` + `Lightformer` environment vs. postprocessing bloom/DOF on mobile GPUs

**Context.** Mobile GPUs are fill-rate bound. A DPR-3 phone renders 9× the pixels of DPR 1. Full-screen passes (bloom mip chains, DOF, SSAO) multiply that cost.

**Decision.** `dpr={[1, 2]}`, with drei's `PerformanceMonitor` dropping to DPR 1 on sustained decline. Reflections come from an `Environment` built from `Lightformer` softboxes and strips, rendered **once** (`frames={1}`) into a 256² cube map. That gives crisp, jewelry-style highlights with no HDR download. Postprocessing (`EffectComposer` with high-threshold bloom and a vignette) runs **only on the desktop tier**. On mobile the sapphire crystal also drops physical transmission (an extra scene pass) for a clearcoated transparent shell, and procedural textures are generated at half resolution.

**Gains.** Predictable mobile frame time, no network HDR, and reflections that read as "studio" rather than "outdoors".

**Costs.** No depth of field on mobile. Lightformer reflections are less rich than a captured HDRI. Two render paths to keep visually consistent.

---

## 5. Schema-constrained LLM patch diffs (`Partial<WatchConfig>`) vs. arbitrary scene-graph mutation

**Context.** "Let the AI control the 3D scene" can mean anything from emitting JSON to running generated code against the scene graph.

**Decision.** The model may only return a `WatchConfigPatchSchema` object: a strict `.partial()` of the canonical schema with enum values only and unknown keys rejected. The route validates the patch, applies it to `currentConfig`, prices it with the same `calculatePrice`, and enforces the budget deterministically on the server (`enforceBudget` downgrades fields the user did not ask for, cheapest-saving-first, until the total fits). If no key is configured, or the LLM is unreachable or returns invalid output, a rule-based bilingual parser produces the same patch shape.

**Gains.** The model cannot invent a material, inject markup into the engraving, or touch the scene, camera internals or prices. Every AI result is also a valid URL. Budgets are a guarantee, not a hope. The UI path for AI patches and click patches is literally the same function (`applyPatch`).

**Costs.** The copilot cannot express anything the schema cannot ("make the lugs thinner"). New options need schema, price table, i18n and parser updates together. That is intentional.

---

## 6. Bilingual RTL/LTR layout mirroring without flipping 3D world coordinates

**Context.** Arabic needs `dir="rtl"`. Mirroring a product render would put the crown on the wrong side, which is a different (left-handed) watch.

**Decision.** Only the DOM mirrors. Layout uses logical properties (`start`/`end`, `ps`/`pe`, `text-start`), so the panel, telemetry badge and header flip automatically. The 3D world never changes: the crown stays at 3 o'clock. To keep the watch centered in the *uncovered* area when the panel switches sides, `ViewportFraming` shifts the projection center with `camera.setViewOffset` (panel on the right in LTR, on the left in RTL, drawer at the bottom on mobile). Prices, the engraving input and telemetry numbers stay `dir="ltr"` islands with Latin digits.

**Gains.** A correct product in both languages, no duplicated scene logic, and the watch is always visually centered.

**Costs.** View-offset framing has to be recomputed on resize and inset changes (cheap, keyed). Designers have to think in logical rather than physical sides.

---

## 7. Client-side telemetry instrumentation (`gl.info`) vs. synthetic Lighthouse-only benchmarks

**Context.** Lighthouse measures page load on an emulated device. It says nothing about frame time on a real GPU after the canvas is up, which is what users feel while rotating a watch.

**Decision.** A `TelemetryProbe` inside the canvas runs at priority −100 (before every other frame callback and before render). It sets `gl.info.autoReset = false`, reads `render.calls` and `render.triangles` accumulated over the *whole previous frame* (including the transmission pass, contact-shadow pass and post-processing passes that `autoReset` would otherwise hide), then resets. It keeps a 60-frame rolling FPS average, records scene-ready time (`performance.now()` at the first rendered frame), and publishes DPR and viewport tier. The HUD reads the store via `useSyncExternalStore` at 4 Hz.

**Gains.** Real-device numbers anyone can read off a phone in a meeting, a regression signal for draw calls and triangles when geometry changes, and the data source for the README benchmark table.

**Costs.** The probe costs a few microseconds per frame. Numbers depend on thermal state and background tabs, so they are indicative rather than lab-grade. Lighthouse is still used for load metrics. This complements it rather than replacing it.

## 8. One shared studio stage for two products vs. a generic "product" abstraction

**Context.** Adding a ring next to the watch could go two ways: a generic product engine (one schema format, one generic configurator component, a plugin per product), or two concrete products that share only the parts that are truly the same.

**Decision.** The product-agnostic parts were extracted and the rest stays concrete. `StudioStage` owns the camera rig, `setViewOffset` framing, lights, shadows and post-processing. `studio-hooks` owns URL sync, panel insets, toasts and share. `searchBudget` and `explainChanges` are generic over a config type. Each product keeps its own Zod schema, pricing function, URL keys, geometry, parser and panel. `/api/configure` picks the product from an optional `product` field, so existing watch clients don't change.

**Gains.** Both products follow the same contract (Zod defaults, pure pricing, per-field URL fallback, strict AI patches, locked budget keys), and each one can still model its own domain. Ring stone prices scale with carat^1.6 and the ring parser handles accent gems. Neither of those fits a generic table.

**Costs.** There is some parallel code: two schemas, two panels and two parsers. A third product would be the time to revisit a declarative product definition.

