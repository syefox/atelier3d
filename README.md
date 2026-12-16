# atelier3d

**A procedural 3D luxury chronograph configurator** built with Next.js 15, React 19, React Three Fiber and Zod. It has deterministic URL state, real-device WebGL telemetry, a bilingual (English/Arabic, LTR/RTL) studio UI, and a schema-validated AI copilot.

Every part of the watch is generated in code: the lathed case, the fluted or tachymeter bezel, a sunburst dial with guilloché subdials, instanced indices, a sapphire crystal, instanced lugs and articulated bracelet links, the crown and the pushers. Textures come from seeded canvas generators. **The app makes no 3D asset requests**, so nothing can 404 and startup does not wait on downloads.

> The watch design, wordmark and emblem are original to this project and do not reproduce any real brand.

---

## Features

| Area | What you get |
| --- | --- |
| **Configurator** | Case (5 metals), bezel (3), dial (5), strap/bracelet (4), hands (3) and engraving (16 chars). The live itemized USD price comes from one pure `calculatePrice()` |
| **3D** | Damped PBR transitions in `useFrame` (no React re-renders), damped camera presets (hero, dial macro, profile, clasp) that yield instantly to user drags, Lightformer studio environment, contact shadows, physical sapphire transmission on desktop |
| **Interaction** | Click the upper pusher to start or stop the chronograph and the lower one to reset it. Hands sweep at 8 beats/s, like a 28,800 vph movement |
| **URL state** | Every change goes through `history.replaceState`. Share copies the canonical link. Tampered params fall back per field and never crash |
| **i18n** | EN and AR with full `dir` switching. Logical CSS properties mirror the layout, and the 3D world never flips |
| **Telemetry HUD** | Rolling FPS, draw calls, triangles (all passes), scene-ready time, DPR and viewport tier |
| **AI copilot** (Phase 2) | `POST /api/configure` takes English or Arabic prompts and returns a Zod-validated `Partial<WatchConfig>` with a server-enforced budget. It works offline through a deterministic parser |
| **Engineering** | Strict TypeScript, Vitest + Testing Library, GitHub Actions CI, [`DECISIONS.md`](./DECISIONS.md) |

## Architecture

```
                          ┌───────────────────────────────────────────────┐
   URL ?case=…&dial=…     │  src/lib/config-schema.ts  (single source)    │
  ───────────────────────▶│  WatchConfigSchema · WatchConfigPatchSchema   │
                          │  calculatePrice · encode/decode search params │
                          └───────┬───────────────────────┬───────────────┘
                                  │ decode (server+client) │ validate patches
             ┌────────────────────▼─────┐          ┌───────▼────────────────────────┐
             │ app/page.tsx (RSC)        │          │ app/api/configure/route.ts     │
             │ first paint: price/RTL ok │          │ LLM (OpenAI/Ollama, JSON mode) │
             └────────────┬─────────────┘          │  └▶ fallback rule parser EN/AR │
                          │ initialConfig           │ zod patch → enforceBudget      │
             ┌────────────▼──────────────────────┐ └───────▲────────────────────────┘
             │ components/Configurator.tsx (client)│        │ { prompt, currentConfig }
             │  state ─▶ replaceState(URL)        │────────┘ AiCommandBar
             │  applyPatch() ◀── UI clicks / AI   │
             └──┬─────────────────────────┬──────┘
                │ config (targets)         │ DOM overlay (logical props, dir=rtl|ltr)
   ┌────────────▼─────────────┐   ┌───────▼──────────────────────────────┐
   │ canvas/WatchScene (R3F)  │   │ ui/StudioPanel · PriceBreakdown      │
   │  CameraRig (damped)      │   │ ui/CameraPresetBar · LanguageToggle  │
   │  ViewportFraming         │   │ TelemetryBadge ◀── telemetryStore     │
   │  Environment/Lightformer │   └──────────────────────▲───────────────┘
   │  TelemetryProbe ─────────┼── gl.info (prio −100) ──┘ 4 Hz
   │  WatchModel              │
   │   ├ WatchMaterials (shared, damped in useFrame)     │
   │   ├ WatchCase · WatchBezel · WatchDial              │
   │   └ WatchHands · WatchCrystal · WatchStrap          │
   └──────────────────────────┘
        lib/watch-geometry.ts  (lathe, extrude, sweep, instancing)
        lib/procedural-textures.ts (seeded canvas normal/roughness maps)
```

### Key directories

```
src/
  app/                  Next.js App Router (page, layout, /api/configure)
  components/
    canvas/             R3F scene, model sub-components, materials, hooks
    ui/                 Studio panel, options, price, engraving, toast, AI bar
    Configurator.tsx    State owner, URL sync, layout
    TelemetryBadge.tsx  In-canvas probe + DOM HUD
  lib/                  Schema, pricing, i18n, geometry, textures, AI parser
  __tests__/            Vitest suites
```

## Local setup

Requirements: Node 22 (see `.nvmrc`) and npm 10.

```bash
npm ci
npm run dev           # http://localhost:3000
```

Quality gates (the same ones CI runs):

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

### AI copilot configuration (optional)

Copy `.env.example` to `.env.local`. With no key, the copilot uses the offline bilingual parser.

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Uses OpenAI's Chat Completions API |
| `LLM_BASE_URL` | Any OpenAI-compatible endpoint, for example local Ollama `http://localhost:11434/v1` (no key needed) |
| `LLM_MODEL` | Model name (default `gpt-4o-mini`, or for example `llama3.1` on Ollama) |

## URL format

```
/?case=18k-rose-gold&bezel=smooth-polished&dial=emerald-green&strap=alligator-black&hands=rhodium&engr=FOR+ADAM&cam=hero&lang=ar
```

Every key is written in a fixed order, which makes links deterministic. Invalid values fall back to the default for that field only.

## Benchmarks

Measured with the built-in telemetry HUD (click the FPS pill in the corner). Fill in from real devices. Draw calls include the main pass, the contact-shadow pass, the transmission pass (desktop) and post-processing (desktop).

| Device | Browser | DPR | Tier | FPS (avg) | Draw calls | Triangles | Scene ready (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop · _e.g. M2 MacBook Air_ | Chrome | 2.0 | Desktop | _…_ | _…_ | _…_ | _…_ |
| Desktop · _e.g. RTX 3060 PC_ | Edge | 1.0 | Desktop | _…_ | _…_ | _…_ | _…_ |
| Mobile · _e.g. iPhone 14_ | Safari | 2.0 | Mobile | _…_ | _…_ | _…_ | _…_ |
| Mobile · _e.g. Pixel 7_ | Chrome | 2.0 | Mobile | _…_ | _…_ | _…_ | _…_ |

Production build size: route `/` ≈ 388 kB first-load JS. The R3F scene is split into its own lazy chunk (`next/dynamic`, `ssr: false`).

## Live demo

_Deploy to Vercel (zero config) and put the URL here._

```bash
npx vercel --prod
```

Try these after deploying:

- `/?case=platinum&bezel=fluted-gold&dial=midnight-blue&strap=oyster-metal&hands=blued-steel&cam=hero&lang=en`
- `/?case=18k-rose-gold&dial=emerald-green&strap=alligator-black&engr=FOR+ADAM+2026&cam=clasp&lang=ar`

## Design decisions

See [`DECISIONS.md`](./DECISIONS.md) for the seven architectural tradeoffs: procedural geometry vs. `.glb`, stateless URLs, `useFrame` damping, DPR and Lightformers vs. postprocessing, schema-constrained AI patches, RTL without mirroring the world, and in-app telemetry.
