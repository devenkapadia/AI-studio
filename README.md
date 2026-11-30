# BUSINESS UNFILTERED

*The business behind the business.* — a local-first content studio for researching, scripting and screen-recording business-analysis reels.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
```

No login. Data is stored in your browser's **IndexedDB** (projects, uploaded images/videos/PDFs, question bank, templates). Nothing leaves your machine.

## The workflow

1. **Dashboard** → pick one of the six series → *Create New*. The series template loads: its own fields, story structure and visual templates.
2. **Template tab** – series-specific fields (Autopsy fields carry Verified / Reported / My-analysis tags).
3. **Reels / Parts** – one business project, many reels (Part 1, 2, 3…), each with status, caption, sources, publish date, Instagram URL.
4. **Research Desk** – notes, URLs, articles, screenshots (paste from clipboard), PDFs, quotations, assumptions, competitors, sorted into Market → Other. Open it as a side panel while scripting.
5. **Script** – *Import / paste*: **Paragraph mode** (auto-splits Hinglish into scenes) or **JSON mode**. Drag to reorder. Per scene: spoken dialogue, separate on-screen text, direction, type, animation, duration, media, highlighted words, source, evidence label.
6. **Studio** – 1080×1920 canvas, transport, scene strip, teleprompter, inspector. **Add scene** inserts any layout after the current scene. Multi-item scenes (list, comparison, timeline…) can show items **all together, at set times, or on a key press**. **Voice-over** (upload or record) shows a waveform with a block per scene: drag boundaries, press `T` while listening, or fit to voice to retime scenes.
7. **Recording Mode** – canvas only. `Space` play/pause · `←/→` scenes · `R` replay · `Esc` exit · `F` fullscreen · `A` restart · `H` hint.

Nothing is pre-filled with research or numbers. The "story skeleton" only creates empty scenes with visual direction.

## Intro Studio (brand intro)

**Intro Studio** in the sidebar (`#/intro`) builds the 4-second **BUSINESS UNFILTERED / BY DEVEN** intro for the start or end of a reel. It is separate from the reel studio and does not touch any project data.

- **Five concepts**: Idea to Reality, Personal Brand Reveal, The Business Equation, The Unfiltered Stamp, The Lens Reveal. Each has its own card with *Play preview* and a fullscreen view.
- **Your image** (PNG / JPG / WEBP, optional): pick it once, drag and zoom to frame the circle, and toggle **Text only / With image** per concept. The original upload is stored untouched in IndexedDB (`kv` key `introStudio.v1`); only the visible square is cropped, with no filters. Without an image, Personal Brand Reveal and Lens Reveal show an accent monogram or aperture instead.
- **Formats**: Vertical 1080x1920 (uses the studio's Instagram safe area) and Square 1080x1080. 30 fps, 120 frames, exactly 4.00 s (about 2 s of story, then a ~1.8 s hold on the final brand frame).
- **Export**: **MP4** (H.264 via WebCodecs and `mp4-muxer`, full resolution), **GIF** (`gifenc`, 540 px wide, loops), **PNG sequence** (120 frames in a .zip). A browser without an H.264 encoder falls back to WebM and says so.
- **Favourite** and the **export target** are separate: star a concept to mark your choice (it persists), then export it.
- **Deterministic**: a frame is a pure function of `t`, so preview, replay and export draw the same pixels (checked by `scripts/e2e-intro.mjs`).
- **Change text, colours, timing**: copy and defaults in `src/lib/intro/config.ts`; `DURATION` and the global `PACE` (real seconds per story second; raise it to slow every beat) are in `config.ts`; each concept's timeline, in story seconds, is the `T` constant at the top of its file in `src/lib/intro/concepts/`; colours and the optional `@handle` line are in the *Look* panel. The default picture is `public/intro/dp.jpeg` (framed by `DEFAULT_DP_CROP` in `store.ts`); upload replaces it and Remove keeps it removed (`dpRemoved`).

Chrome or Edge on desktop is recommended (MP4 needs WebCodecs). Test with `node scripts/e2e-intro.mjs` (dev server on :5199).
## Series

| | Series | Workspace |
|---|---|---|
| A | Reality Check | Reel studio |
| B | Found Abroad | Reel studio |
| C | Let's Talk to the Supplier | **Supplier Workspace** (suppliers, quote tiers, conversation log, question bank, comparison; can convert findings into a reel) |
| D | Business Autopsy | Reel studio + timeline + evidence labels |
| E | Bengaluru Test | Reel studio + map + scorecard |
| F | The Boring Business Series | Reel studio |

## Script JSON

```json
{
  "title": "Can This Work in Bengaluru?",
  "scenes": [
    { "text": "I found this interesting business in the US.", "type": "hook", "visual": "face_camera", "duration": 4 },
    { "text": "They sell it by subscription.", "onScreen": "SUBSCRIPTION model", "type": "explanation",
      "visual": "product_image", "highlights": ["subscription"], "duration": 5 }
  ]
}
```

`text` = spoken, `onScreen` = on-screen text (falls back to `text`), `type` = hook · explanation · question · claim · reveal · data · comparison · verdict · lesson · cta. `visual` = face_camera, face_camera_overlay, animated_text, product_image, screenshot, full_video, split_screen, big_number, claim, comparison, graph, financial, timeline, list, verdict, map. Also `animation`, `direction`, `highlights`, `source`, `image`. Unknown values produce warnings, not failures.

## Animation styles

Fade & slide · Word-by-word · Typewriter · Keyword highlight · Number counter · Split-screen reveal · Zoom-in · Documentary fade · Timeline · Animated comparison · Graph. Transitions: fade, slide, zoom, wipe, cut.

## Financial visuals

Investment breakdown · Unit economics · Price vs cost · Gross margin · Monthly opex · Revenue vs profit · Break-even (animated chart) · Monthly sales target · Profit scenarios. You enter every value; each graphic carries an **ESTIMATE** tag and your assumption note. Example: ₹150 price, ₹75 variable cost, ₹30,000 fixed → **400 units**.

## Asset library

```
public/assets/{products,manufacturing,packaging,logistics,marketing,
               businesses,countries,bengaluru,graphs,backgrounds,miscellaneous}/
```

Drop files in those folders and hit *Rescan*. Uploads in the Asset Library are saved to IndexedDB, and during `npm run dev` they are also written into the matching `public/assets` folder. Images support zoom, focus-point pan, crop and Ken Burns motion; videos play looped and muted.

Developer documentation (architecture, backend endpoints, how-tos): [`docs/DEVELOPER_GUIDE.md`](docs/DEVELOPER_GUIDE.md).

## Backup

**Settings → Export backup** writes one JSON file (projects + uploaded assets, including voice-overs, embedded). Import can merge or replace.

## Structure

```
src/
  types.ts            domain model
  data/series.ts      the six series: fields, story beats, visual templates, themes
  lib/                db (IndexedDB), parser, finance maths, assets, backup
  lib/intro/          brand-intro studio: config, concepts/, canvas drawing, exporters (MP4/GIF/PNG zip), store
  store/useStore.ts   Zustand store, debounced persistence
  engine/             Canvas, Stage, text animations, backdrops, layouts/{basic,data,finance}
  features/           Dashboard, SeriesPage, ProjectPage, ScriptEditor, SceneInspector,
                      Studio, RecordingMode, ResearchDesk, SupplierWorkspace, AssetLibrary…
  components/         shell, modals, asset picker
```

## Not included yet

- **MP4 rendering** (Priority 4 "optional"). Recording Mode + screen capture is the supported path; the canvas is a fixed 1080×1920, so a headless renderer can be added later.
- Maps are stylised, not real geography.
- Browsers can clear site storage; export backups regularly.
