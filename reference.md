# Comparison Lab — reference

Deep material for the `comparison-lab` skill. Read the section you need; SKILL.md is the workflow.

## 1. Designing genuinely distinct variants

This is the part that decides whether the comparison is worth anything. A board of near-duplicates wastes the human's time and teaches nothing.

**The test:** could you describe two variants with the same sentence and only swap a number? If yes, they are not distinct — collapse them. "Temperature 0.8" vs "temperature 1.2" is one approach sampled twice, not two approaches. "Greedy decode" vs "beam search" vs "nucleus sampling" are three approaches.

**Each variant must be a named technique** — something you could point to in a doc, a paper, a design system, or a well-known practice. Name it in the `technique` line. If you cannot name it, you probably do not have a real variant.

### Research IS the calibration step

When the domain has a literature or an established set of practices, research the real techniques BEFORE you design the variants. Guessing the menu from imagination over- or under-shoots every time. Concrete research prompts by domain:

| Domain | Research prompt to run first |
| --- | --- |
| Algorithm / solution approach | "established approaches to <problem> and their tradeoffs" — pull the canonical 3-5 named methods. |
| UI / component | "<component> design patterns" + the relevant design systems (Material, HIG, Carbon) for the named emphasis levels / variants. |
| Test / eval strategy | "testing strategies for <code-shape>" — example-based vs property-based vs fuzzing vs mutation vs golden-file. |
| Generated media | the model/tool's own docs for sampling modes, plus "<medium> generation techniques" for post-processing options. |
| Prompt / agent design | known prompting patterns (few-shot, CoT, self-consistency, tool-forcing, decomposition) — each is a variant. |

Aim for **2-6 variants per row**. Below 2 there is nothing to compare; above ~6 the board stops being scannable.

### Controlled comparison

Freeze every input except the one dimension under test. Same seed, same scenario, same prompt, same copy, same data — across every card in a row. State the frozen inputs explicitly in the row's `goal` (lead with `FROZEN INPUT:`). If two cards differ in more than one way, you cannot attribute a difference to anything. One row = one varied dimension.

## 2. Rendering each modality

Pick the `content.kind` that shows the variant as the human would actually experience it. Show the real artifact, never a description of it.

| Modality | `kind` | How to populate | Notes |
| --- | --- | --- | --- |
| Source code / config | `code` | `value` = the actual code, `language` for the label. | Keep it to the part under comparison; the human reads it, so trim noise. Ships a Copy button. |
| UI / component | `html` | `value` = real, self-contained HTML (inline styles). | It renders live — real buttons, real layout. Keep styles inline so nothing leaks between cards. For a bigger/interactive preview use `iframe` with `srcdoc`. |
| Full page / sandboxed app | `iframe` | `value` = URL, or `srcdoc` = an HTML document string. | Sandboxed (`allow-scripts`). Use for anything that needs its own document or scripts. |
| Image / diagram / generated art | `image` | `value` = URL or `data:` URI. | Prefer a `data:` URI (inline SVG or base64) so the board stays offline and shareable as one file. Ships an Open button. |
| Audio / earcon / music | `audio` | `synth: { type, notes:[Hz], duration }` for a generated tone, `value` = an audio URL/`data:` URI, or `tracks: [...]` for several renditions. | `synth` uses WebAudio — zero files, plays on click. Use a real audio source when you have rendered output. For multiple renditions of one card (seed vs. processed vs. raw), use `tracks` — it renders the scrollable player dialogue, one-at-a-time playback with status lines (§9). |
| Test / eval results | `passfail` | `results: [{ name, pass }]`. | Green ✓ / red ✗ checklist. Pair with a pass-rate badge. |
| Text / copy / prose | `html` | `value` = the text wrapped in a `<p>` or `<div>`. | Treat as a UI fragment; lets you keep formatting. |
| Data / numbers | `html` (a small table) + `badges` | Put the headline numbers in badges; a table in `html` if detail matters. | Badges do the comparison work; the table is backup detail. |

### Isolating a confound (raw vs processed)

The generalized lesson from the origin case: **when a transform/pipeline sits between generation and what the human sees, render the raw artifact next to the processed one** so the human can tell which stage is responsible for a bad result. Add a `raw` object inside `content` (same shape as a content object) and the card grows a Processed / Raw toggle. Use it whenever a pipeline could distort a variant — a translation layer, a recolor/normalize pass, a post-processor, a serializer, a compression step. Without it, a bad card is ambiguous: you cannot tell if the generator or the pipeline failed.

`content.raw` is the 2-view shortcut. For 3+ views of one artifact (Notation / Piano-roll / Audio / Raw / Diff), use `content.views` — see §7.

## 3. Objective badges

Where anything is measurable, attach a badge so picking is evidence-based, not vibes. The board colors each badge green→red automatically from `value`, `min`, `max`, and `goodIsLow`. Always set `goodIsLow` and the `min`/`max` range, or the badge renders neutral grey (no signal).

Good metrics by domain: distance-from-target, repetition, pass-rate, defects-caught, runtime/latency, bundle/asset size, contrast ratio, on-brand/palette-match, lines of code, token count, memory. Pick metrics that actually discriminate between the variants — a metric identical across all cards is noise.

## 4. Full `data.json` schema

See `template/README.md` for the field-by-field schema (top-level, row, variant, content kinds, raw, badges) and the export format. The reference implementation of the schema lives in `template/data.sample.json` — it exercises every content kind (`html`, `code`, `passfail`, `image` with raw-vs-processed, `audio` via synth) across two subjects, and is the fastest way to see a working dataset.

## 5. Worked example — the origin case ("Solution Comparison Lab")

The skill generalizes a real lab built for Intonada, a music-notation + AI tool. The task was to compare AI approaches for four music operations (vary, harmonize, arrange, extend) and pick the best per operation.

What it got right, mapped to this skill's principles:

- **Genuine variants, not knobs.** The first instinct was "compare 5 temperatures." That was rejected. The real board compared five *named techniques* for "make this melody sadder": `baseline` (the current engine), `seed-faithful` (tight controls that fight drift), `curated` (sample a pool, pick the closest by distance), `mode-mixture` (recolor to parallel minor — the clearest "sadder"), and `ornamentation` (fill the skeleton with passing tones). Five approaches, each describable on its own terms.
- **Controlled comparison.** Preset seeds + preset prompts were frozen; the only thing that varied down a row was the method. One generation run was frozen into a fixture so the comparison was stable.
- **Objective badges.** Each cell carried distance-from-seed and repetition badges, color-coded, so "which is best" had evidence behind it.
- **Raw vs processed — the key insight this skill generalizes.** Every engine cell played CA2's *raw* audio (synthesized straight from the model's own event stream) next to Intonada's *translated* playback, with a translation-match badge. That A/B revealed when a bad result was the generator's fault vs the translation layer's — the translation step was sometimes erasing the very change being tested. Without the raw-vs-processed pairing, that confound stays invisible and you "fix" the wrong stage.
- **Real-content gate.** Every cell rendered actual decoded notes + real audio — never a stub or a byte-size check.
- **Checkpoint discipline.** The riskiest slice (scaffold + the vary operation, which proved the whole render/playback/fixture pipeline) was built first and shown before scaling to the other three operations.
- **Close the loop.** The human picked winners per operation and left feedback; the winners were then deepened.

The takeaway that became this skill: a comparison board is a direction-finding instrument. Its value comes from genuine variants, frozen inputs, objective badges, and rendering the real artifact — plus showing raw-vs-processed whenever a pipeline could be hiding the truth.

## 6. Rendering real domain artifacts (notation, charts, diagrams)

When a variant's output is a rendered artifact — music notation, a chart, a graph, a CAD diagram — show the *actual rendered thing*, not a description or a screenshot link. The reliable, offline path is: render to an `<svg>` in a headless page, grab `svg.outerHTML`, and embed it via the **`html` content kind**. `template/render-artifacts.example.mjs` is a copy-and-adapt harness that does the whole loop; this section is the why behind it.

### Embed inline SVG via the `html` kind — not an `<img>` data-URI

Put the `<svg>…</svg>` markup straight into `content.value` with `kind: "html"`. The board injects it into the live DOM, where the browser re-applies the SVG namespace, so glyphs and shapes render. Wrap it so it scales to the card:

```js
const content = {
  kind: "html",
  value: `<div style="background:#fff;border-radius:6px;padding:6px 2px;overflow-x:auto">`
       + svgOuterHTML.replace("<svg ", '<svg style="max-width:100%;height:auto;display:block" ')
       + `</div>`,
};
```

**The xmlns gotcha (this exact bug bit the worked example's first attempt).** A DOM element's `outerHTML` usually DROPS the `xmlns="http://www.w3.org/2000/svg"` namespace. Dropped into `<img src="data:image/svg+xml,...">` it renders broken/blank, because an `<img>` parses the SVG as a standalone document that *requires* the namespace. Two ways out, in order of preference:

1. Use the `html` kind (above). The DOM supplies the namespace. Simplest and what the harness does.
2. If you genuinely need an `<img>` data-URI, serialize with `XMLSerializer` AND ensure the root has the namespace:
   ```js
   let s = svgEl.outerHTML;
   if (!/xmlns=/.test(s)) s = s.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
   const dataUri = "data:image/svg+xml;utf8," + encodeURIComponent(s);
   ```

### Offline glyph fonts (VexFlow/Bravura and friends) — or you get tofu

Glyph-based renderers draw noteheads, clefs, and accidentals as `<text font-family="Bravura">`. If the font is missing, those become empty boxes (tofu). Three rules:

1. **Inline the font as a base64 `@font-face`** so the board stays a single offline file:
   ```js
   const b64 = fs.readFileSync("Bravura.woff2").toString("base64");
   const FONT_CSS = `@font-face{font-family:'Bravura';src:url(data:font/woff2;base64,${b64}) format('woff2');font-display:block}`;
   ```
2. **The font must be present on BOTH pages** — the render page (or the renderer measures glyph metrics against a fallback and lays out wrong) AND the board page (or the embedded SVG `<text>` shows tofu). Inject `FONT_CSS` into the headless render page's `<head>`, and inject it again into the board template (`tpl.replace("</head>", "<style>"+FONT_CSS+"</style></head>")`).
3. **Await the font before rendering and before screenshotting.** `document.fonts.ready` alone is not enough for a not-yet-requested font — explicitly `load()` it (italic too if the renderer uses it):
   ```js
   await document.fonts.load("40px Bravura");
   await document.fonts.load("italic 40px Bravura");
   await document.fonts.ready;
   ```

### The headless render + screenshot harness

The reusable pattern (full version in `render-artifacts.example.mjs`):

- **Bundle the project's own renderer** with esbuild so it runs in the browser and exposes an API on `window`:
  `esbuild entry.js --bundle --format=iife --platform=browser --global-name=MYRENDERER --outfile=bundle.js`, then `page.addScriptTag({ content: bundle })`. Reusing the project's real renderer (not a reimplementation) is what makes the artifact trustworthy.
- **Launch chromium via `playwright-core` with an explicit `executablePath`.** `playwright-core` ships no browser binaries. Point at the installed `chrome-headless-shell`, and **glob the version-stamped directory** (`chromium_headless_shell-XXXX`) rather than hard-coding it — the version drifts every release, and `npx playwright install` is a dead end against that skew. Install the shell once with `npx playwright-core install chromium-headless-shell`. Use `args: ["--no-sandbox"]` in a container.
- **Render one artifact:** create a div, call your renderer into it, read `div.querySelector("svg").outerHTML`, remove the div. Return an `ERR:` sentinel on failure so you can count render errors instead of shipping blank cards.
- **Open the board over `file://` using the inline-data fallback.** Inject the dataset into the `<script id="inline-data">` block (regex-replace its contents) and also write a sibling `data.json`. Then `page.goto("file://" + outDir + "/index.html")` — no server needed (`fetch` of a sibling file is blocked on `file://`, which is exactly what the inline block is for).
- **Screenshot:** `page.screenshot({ fullPage: true })` for the whole board; for a legible single card, tag its container with a `data-shot` attribute (find it by the variant's label text, climb to the element that has a Pick button and is wide enough) and `page.locator("[data-shot=...]").screenshot()`. Use `deviceScaleFactor: 2` for crisp output and `waitForTimeout(~200)` after navigation so inline SVGs and glyphs settle.

### Metric-vs-artifact honesty

Render the real artifact next to its metric badges and **let disagreements be visible — that surfacing is the point.** In the worked example a card's notation plainly showed a lowered 3rd (the flat was right there in the staff) while its `distance` badge read 0. The contradiction exposed that the distance metric was ignoring the accidental field — a real bug the numbers alone would have hidden. Do not paper over it: do not hide the artifact behind the number, and do not tune the number to match the picture. A board that only shows badges is a board that can lie; a board that shows the artifact too cannot.

## 7. The `content.views` schema (N named views)

A variant can show an arbitrary set of named views of the same output. Set `content.views` to an array; each entry is a content object (any `kind`) plus a `label` and an optional `hint`:

```json
"content": {
  "views": [
    { "label": "Notation",   "kind": "html",  "value": "<svg ...inline...></svg>" },
    { "label": "Piano-roll", "kind": "image", "value": "data:image/svg+xml;utf8,...", "hint": "time × pitch grid" },
    { "label": "Audio",      "kind": "audio", "synth": { "type": "sine", "notes": [440, 523], "duration": 0.4 } },
    { "label": "Raw",        "kind": "code",  "language": "json", "value": "{ \"events\": [...] }" }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `views` | array | — | Lives inside `content`. Each entry = a content object + `label` (+ optional `hint`). |
| `views[].label` | string | yes | The pill's text. |
| `views[].hint` | string | no | Tooltip on the pill. |
| `views[].*` | — | yes | All the usual content fields for that view's `kind` (`value`, `language`, `synth`, `results`, `alt`, …). |

Behavior the board guarantees:

- **First view is the default.**
- **Toggle auto-hides at ≤1 view** — a single view renders with no pills.
- **Byte-identical views collapse** — the board compares each view's rendering fields (ignoring `label`/`hint`); a duplicate is dropped so a no-op toggle never shows. Design for a *genuine* difference; the collapse is a safety net, not a license to ship identical views.
- **Per-view content actions** — Copy (for `code`) and Open (for `image`/`iframe`) follow the active view.

Back-compat: `content.raw` is unchanged and is treated as `views: [{label:"Processed", ...base}, {label:"Raw", ...raw}]`. Use `raw` for the simple 2-view pipeline case; use `views` for 3+ or non-pipeline view sets. Do not set both — `views` wins if you do.

**Principle: only show a toggle when there is a genuine difference.** In the worked example the processed and raw notation were pitch-identical (the transform was faithful), so the toggle was correctly dropped. A no-op toggle is worse than none — it implies a difference that isn't there.

## 8. Mobile-first checklist

The board must be genuinely usable on a phone, while keeping the desktop look. The template ships this; verify it when you adapt anything:

- [ ] **Cards collapse to a single column** on narrow screens; cards sit straight and align edge-to-edge.
- [ ] **Tap targets ≥40px** — Pick / Feedback / Copy / Open, the view-toggle pills, the subject switcher, and Reset / Export all meet 40px min-height on mobile.
- [ ] **The subject switcher stays reachable** — it leads the toolbar inside the sticky header, and toolbar groups wrap instead of overflowing off-screen.
- [ ] **Body text stays readable** — base ≥15px; intro, goal, technique, badges, and the feedback textarea stay ≥13–14px on mobile (never the desktop 11–12px).
- [ ] **The export modal fits the small viewport** — padding shrinks, the sheet uses up to ~90vh.
- [ ] **Touch + reduced-motion respected** — everything is tappable (not hover-dependent), and `prefers-reduced-motion` disables the hover transforms.

If you screenshot for the checkpoint, take one at a phone width (e.g. 390px) as well as desktop.

## 9. Comparing audio / playback variants

When the variants are renditions of the same musical idea — a seed melody vs. each engine's output, or a processed playback vs. its raw event stream — a single inline ▶ button is the wrong instrument. It crowds the card, gives no status, and on a phone it silently fails. The reference implementation shipped this session generalizes the pattern: `projects/intonada/site/lib/lab/labPlayer.ts` (the audio engine) and `projects/intonada/site/components/edu/lab/LabPlayerSheet.tsx` (the dialogue UI).

### The scrollable player dialogue

Each card's renditions open into a **scrollable player dialogue** — a bottom-sheet on mobile, a centred card on desktop — instead of one inline play button. Inside, every rendition of that card is a **track row**: a big tap target (≥40px) showing the rendition's label, an optional badge, and a live status line. The status cycles through:

- **idle** — the hint, or "Tap to play"
- **loading** — "Loading sound…" (a spinner on the row's play glyph)
- **playing** — "Playing…"
- **fallback** — "Playing (synth — samples blocked)" — the never-silent oscillator path fired
- **error** — "Could not play — tap to retry"

A footer **Stop** control halts whatever is sounding. Crucially, **only ONE track sounds at a time** — the engine enforces it (one module-level `active` handle, stopped before the next start) and the sheet mirrors that single-active state, so tapping a second row stops the first. See `LabPlayerSheet.tsx` for the row markup + `STATUS_TEXT` map and the `toggle()` single-active logic; `labPlayer.ts` for the `active` enforcement.

### Never-silent audio discipline

Play must never be silent — a dead button is worse than a degraded one. The engine (`loadInstrument` in `labPlayer.ts`) races the soundfont load against a timeout (~6s) and, on failure or stall, falls back to a **native-oscillator synth** so something always sounds:

- **Race against a timeout.** `withTimeout(createInstrument(...), 6000, …)`; on reject, return `createSynthFallback(...)`. The old player let the load reject, `playScore` threw, an empty catch swallowed it, and the button was dead.
- **Prefer a single-file soundfont over a multi-file sample set.** The lab uses the one-request gleitz soundfont, not smplr's ~80-file Salamander set — one request survives a phone / filtered network where 80 will not.
- **Surface the fallback.** Return a `usedFallback` flag from the play call and render it as the "synth — samples blocked" status, so the listener knows they're hearing the oscillator, not the real instrument.

### First-gesture audio unlock

The cold dynamic `import('tone')` plus sample fetch takes long enough that, on iOS Safari, the user gesture has **already expired** by the time `ctx.resume()` runs — the classic "I press play but nothing happens" on a phone. Fix it by warming on the FIRST page-level `pointerdown`: call `Tone.start()` / `ctx.resume()` and pre-fetch the soundfont into cache (connected to a 0-gain sink so warming is inaudible). See `warmLabAudio()` in `labPlayer.ts` — best-effort and idempotent, it caches the `import('tone')` promise so the first real Play pays no cold-eval cost during its gesture.

### Offline audio gate (verification)

A render proves nothing about sound, and a board that "works" only because the test machine has connectivity is a lie waiting to ship. **Verify the audio actually sounds with the sample source blocked.** In Playwright:

1. **Instrument the audio nodes via an init script** before navigation — wrap both `AudioBufferSourceNode.prototype.start` and `OscillatorNode.prototype.start` and count calls, so you can tell which path produced sound:
   ```js
   await page.addInitScript(() => {
     window.__audio = { buffer: 0, osc: 0 };
     const b = AudioBufferSourceNode.prototype.start;
     AudioBufferSourceNode.prototype.start = function (...a) { window.__audio.buffer++; return b.apply(this, a); };
     const o = OscillatorNode.prototype.start;
     OscillatorNode.prototype.start = function (...a) { window.__audio.osc++; return o.apply(this, a); };
   });
   ```
2. **Block the sample CDN, allow localhost** — force the fallback path:
   ```js
   await page.route('**/*', r => /localhost/.test(r.request().url()) ? r.continue() : r.abort());
   ```
3. **Click Play, then assert the oscillator fired** — `expect(await page.evaluate(() => window.__audio.osc)).toBeGreaterThan(0)`. With the CDN blocked, `osc` must increment (the synth saved Play); served normally, `buffer` increments instead. Never trust a render on a machine that happens to have connectivity — the offline gate is what catches a silently-broken Play.
