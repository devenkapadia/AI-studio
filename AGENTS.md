# AGENTS.md — development rules for BUSINESS UNFILTERED

> **Permanent, project-level.** Read at the start of every task. Applies to every change to this repository, by a human or an AI assistant.

BUSINESS UNFILTERED (formerly "Business, Actually.") is a personal, local-first **business-content research and Reel Production Studio**. It is used to research businesses, write scripts, and screen-record 9:16 Instagram reels. It has six content series and a 30-layout visual system. Data lives in the browser's IndexedDB. There is no login and no backend database.

This file holds **rules**. How things work and how to do common jobs: [`docs/DEVELOPER_GUIDE.md`](docs/DEVELOPER_GUIDE.md). It does not duplicate definitions. The code and the docs it points to are the source of truth; when in doubt, read them.

---

## 1. Golden rules

1. **Inspect before you change.** Read the files you will touch and their callers (`FindReferencingSymbols`, `grep`) before editing. Never assume how something works.
2. **Preserve working features.** A change must not break anything that works today. If a change affects existing behaviour, say so.
3. **Do not replace existing functionality without explaining why.** State what is being replaced, why it cannot be extended instead, and what happens to existing data.
4. **Do not assume a feature needs a rebuild.** Extend what exists: add a field, a registry entry, a prop, a component. Do not rewrite the app, a module, or a store to add a feature.
5. **Reuse, don't duplicate.** Reuse existing components, schemas, helpers and types (see section 3 map) before writing new ones.
6. **Minimal, modular diffs.** Every changed line should trace to the request. No unrelated clean-ups or renames.
7. **Document significant architectural changes** (section 9).

## 2. Stack and commands

React 18 + TypeScript + Vite + Tailwind + Zustand + framer-motion. Path alias `@` → `src/`. IndexedDB for persistence. A small dev/preview-server AI endpoint lives in `server/ai/`.

| Task | Command |
|---|---|
| Dev server | `npm run dev` (http://localhost:5173) |
| Typecheck | `npm run typecheck` |
| Typecheck + production build | `npm run build` |
| Layout registry tests | `npm run test:layouts` (`node scripts/run.mjs test-layouts`) |
| AI Script Director tests | `npm run test:ai` (`node scripts/run.mjs test-ai`) |
| AI evaluation (needs API key) | `npm run eval:ai` |
| Regenerate layout docs | `node scripts/run.mjs gen-layout-docs` → `docs/LAYOUTS.md` |
| Regenerate AI-doc layout table | `node scripts/run.mjs gen-ai-docs` → table in `docs/AI_SCRIPT_DIRECTOR.md` |

`scripts/run.mjs <name>` bundles `scripts/<name>.ts` with esbuild (alias `@` → `src`) and runs it. Scratch output goes to `.bob/tmp/` (git-ignored). Secrets go in `.env` (git-ignored; see `.env.example`) and are read only by the server, never sent to the browser.

## 3. Architecture map (where things live)

| Concern | Location |
|---|---|
| Domain types (`Scene`, `VisualType`, `SeriesId`, `LayoutData`, …) | `src/types.ts` |
| **Layout registry (source of truth for layouts)** | `src/lib/layouts/registry.ts` (+ `def.ts`, `schema.ts`, `validate.ts`, `financeMeta.ts`) |
| Layout renderers (canvas) | `src/engine/layouts/{basic,data,finance,flow,numbers,proof,shared,statement}.tsx` |
| Canvas, frame, safe area, stage, theme, backdrops, text animation, player | `src/engine/{Canvas,Frame,Stage,theme,Backdrop,text,usePlayer}` |
| The six series (fields, beats, visual templates, themes) | `src/data/series.ts` |
| Scene creation, parsing, import | `src/lib/scenes.ts`, `src/lib/scriptParser.ts` |
| Persistence, backup, assets | `src/lib/db.ts`, `src/lib/backup.ts`, `src/lib/assets.ts` |
| Voice-over (one audio track per reel = the reel clock), timeline, timed reveal | `src/lib/voice.ts`, `src/engine/usePlayer.ts`, `src/engine/useVoiceAudio.ts`, `src/features/VoiceTimeline.tsx`, `AddSceneModal.tsx` |
| State | `src/store/useStore.ts` (Zustand, debounced persistence) |
| Schema-driven editing UI | `src/features/SchemaForm.tsx`, `SceneInspector.tsx`, `ScriptEditor.tsx` |
| Layout gallery (live previews) | `src/features/LayoutGallery.tsx` |
| Studio / Recording Mode | `src/features/Studio.tsx`, `src/features/RecordingMode.tsx` |
| AI Script Director (client) | `src/features/AiDirector.tsx`, `src/lib/ai/*` |
| AI Script Director (server) | `server/ai/*` |
| Series-specific workspaces | `SupplierWorkspace.tsx`, `ResearchDesk.tsx`, `ResearchLibrary.tsx`, `AssetLibrary.tsx` |
| Brand intro (Intro Studio: 5 concepts, MP4/GIF/PNG export; independent of reels and projects) | `src/lib/intro/*` (config, `concepts/`, `draw.ts`, `render.ts`, `export.ts`, `store.ts`), `src/features/intro/*`, default photo `public/intro/dp.jpeg`; test `scripts/e2e-intro.mjs` |

## 4. The six series

Series ids (`SeriesId` in `src/types.ts`; definitions in `src/data/series.ts`):

`reality-check` · `found-abroad` · `supplier` · `autopsy` · `bengaluru` · `boring`

- A series is defined **once**, in `src/data/series.ts` (fields, beats, visual templates, theme). Do not hard-code series-specific data elsewhere; read it from there.
- `supplier` uses the Supplier Workspace; the other five use the reel studio.
- Adding or changing a series means updating `SeriesId`, `series.ts`, the AI Director's section 8 notes (`docs/AI_SCRIPT_DIRECTOR.md`) and the tests, and keeping existing projects of every series loadable.
- Business Autopsy evidence labels (Verified / Reported / My analysis) must keep their meaning. Never blur fact and interpretation.

## 5. The 30-layout visual system

**The central layout registry and its JSON schemas are the source of truth.** `src/lib/layouts/registry.ts` defines, for every layout: id, label, category, default animation and transition, role, data key and schema, text use, media needs, reveal behaviour, cross-field checks and a valid example. Everything else (inspector, gallery, import validation, generated docs, AI catalog) is derived from it.

Rules:

1. **One definition per layout.** Never define a layout, its fields, its valid values, or its example anywhere else. Do not copy lists of layout ids into UI or server code; import `LAYOUTS`, `LAYOUT_LIST`, `LAYOUT_IDS` from the registry.
2. **Adding a layout** touches, in order: `VisualType` and data types in `src/types.ts` → registry entry (with schema, example, `check`, `reveal`) → renderer in `src/engine/layouts/` → wire into `Stage.tsx` → run `gen-layout-docs` and `gen-ai-docs` → update `docs/AI_SCRIPT_DIRECTOR.md` section 5 → run the tests. Do not build a parallel path.
3. **Changing a layout's data shape** must stay backward compatible (section 7). Prefer adding optional fields with defaults over renaming or removing fields.
4. **Use existing building blocks**: `SchemaForm` for editing, `shared.tsx` for common layout parts, `Frame` for the safe area, `theme.ts` for sizing and colour. Do not hand-roll a new form or frame for one layout.
5. **Generated files are not edited by hand**: `docs/LAYOUTS.md` and the generated table (between `BEGIN/END GENERATED:layouts`) in `docs/AI_SCRIPT_DIRECTOR.md`. Edit the registry, then regenerate.
6. Validation is **advisory**: it reports problems and never blocks an import or rewrites the user's data. Keep it that way.
7. Layout counts in docs and UI come from the registry, not from a typed number.

## 6. The 9:16 canvas

- The presentation canvas is a **fixed logical 1080×1920** (`CANVAS_W`, `CANVAS_H` in `src/engine/Canvas.tsx`). It is scaled with a CSS transform to fit its container. Layout code always works in 1080×1920 and must never reflow.
- Keep content inside the safe area (`SAFE` in `src/engine/Frame.tsx`: top 210, bottom 400, sides 84). Instagram UI covers the rest.
- Do not introduce other aspect ratios, responsive breakpoints inside the canvas, or viewport-relative units in layout code.
- Fit text and rows to the space (see `headlineSize` in `engine/theme.ts` and the row-shrinking logic in `engine/layouts/data.tsx`). Long input must not clip or overflow the safe area. `node scripts/overflow.mjs` is the overflow check.
- Reuse the shared theme, series accents and backdrops so all 30 layouts look like one system.

## 7. Compatibility with saved projects

The IndexedDB name and the backup `app` field are still `business-actually` **on purpose**: the product was renamed, the ids were not, so saved data and old backups keep loading. Do not change them without a migration.

Existing users have projects in IndexedDB (`src/lib/db.ts`, stores `projects`, `assetMeta`, `blobs`, `kv`) and exported backups (`src/lib/backup.ts`, version 1).

1. **Never make a change that makes an existing saved project fail to load or render.**
2. New `Scene`/`Project` fields must be **optional** with a safe default at read time.
3. Do not rename or remove persisted fields, layout ids, series ids, animation or transition names. If you must, add a migration that runs on load and keep the old name readable.
4. If the IndexedDB schema must change, bump `DB_VERSION` and write an additive `onupgradeneeded` step. Never drop or clear stores.
5. Backups must still import. If the backup format changes, bump its `version` and keep the old reader.
6. Legacy layouts keep their data on `Scene` (e.g. `comparison`, `bigNumber`, `finance`); new layouts keep theirs in `Scene.layoutData`. Do not move data between them without a migration.
7. Test with real data: `node scripts/run.mjs make-seed` and `make-stress` produce seed and stress projects in `.bob/tmp/`.

## 8. Recording Mode and verification

Recording Mode (canvas only; `Space` play/pause, `←/→` scenes, `R` replay, `Esc` exit, `F` fullscreen) is how reels are actually produced. **Any change that touches rendering, animation, timing, the player, the canvas, a layout, or the store must be tested in Recording Mode**, not only in the Studio or gallery.

Before reporting a task done:

1. `npm run typecheck` is clean (and `npm run build` for anything structural).
2. `npm run test:layouts` and `npm run test:ai` pass, including after any registry or Director-doc change.
3. Load the affected layout(s) in **Recording Mode** and play through: animation, reveal order, timing, no clipping in the safe area, nothing hidden under the Instagram UI zone.
4. Check a **pre-existing saved project** still opens and plays.
5. Browser checks: `scripts/e2e.mjs` and `scripts/e2e-ai.mjs` (Edge over CDP; need the dev server on :5199 and a seed). Screenshots go to `.bob/shots/`.
6. If you could not run a check, say so explicitly. Do not claim it passed.

## 9. Documentation of architectural changes

A change is **significant** if it alters the registry or a data schema, the persistence format, the store shape, the canvas or safe area, the series model, the AI pipeline or its contract, a build/script workflow, or adds a new top-level module or dependency.

For a significant change:

- Update this file if a rule or map entry changes.
- Update `README.md` (workflow, structure, script JSON) where it describes the changed area. Keep it factual and current.
- Regenerate the generated docs (section 5.5).
- Describe in the change summary: what changed, why, what was kept, and the compatibility story for saved projects.

Keep this file short and rule-shaped. Put detail in `docs/`.

## 10. Script-generation features and the Reel Script Director

**`docs/AI_SCRIPT_DIRECTOR.md` is the permanent Reel Script Director rule set.** The server reads it at request time (`server/ai/prompt.ts`, the section between `<!-- prompt:begin -->` and `<!-- prompt:end -->`) and sends it as the model's standing instructions. Any feature that generates or edits scripts, scenes or on-screen text must follow it.

Non-negotiable behaviours (full text in the doc):

1. **Never write, change, translate, shorten or reorder the creator's spoken dialogue.** The AI returns sentence ranges (`from`, `to`); the application copies the creator's own words.
2. **Never invent facts**: numbers, prices, dates, names, quotes, sources, handles, statistics. Missing information gets a visible placeholder and a `missing` entry, or a different layout. No outside knowledge on screen.
3. **Quotes are verbatim; evidence labels are honest** (`verified`/`reported` only with a named source).
4. **Only the registry's layouts**, by exact `visual` id, with the registry's field names and types. The live catalog sent to the model is built from the registry. Do not hand-write a second catalog.
5. **Never output media** (URLs, paths). Needed media is listed in `missing`.
6. **Return JSON only**, in the contract of the doc's section 7.
7. Grounding and review are machine-checked (`src/lib/ai/grounding.ts`, `review.ts`, `variety.ts`). Do not weaken those checks to make output pass.
8. The doc holds judgement; the registry holds definitions. If they disagree, the registry wins and `test:ai` fails until the doc is fixed.
9. To change Director behaviour, **edit the doc** (sections 1–8), not code. Change code only for plumbing.
10. The API key stays on the server (`.env`, `server/ai/env.ts`). Never expose it to the client or commit it.

## 11. UI conventions

- Keep UI **modular and maintainable**: small focused components in `src/features/` or `src/components/`; shared primitives in `src/components/ui.tsx` and `src/features/common.tsx`. Avoid growing a single file into a catch-all; split by responsibility.
- Business logic goes in `src/lib/`, not inside components. Components render; the store holds state.
- Follow existing Tailwind and theme conventions; no new styling system or UI library without a reason documented per section 9.
- Add dependencies only when necessary, and note them in the change summary.
- No pre-filled research or numbers. The studio never invents content for the creator (the story skeleton creates empty scenes with direction only).
- The app is local-first. Do not add accounts, telemetry, or remote storage of user data.

## 12. Checklist for any change

- [ ] I read the existing code first and reused what exists.
- [ ] No duplicate layout, schema, series or catalog definition was introduced.
- [ ] Existing saved projects and backups still load.
- [ ] The 1080×1920 canvas and safe area are respected.
- [ ] Typecheck, `test:layouts`, `test:ai` pass; generated docs are current.
- [ ] Tested in Recording Mode.
- [ ] Any replaced behaviour is explained; any architectural change is documented.
