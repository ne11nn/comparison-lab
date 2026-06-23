# Comparison Lab template

A single, dependency-free comparison board. Drop it into any project, point it at a `data.json`, and you have a shareable A/B board: variants as sticky-note cards, objective badges, pick + feedback, and a one-click export of the human's choices.

## Files

| File | What it is |
| --- | --- |
| `comparison-lab.html` | The whole app. Inline CSS + vanilla JS, no build step, no network. Mobile-first responsive. |
| `data.sample.json` | A working dataset that exercises every content kind (incl. a `content.raw` and a `content.views` toggle). Copy it to `data.json` and edit. |
| `render-artifacts.example.mjs` | Copy-and-adapt Node helper for rendering real domain artifacts (notation, charts, diagrams) into the board: bundle your renderer, inline a glyph font, extract inline SVG in headless chromium, inject into the board, screenshot. Edit the `ADAPT THIS` blocks. |

## How to use it

1. Copy `comparison-lab.html` and `data.sample.json` into the place you want to serve from.
2. Rename `data.sample.json` to `data.json` and replace its contents with your variants (schema below).
3. Open it:
   - **Served over http(s)** (recommended) — `data.json` is fetched automatically. Any static host works (`python3 -m http.server`, a Vercel/Netlify drop, an existing dev server). Picks + notes persist in `localStorage`.
   - **By double-clicking the file (`file://`)** — browsers block `fetch()` of a sibling file, so paste your dataset into the `<script id="inline-data">` block near the bottom of the HTML. The board renders from that. (The file ships with a tiny inline placeholder so it never renders blank.)
4. Hand the link/file to the human. They Pick winners, leave notes, and click **Export picks + feedback** to copy a Markdown or JSON summary back to you.

## Data schema

Top-level object:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Board title + the `localStorage` key. |
| `intro` | string | no | One or two lines under the title. |
| `subjects` | array | yes | The controlled inputs you flip between. Each `{ id, label }`. The switcher shows one button per subject; the board shows only that subject's rows. |
| `rows` | array | yes | One comparison per row (see below). |

Each **row** (one controlled comparison — a frozen input, several variant approaches):

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `subject` | string | yes | Must match a `subjects[].id`. |
| `title` | string | yes | What this row compares. |
| `goal` | string | yes | The frozen input + the question. Start it with `FROZEN INPUT:` — that lead is auto-bolded. State exactly what is held constant and what single dimension varies. |
| `variants` | array | yes | 2-6 genuinely distinct approaches (see below). |

Each **variant** (one sticky note):

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `label` | string | yes | Short variant name, e.g. `A · Solid fill`. |
| `technique` | string | yes | One line naming the actual approach/technique. Not a parameter value — a named method. |
| `content` | object | yes | The real output. Dispatched on `content.kind` (see content kinds). |
| `badges` | array | no | Objective metrics (see badges). Omit if nothing is measurable. |

### Content kinds (`content.kind`)

| `kind` | Required fields | Renders as |
| --- | --- | --- |
| `html` | `value` (HTML string) | Inline HTML preview — live buttons, layouts, components. **Also the reliable way to embed a rendered SVG** (notation, charts, diagrams): drop the `<svg>…</svg>` markup straight in. The browser re-applies the SVG namespace in the DOM, so glyph fonts and shapes render. |
| `code` | `value` (code string), `language` (optional) | A `<pre><code>` block. Gets a **⧉ Copy** button. |
| `image` | `value` (URL or `data:` URI), `alt` (optional) | An `<img>`. Gets an **⤢ Open** button. Use `data:image/svg+xml;utf8,...` to stay offline. Gotcha: an SVG from `el.outerHTML` usually loses its `xmlns` and renders broken in an `<img>` — for rendered SVG prefer the `html` kind, or serialize with `XMLSerializer` and add `xmlns="http://www.w3.org/2000/svg"` (see `render-artifacts.example.mjs` and `reference.md` §6). |
| `iframe` | `value` (URL) **or** `srcdoc` (HTML string), `alt` (optional) | A sandboxed `<iframe>` (`allow-scripts`). Gets **⤢ Open**. |
| `audio` | `synth: { type, notes:[Hz], duration }` **or** `value` (audio URL) **or** `tracks: [...]` | A **▶ Play** button for a single source (`synth`/`value`), or a **scrollable player dialogue** when `tracks` is given (see below). |
| `passfail` | `results: [{ name, pass }]` | A checklist with green ✓ / red ✗ markers. For test/eval variants. |

### Multiple views of one artifact (`content.views`)

A variant can carry an arbitrary set of **named views** of the same output — e.g. Notation / Piano-roll / Audio / Raw / Diff. Set `content.views` to an array; each entry is a content object plus a `label` (and optional `hint` for its tooltip). The card grows a small pill toggle and shows the **first view by default**.

```json
"content": {
  "views": [
    { "label": "Notation",   "kind": "html",  "value": "<svg ...inline...></svg>" },
    { "label": "Piano-roll", "kind": "image", "value": "data:image/svg+xml;utf8,..." },
    { "label": "Audio",      "kind": "audio", "synth": { "type": "sine", "notes": [440], "duration": 0.3 } },
    { "label": "Raw",        "kind": "code",  "language": "json", "value": "{ ... }" }
  ]
}
```

Rules the board enforces for you:

- **The toggle auto-hides when there is ≤1 view** — a lone view just renders, no pills.
- **Byte-identical views collapse.** If two views would render the same thing, the duplicate is dropped so a no-op toggle never appears. Only show a view when it *genuinely* differs — a fake toggle is worse than none.
- Per-view **Copy/Open** buttons follow the active view (Copy for `code`, Open for `image`/`iframe`).

### Raw-vs-processed (`content.raw`, the 2-view shortcut)

`content.raw` still works and is the shortcut for the common 2-view case: the processed artifact (the base `content` fields) next to the raw generator output. It is treated as `views: ["Processed", "Raw"]`. Use it when a transform sits between generation and what the human sees, so the human can tell which stage caused a bad result.

```json
"content": {
  "kind": "image", "value": "data:image/svg+xml;utf8,...processed...", "alt": "after recolor",
  "raw": { "kind": "image", "value": "data:image/svg+xml;utf8,...raw...", "alt": "raw model output" }
}
```

The card shows a **Processed / Raw** toggle. Omit `raw` (and `views`) and no toggle appears. If processed and raw are identical, the toggle collapses (no point showing it). For 3+ views, use `content.views`.

### Audio with multiple renditions (`content.tracks`)

When a card has several renditions to A/B — the original seed, a processed playback, the raw generator output — give the `audio` content a `tracks` array instead of a single `synth`/`value`. The card renders a **scrollable player dialogue**: a list of big tap-target rows, each with a live status line (idle → Playing… → idle, or an error/fallback line). **Only one track sounds at a time** across the whole board; a footer **■ Stop** halts whatever is playing.

```json
"content": {
  "kind": "audio",
  "tracks": [
    { "label": "Original seed",       "synth": { "type": "sine", "notes": [262, 294, 330], "duration": 0.5 }, "hint": "the input melody" },
    { "label": "Processed playback",  "value": "data:audio/wav;base64,...", "badge": "translated" },
    { "label": "Raw model output",    "value": "data:audio/wav;base64,...", "badge": "raw", "fallback": true, "hint": "CA2's own event stream" }
  ]
}
```

| Track field | Type | Required | Notes |
| --- | --- | --- | --- |
| `label` | string | yes | The row's name. |
| `synth` **or** `value` | object / string | yes | Same as the single-audio kind: a WebAudio `synth` (offline) or an audio URL / `data:` URI. |
| `hint` | string | no | Shown as the row's idle status (defaults to "Tap to play"). |
| `badge` | string | no | A small pill next to the label (e.g. "raw", "translated"). |
| `fallback` | boolean | no | Marks this rendition as the never-silent synth fallback — the row's status reads "Playing (synth — samples blocked)". |

### Badges

Each badge is one objective metric. Color goes green (good) → red (poor) automatically from where `value` sits in `[min, max]` and which direction is good.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `label` | string | yes | Short metric name. |
| `value` | number \| string | yes | The measurement. |
| `goodIsLow` | boolean | yes for color | `true` = lower is better (latency, distance, bundle size). `false` = higher is better (pass-rate, contrast). |
| `min`, `max` | number | yes for color | Range used to position `value` for the color ramp. Without both, the badge renders neutral grey. |
| `format` | `"percent"` | no | Shows `value` as a percentage (expects `value` in `0..1`). |
| `unit` | string | no | Appended to the number, e.g. `"s"`, `":1"`, `"kb"`. |
| `hint` | string | no | Tooltip on hover — say what the metric means. |

## Export format

The **Export picks + feedback** button opens a panel with the human's choices as **Markdown** (winners grouped by row) or **JSON** (`{ title, picks: [{ subject, row, variant, picked, note }] }`). Both are copyable. This is what comes back to the assistant to deepen the winners.
