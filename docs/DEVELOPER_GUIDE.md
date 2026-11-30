# Developer guide — BUSINESS UNFILTERED

Audience: someone changing this code (you, later, or an AI assistant). This is not a user manual. For the rules that must always hold, read [`AGENTS.md`](../AGENTS.md) first; this guide explains *how things work* and *how to do the common jobs*.

Product in one line: a personal, local-first studio to research businesses, script reels, and screen-record 9:16 Instagram videos. No login, no database server. All user data is in the browser.

> **Naming.** The product is **BUSINESS UNFILTERED**. Two internal identifiers deliberately still say `business-actually`: the IndexedDB name (`src/lib/db.ts`) and the backup file's `app` field (`src/lib/backup.ts`). Renaming either would orphan every saved project and make old backups unimportable (AGENTS.md §7). Do not "fix" them without a migration.

---

## 1. Run, build, test

| Task | Command |
|---|---|
| Install | `npm install` |
| Dev server (UI + AI endpoint + asset endpoints) | `npm run dev` → http://localhost:5173 |
| Typecheck | `npm run typecheck` |
| Typecheck + production build to `dist/` | `npm run build` |
| Serve the build (also serves `/api/ai`) | `npm run preview` |
| Layout registry tests | `npm run test:layouts` |
| AI Script Director tests (offline) | `npm run test:ai` |
| AI evaluation against the real model (needs key) | `npm run eval:ai` |
| Regenerate layout docs | `node scripts/run.mjs gen-layout-docs` → `docs/LAYOUTS.md` |
| Regenerate AI-doc layout table | `node scripts/run.mjs gen-ai-docs` |
| Seed / stress projects for manual testing | `node scripts/run.mjs make-seed` / `make-stress` → `.bob/tmp/` |
| Overflow check (text inside safe area) | `node scripts/overflow.mjs` |
| Browser end-to-end (Edge over CDP, dev server on :5199) | `node scripts/e2e.mjs`, `e2e-ai.mjs`, `e2e-intro.mjs`, `e2e-voice.mjs` (Add scene, timed reveal, voice timeline) |

`scripts/run.mjs <name>` bundles `scripts/<name>.ts` with esbuild (alias `@` → `src`) and runs it with Node. Scratch output goes to `.bob/tmp/`, screenshots to `.bob/shots/` (both git-ignored).

---

## 2. Big picture

```mermaid
flowchart LR
  subgraph Browser
    UI[React UI<br/>src/features, src/components]
    Store[Zustand store<br/>src/store/useStore.ts]
    Engine[Canvas engine 1080x1920<br/>src/engine]
    DB[(IndexedDB<br/>projects, assetMeta, blobs, kv)]
    UI --> Store --> DB
    UI --> Engine
    Store --> Engine
  end
  subgraph Node["Vite dev / preview server (Node)"]
    AI["/api/ai/*<br/>server/ai"]
    Assets["/assets-manifest.json, /__upload<br/>vite.config.ts"]
  end
  UI -- fetch --> AI
  UI -- fetch --> Assets
  AI -- HTTPS + key --> Gemini[(Google Gemini)]
  Assets --> Files[(public/assets/*)]
```

* **Frontend**: React 18 + TypeScript + Vite + Tailwind + Zustand + framer-motion. Alias `@` → `src/`.
* **Persistence**: IndexedDB only. There is no application database.
* **"Backend"**: not a separate service. It is a few Node middlewares mounted on the Vite dev server and the Vite preview server (section 6). A static `dist/` deploy has **no** backend, so the AI Director and the dev file-upload are unavailable there (the UI shows a notice); everything else works.

---

## 3. Source map

| Concern | Where |
|---|---|
| Domain types (`Scene`, `Reel`, `Project`, `VisualType`, …) | `src/types.ts` |
| Six series (fields, beats, visual templates, themes) | `src/data/series.ts` |
| **Layout registry (source of truth for all 30 layouts)** | `src/lib/layouts/registry.ts` (+ `def.ts`, `schema.ts`, `validate.ts`, `financeMeta.ts`) |
| Layout renderers | `src/engine/layouts/*.tsx`, wired in `src/engine/Stage.tsx` |
| Canvas, safe area, theme, backdrops, text animation | `src/engine/{Canvas,Frame,theme,Backdrop,text}` |
| Scene player (clock, reveal, voice sync) | `src/engine/usePlayer.ts`, `src/engine/useVoiceAudio.ts` |
| Scene helpers / creation | `src/lib/scenes.ts` |
| Script parsing and JSON import/export | `src/lib/scriptParser.ts` |
| Persistence / backup / assets | `src/lib/db.ts`, `src/lib/backup.ts`, `src/lib/assets.ts` |
| Voice-over and timing maths | `src/lib/voice.ts` |
| State | `src/store/useStore.ts` |
| Editing UI | `ScriptEditor.tsx`, `SceneInspector.tsx`, `SchemaForm.tsx`, `AddSceneModal.tsx`, `Studio.tsx`, `VoiceTimeline.tsx`, `RecordingMode.tsx` (all `src/features/`) |
| AI Script Director client | `src/features/AiDirector.tsx`, `src/lib/ai/*` |
| AI Script Director server | `server/ai/*` |
| Brand intro studio (independent of reels) | `src/lib/intro/*`, `src/features/intro/*` |

---

## 4. Data model and storage

### 4.1 Model (`src/types.ts`)

`Project` → has many `Reel` → each has many `Scene`. A `Project` also holds research items, suppliers, attachments. A `Reel` may have one `voice` (`VoiceRef`).

A `Scene` carries: `spoken` (what you say), `onScreen` (text shown), `visual` (layout id), `animation`, `transition`, `duration` (seconds), `media`, and the layout's data. Legacy layouts keep their data on the scene (`list`, `comparison`, `timeline`, `bigNumber`, `finance`, …); newer layouts keep theirs in `scene.layoutData[layoutId]`. Do not move data between the two without a migration.

### 4.2 IndexedDB (`src/lib/db.ts`)

Database `business-actually`, version 1, four stores:

| Store | Key | Holds |
|---|---|---|
| `projects` | `id` | whole project documents |
| `assetMeta` | `id` | metadata of uploaded files (`AssetMeta`) |
| `blobs` | `id` | the file bytes, kept apart so metadata loads fast |
| `kv` | `key` | question bank, script templates, settings, intro-studio config |

If the schema must change: bump `DB_VERSION` and add an **additive** `onupgradeneeded` step. Never drop or clear a store.

### 4.3 Store (`src/store/useStore.ts`)

Zustand. Mutations go through `mutate` / `mutateReel`, which stamp `updatedAt` and schedule a **debounced** write to IndexedDB. Components read with selectors and call actions (`setScenes`, `updateReel`, `addAsset`, …). Put business logic in `src/lib/`, not in components.

### 4.4 Backup (`src/lib/backup.ts`)

Settings → Export writes one JSON (`app: 'business-actually'`, `version: 1`) with projects, templates, settings and every asset **embedded as a data URL** — which includes voice-over audio. Import can merge or replace. If the format changes, bump `version` and keep the old reader.

### 4.5 Compatibility rules (summary of AGENTS.md §7)

New `Scene`/`Reel`/`Project` fields must be **optional** with a safe default at read time. Never rename or remove persisted fields, layout ids, series ids, animation or transition names. Test with `make-seed` and `make-stress`.

---

## 5. The canvas, layouts and playback

### 5.1 Canvas

The presentation canvas is a **fixed logical 1080×1920** (`CANVAS_W/H` in `src/engine/Canvas.tsx`), scaled by a CSS transform. Layout code works only in those units and never reflows. Keep content inside the safe area (`SAFE` in `Frame.tsx`: top 210, bottom 400, sides 84). Fit long text with `headlineSize` and the row-shrinking logic.

### 5.2 Layout registry

`src/lib/layouts/registry.ts` defines each layout once: id, label, category, default animation/transition, role, data key + schema, text use, media needs, reveal behaviour, cross-field checks, a valid example. The inspector, gallery, import validation, generated docs and the AI catalog are all derived from it.

**Adding a layout** (in this order): `VisualType` + data type in `types.ts` → registry entry (schema, example, `check`, `reveal`) → renderer in `src/engine/layouts/` → case in `Stage.tsx` → `node scripts/run.mjs gen-layout-docs` and `gen-ai-docs` → update `docs/AI_SCRIPT_DIRECTOR.md` §5 → `npm run test:layouts` and `npm run test:ai`. Never hand-edit `docs/LAYOUTS.md` or the generated table in the Director doc.

### 5.3 Adding scenes (manual)

You can add any layout by hand, no AI needed:

* **Script tab** → *Scenes → Add* opens `AddSceneModal`.
* **Studio** → *Add scene* button (under the preview) opens the same modal; the new scene is inserted after the current one and selected.
* Per-series "visual templates" come first, then all registry layouts grouped by category. Layouts with their own data (`isNew`) start with `blankLayoutData`.

`AddSceneModal` is built from `LAYOUT_LIST` and `CATEGORIES`, so a new registry entry shows up automatically.

### 5.4 Revealing items one by one

For layouts with several items (list, comparison, timeline, and registry layouts that define `reveal`), `revealCount(scene)` says how many items can be revealed. Each such scene has three modes, set in **Scene panel → "Show items one by one"**:

| Mode | Fields | Behaviour |
|---|---|---|
| All together (default) | neither | items animate on their own timing |
| At set times | `revealAt: number[]` | item *n* appears `revealAt[n-1]` seconds after the scene starts. Follows the voice-over when there is one. Items with no time appear at 90% of the scene. |
| On my key press | `manualReveal: true` | nothing shown until you press Enter / ↓ / N; ↑ / B hides the last; the scene waits for you |

How it works: `usePlayer` computes `step` (items visible) — from key presses for manual, from `timedStep(revealAt, count, duration, elapsed)` for timed — and passes it to `Stage`, whose layouts read `ctx.step`. A layout that supports reveal only has to honour `ctx.step`; it does not know about the modes. "Set to now" copies the playhead offset into an item's time. `revealAt` round-trips through script JSON import/export.

### 5.5 Player (`src/engine/usePlayer.ts`)

Without a voice-over the player uses a wall clock against `scene.duration` and auto-advances. With a voice-over (`opts.audio`) the **audio is the master clock**: each frame it maps `audio.currentTime` to a scene and an offset with `locate()`, so changing durations moves scenes against the voice. `goto`, `seek`, `seekAbs` set `audio.currentTime` as well. Studio and Recording Mode both pass `useVoiceAudio(reel.voice)`.

---

## 6. Voice-over and timeline

### 6.1 What it is

One audio track per reel. Its clock is the reel's clock: scene *N* starts at the sum of the durations of scenes before it (`sceneStarts`). **Retiming = editing durations.** The data stays a plain `duration` per scene, so nothing about saved projects or exports changes; the voice is an optional `reel.voice = { assetId, name, duration }`.

Storage: the audio file is saved like any upload (`addAsset`: `blobs` + `assetMeta`, folder `voice`), so it is in backups. The Asset Library / picker hide folder `voice`. Duplicating a reel shares the audio file; it is deleted only when no reel references it (`dropVoiceFile`).

### 6.2 Using it (Studio → under the transport)

1. **Upload voice** (any browser-decodable audio) or **Record** (microphone; saved as 16-bit mono WAV, because browser-recorded WebM is not reliably seekable).
2. The waveform and a block per scene appear. Click to seek.
3. Retime by any of: **drag a boundary** between two scenes (total length unchanged); **play and press `T`** (or *Mark end of scene*) at the end of each scene; **Fit to voice** (scale all durations to the voice length); **Split by words** (estimate from spoken word counts). **Undo** restores the previous durations.
4. Set timed reveals using the playhead ("Set to now").
5. Recording Mode plays the voice too and keeps it in sync; the hint card shows "voice-over on".

Code: `src/lib/voice.ts` (pure helpers + save/remove), `src/features/VoiceTimeline.tsx` (UI), `src/engine/useVoiceAudio.ts`.

### 6.3 Limits

Microphone needs permission and a secure context (localhost is fine). Fit-by-words is an estimate; fine-tune by dragging. Audio is not mixed into a video file — Recording Mode plus screen capture is still the production path (the app has no MP4 renderer for reels).

---

## 7. "Backend": the Node endpoints

All server code runs in the Vite dev/preview process. Nothing here ships in the browser bundle.

### 7.1 Asset endpoints (`vite.config.ts`, plugin `business-unfiltered-assets`)

| Endpoint | Purpose |
|---|---|
| `GET /assets-manifest.json` | scans `public/assets/<folder>/` (`ASSET_FOLDERS`) and lists images, videos and PDFs. Also emitted as a static file at build time. |
| `POST /__upload?folder=x&name=y` | **dev only**: writes the body to `public/assets/<folder>/<name>` (folder is checked against the allowlist, file name sanitised). |

### 7.2 AI Script Director (`server/ai/*`, mounted at `/api/ai` by plugin `business-unfiltered-ai`)

Purpose: turn the creator's finished script into directed scenes. The model decides *scene ranges and visual treatment only*; the app copies the creator's own sentences, so dialogue is never rewritten.

| File | Role |
|---|---|
| `http.ts` | Node `req/res` middleware: `GET /api/ai/status`, `POST /api/ai/generate`, `POST /api/ai/scene`. JSON in/out, 1.5 MB body cap, error → HTTP status mapping, scrubs anything that looks like an API key from error text. |
| `director.ts` | The pipeline (below). Provider-independent. |
| `prompt.ts` | Builds prompts. Reads `docs/AI_SCRIPT_DIRECTOR.md` **at request time** (the part between `<!-- prompt:begin -->` and `<!-- prompt:end -->`) plus a live layout catalog built from the registry. |
| `provider.ts` / `providers.ts` | `AiProvider` interface (`configured`, `hint`, `generate`) and the provider list. Add a provider = one new file + one line in `PROVIDERS`. |
| `gemini.ts` | Google Gemini over REST (no SDK). Per-model retry with backoff; falls back across models when one is unavailable or rate-limited. |
| `env.ts` | Secret lookup: process env, then `.env.local`, then `.env`; re-read every 2 s so editing `.env` needs no restart. |

Pipeline (`director.ts`): ask the model for scene **ranges** → fix coverage/split long scenes → compose each scene from the creator's sentences → validate against the registry → grounding check (no invented numbers/names/quotes) → up to **2 repair rounds** with the model → deterministic sanitise → last resort plain animated text. A broken scene is never returned as importable.

Client side: `src/lib/ai/*` (catalog, grounding, review, variety, composing) and `src/features/AiDirector.tsx`. Grounding/review are machine-checked; do not weaken them to make output pass.

**Secrets.** Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (or `GOOGLE_API_KEY`); optional `GEMINI_MODEL`. The key is read only on the server and sent only in the `x-goog-api-key` header of server-to-Google requests. Never expose it to the client or commit it.

**Changing Director behaviour:** edit `docs/AI_SCRIPT_DIRECTOR.md` sections 1–8, not code. If the doc and registry disagree, `npm run test:ai` fails until the doc is fixed.

---

## 8. Common jobs

| I want to… | Do this |
|---|---|
| Change a layout's fields or look | Registry entry (`registry.ts`) → renderer in `src/engine/layouts/` → regenerate docs → tests |
| Add a layout | §5.2 |
| Add or change a series | `SeriesId` in `types.ts`, `src/data/series.ts`, Director doc §8 notes, tests; keep old projects loadable |
| Add a persisted field | Optional field in `types.ts`; default at read time; include in `scriptParser` if it belongs in script JSON |
| Add an AI provider | `server/ai/<name>.ts` implementing `AiProvider` + one line in `providers.ts` |
| Change what the AI does | Edit `docs/AI_SCRIPT_DIRECTOR.md` |
| Change brand intro | `src/lib/intro/config.ts` and `src/lib/intro/concepts/*` |
| Rename the product text | UI strings only: `Shell.tsx` (Logo), `index.html`, intro `config.ts`. Not the DB/backup ids. |

---

## 9. Before you say it is done

1. `npm run typecheck` clean (`npm run build` for anything structural).
2. `npm run test:layouts` and `npm run test:ai` pass.
3. Anything touching rendering, timing, the player, the canvas, a layout or the store: open the reel in **Recording Mode** and play through (animation, reveal order, no clipping in the safe area, nothing under the Instagram UI zone).
4. A pre-existing saved project still opens and plays.
5. Browser end-to-end scripts if the change affects them. If you could not run a check, say so.
