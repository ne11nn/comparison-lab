/**
 * render-artifacts.example.mjs — render real domain artifacts into a comparison board.
 *
 * THIS IS A COPY-AND-ADAPT STARTING POINT, NOT A MAGIC GENERIC TOOL.
 * It is the cleaned, generalized version of the harness that built the Intonada
 * music-notation demo. Copy it next to your board, then edit the blocks marked
 * "ADAPT THIS" — they are the only project-specific parts. Everything else (font
 * inlining, headless render, SVG extraction, inline-data injection, screenshots)
 * is reusable as-is.
 *
 * What it does, end to end:
 *   1. Bundles YOUR renderer so it runs in a headless browser (technique: esbuild IIFE).
 *   2. Inlines a glyph font as a data-URI @font-face so noteheads/clefs/etc. are not
 *      tofu boxes — on BOTH the render page AND the board page (technique: offline fonts).
 *   3. Renders each artifact to an <svg> in headless chromium and extracts svg.outerHTML.
 *   4. Embeds each SVG via the `html` content kind (inline SVG — the reliable path).
 *   5. Injects the dataset into the board's <script id="inline-data"> block (works on file://).
 *   6. Screenshots the full board and a cropped single card for legibility.
 *
 * WHY inline SVG (`html` kind), not <img src="data:image/svg+xml,...">:
 *   A DOM element's `outerHTML` usually DROPS the SVG namespace. Dropped into an <img>
 *   data-URI it renders broken/blank. The `html` content kind injects the markup into
 *   the live DOM where the browser re-applies the SVG namespace, so it just works.
 *   If you MUST use an <img> data-URI, serialize with XMLSerializer AND ensure the root
 *   carries xmlns="http://www.w3.org/2000/svg" (see serializeSvgForImg below).
 *
 * Prereqs (install once in the project whose renderer you are bundling):
 *   npm i -D esbuild
 *   npm i playwright-core            # NOT `playwright` — see SHELL note below
 *
 * Run:  node render-artifacts.example.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* ──────────────────────────────────────────────────────────────────────────
 * ADAPT THIS (1/4) — paths & project wiring
 * ────────────────────────────────────────────────────────────────────────── */
const PROJECT   = "/abs/path/to/your/project";          // repo whose renderer you bundle
const BOARD_TPL = path.join(__dirname, "comparison-lab.html"); // the skill template
const OUT_DIR   = "/tmp/my-comparison-board";            // where the built board is written

// Your renderer's source entry. esbuild bundles it to an IIFE that hangs an API on
// `window`. Adapt the entry path and the global name. The entry file should do
// something like:  window.MYRENDERER = { render }   (see RENDER_GLOBAL below).
const RENDERER_ENTRY  = path.join(PROJECT, "src/render-entry.js");
const RENDER_GLOBAL   = "MYRENDERER";  // the window.<name> your bundle exposes
const BUNDLE_OUT      = "/tmp/_renderer-bundle.js";

// The glyph font your renderer draws text with (VexFlow → Bravura, etc.).
// Use woff2 if you have it. If your artifacts are plain SVG shapes (no <text> in a
// special font), you can delete the whole font path and the @font-face injection.
const FONT_FAMILY = "Bravura";
const FONT_FILE   = path.join(PROJECT, "assets/fonts/Bravura.woff2");
const FONT_MIME   = "font/woff2"; // use "font/woff" for .woff, "font/ttf" for .ttf

// playwright-core ships no browser binaries, so point at the installed headless
// shell explicitly. The version dir (chromium_headless_shell-XXXX) drifts every
// Playwright release, so GLOB it rather than hard-coding — `npx playwright install`
// is a dead end here because of that version skew. Adapt the cache root if needed.
const PW_CACHE = process.env.PLAYWRIGHT_BROWSERS_PATH
  || path.join(process.env.HOME || "/root", ".cache/ms-playwright");

/* ──────────────────────────────────────────────────────────────────────────
 * Reusable plumbing — usually no edits needed below the next ADAPT block.
 * ────────────────────────────────────────────────────────────────────────── */

// Find the chrome-headless-shell binary regardless of the version-stamped dir.
function findHeadlessShell() {
  const roots = fs.existsSync(PW_CACHE)
    ? fs.readdirSync(PW_CACHE).filter((d) => d.startsWith("chromium_headless_shell"))
    : [];
  for (const d of roots.sort().reverse()) { // newest version dir first
    for (const rel of [
      "chrome-headless-shell-linux64/chrome-headless-shell",
      "chrome-headless-shell-mac/chrome-headless-shell",
      "chrome-headless-shell-win64/chrome-headless-shell.exe",
    ]) {
      const p = path.join(PW_CACHE, d, rel);
      if (fs.existsSync(p)) return p;
    }
  }
  throw new Error(
    `No chrome-headless-shell under ${PW_CACHE}. Install once with:\n` +
    `  npx playwright-core install chromium-headless-shell`
  );
}

// Build the @font-face CSS with the font inlined as a base64 data-URI. font-display:block
// keeps glyphs hidden until the font loads (no tofu flash). Returns "" if no font.
function fontFaceCss() {
  if (!FONT_FILE || !fs.existsSync(FONT_FILE)) return "";
  const b64 = fs.readFileSync(FONT_FILE).toString("base64");
  return `@font-face{font-family:'${FONT_FAMILY}';src:url(data:${FONT_MIME};base64,${b64}) format('${
    FONT_MIME.split("/")[1].replace("ttf", "truetype")
  }');font-display:block}`;
}

// Bundle the project renderer to a browser IIFE that exposes RENDER_GLOBAL on window.
function bundleRenderer() {
  const esbuild = path.join(PROJECT, "node_modules/.bin/esbuild");
  execFileSync(esbuild, [
    RENDERER_ENTRY,
    "--bundle",
    "--format=iife",
    "--platform=browser",
    `--global-name=${RENDER_GLOBAL}`, // window.<RENDER_GLOBAL> = module.exports
    `--outfile=${BUNDLE_OUT}`,
  ], { stdio: "inherit" });
  return fs.readFileSync(BUNDLE_OUT, "utf8");
}

// Optional escape hatch: serialize an SVG element string for an <img> data-URI
// the SAFE way (xmlns present). Prefer the `html` kind over this — kept for the
// rare case you truly need an <img>.
export function serializeSvgForImg(svgMarkup) {
  let s = svgMarkup;
  if (!/xmlns=/.test(s)) s = s.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" `);
  return "data:image/svg+xml;utf8," + encodeURIComponent(s);
}

// Wrap an extracted SVG so it scales to the card and scrolls if wide. Embedding via
// the `html` content kind means the board re-applies the SVG namespace in the DOM.
function svgToContent(svgMarkup) {
  const responsive = String(svgMarkup).replace(
    "<svg ",
    '<svg style="max-width:100%;height:auto;display:block" '
  );
  return {
    kind: "html",
    value: `<div style="background:#fff;border-radius:6px;padding:6px 2px;overflow-x:auto">${responsive}</div>`,
  };
}

async function main() {
  const SHELL    = findHeadlessShell();
  const FONT_CSS = fontFaceCss();
  const bundle   = bundleRenderer();
  const { chromium } = require(path.join(PROJECT, "node_modules/playwright-core"));

  const browser = await chromium.launch({ executablePath: SHELL, args: ["--no-sandbox"] });
  // deviceScaleFactor:2 → crisp screenshots. The render page needs the SAME font CSS
  // as the board, or the renderer measures glyphs against a missing font.
  const page = await browser.newPage({ viewport: { width: 1380, height: 1000 }, deviceScaleFactor: 2 });
  await page.setContent(
    `<!doctype html><html><head><style>${FONT_CSS}</style></head><body style="margin:0;background:#fff"></body></html>`
  );

  // CRITICAL: wait for the glyph font to actually load before rendering, or the
  // renderer lays out against fallback metrics and you get boxes/tofu.
  await page.evaluate(async (fam) => {
    try {
      if (fam) { await document.fonts.load(`40px ${fam}`); await document.fonts.load(`italic 40px ${fam}`); }
      await document.fonts.ready;
    } catch (e) { /* no-op if Font Loading API is unavailable */ }
  }, FONT_FAMILY);

  await page.addScriptTag({ content: bundle });

  /* ────────────────────────────────────────────────────────────────────────
   * ADAPT THIS (2/4) — how to render ONE artifact to an <svg> string.
   * Replace window.MYRENDERER.render(...) with your renderer's actual call.
   * It must draw into the given container; we then grab the <svg> outerHTML.
   * ──────────────────────────────────────────────────────────────────────── */
  async function renderArtifact(spec) {
    const ok = await page.evaluate((g) => !!(window[g] && window[g].render), RENDER_GLOBAL);
    if (!ok) throw new Error(`bundle did not expose window.${RENDER_GLOBAL}.render`);
    return page.evaluate(async ({ spec, g }) => {
      const id = "r" + Math.random().toString(36).slice(2);
      const div = document.createElement("div");
      div.id = id; document.body.appendChild(div);
      try {
        // ADAPT: your renderer's signature. Example mirrors VexFlow-style render(data, mountId, opts).
        await window[g].render(spec, id, { pageWidth: 240 });
      } catch (e) { div.remove(); return "ERR:" + (e && e.message); }
      const svg = div.querySelector("svg");
      const out = svg ? svg.outerHTML : ""; // outerHTML: the reliable extraction path
      div.remove();
      return out;
    }, { spec, g: RENDER_GLOBAL });
  }

  /* ────────────────────────────────────────────────────────────────────────
   * ADAPT THIS (3/4) — build the dataset (schema in template/README.md).
   * Pull your real generator output, render each artifact, attach badges.
   * Below is a worked shape: one row of variants, each a rendered SVG +
   * objective badges. Swap the fixture/loop for your data.
   *
   * Metric-vs-artifact honesty: render the REAL artifact next to the metric
   * badges. If a badge disagrees with what the notation/chart plainly shows,
   * let that contradiction be visible — surfacing it is the point.
   *
   * N-view toggle: to offer multiple views of one artifact (e.g. Notation /
   * Piano-roll / Raw), set content.views = [{ label, ...contentObject }, ...]
   * instead of a single content object. Only show a view when it GENUINELY
   * differs — identical views auto-collapse and a no-op toggle never renders.
   * ──────────────────────────────────────────────────────────────────────── */
  const fixture = require(path.join(PROJECT, "fixtures/lab-fixture.json")); // ADAPT
  const round = (x) => (x == null ? undefined : Math.round(x * 100) / 100);

  const subjects = fixture.seeds.map((s) => ({ id: s.id, label: s.label }));
  const rows = [];
  let renderErrs = 0;

  for (const seed of fixture.seeds) {
    const variants = [];
    for (const m of fixture.results[seed.id]) {
      const svg = await renderArtifact(m.artifactSpec); // ADAPT: your per-variant input
      if (String(svg).startsWith("ERR:")) { renderErrs++; console.error(seed.id, m.methodId, svg); }

      // Default: a single rendered view.
      const content = svgToContent(svg);

      // Multi-view example (uncomment + adapt): show processed notation, the raw
      // generator output, and a code view of the event stream. Byte-identical
      // views collapse automatically, so a faithful transform shows no toggle.
      // const rawSvg = await renderArtifact(m.rawSpec);
      // content.views = [
      //   { label: "Notation", ...svgToContent(svg) },
      //   { label: "Raw",      ...svgToContent(rawSvg) },
      //   { label: "Events",   kind: "code", language: "json", value: JSON.stringify(m.events, null, 2) },
      // ];

      variants.push({
        label: m.methodLabel,
        technique: m.blurb,
        content,
        badges: [
          { label: "distance",   value: round(m.metrics?.distance),   goodIsLow: true,  min: 0, max: 1, hint: "Distance from the target (0 = identical)" },
          { label: "repetition", value: round(m.metrics?.repetition), goodIsLow: true,  min: 0, max: 1, hint: "Repetition (0 = varied, 1 = looping)" },
        ],
      });
    }
    rows.push({
      subject: seed.id,
      title: "Compare — <your operation>",            // ADAPT
      goal: `FROZEN INPUT: the ${seed.label} seed, held constant; only the method varies.`, // ADAPT
      variants,
    });
  }

  const data = { title: "My Comparison Lab", intro: "Real rendered artifacts.", subjects, rows }; // ADAPT title/intro

  /* ────────────────────────────────────────────────────────────────────────
   * Inject the dataset into the board template's inline-data block AND inject the
   * font CSS into the board <head> (so the board page renders glyphs too). Writing
   * BOTH index.html (inline-data, works on file://) and data.json (for http) means
   * the board opens by double-click or when served.
   * ──────────────────────────────────────────────────────────────────────── */
  const tpl  = fs.readFileSync(BOARD_TPL, "utf8");
  const json = JSON.stringify(data);
  const injected = tpl
    .replace("</head>", `<style>${FONT_CSS}</style></head>`)
    .replace(
      /(<script id="inline-data" type="application\/json">)[\s\S]*?(<\/script>)/,
      `$1\n${json}\n$2`
    );
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "index.html"), injected);
  fs.writeFileSync(path.join(OUT_DIR, "data.json"), json);

  /* ────────────────────────────────────────────────────────────────────────
   * Screenshot: full board + a cropped single card. Open over file:// using the
   * inline-data fallback (no server needed). Wait for fonts before shooting, or
   * the glyphs screenshot as tofu.
   * ──────────────────────────────────────────────────────────────────────── */
  await page.goto("file://" + path.join(OUT_DIR, "index.html"));
  await page.evaluate(async (fam) => {
    try { if (fam) await document.fonts.load(`40px ${fam}`); await document.fonts.ready; } catch (e) {}
  }, FONT_FAMILY);
  await page.waitForTimeout(200); // let inline SVGs + glyphs settle
  await page.screenshot({ path: path.join(OUT_DIR, "board-full.png"), fullPage: true });

  /* ────────────────────────────────────────────────────────────────────────
   * ADAPT THIS (4/4) — crop ONE card for legibility. We find the card by its
   * variant label text, tag it with data-shot, and element.screenshot() it.
   * ──────────────────────────────────────────────────────────────────────── */
  const CARD_LABEL = rows[0]?.variants[0]?.label; // ADAPT: pick the card to crop
  if (CARD_LABEL) {
    await page.evaluate((label) => {
      const hit = [...document.querySelectorAll("*")].find((e) => e.textContent.trim() === label);
      let c = hit;
      while (c && c.parentElement) { // climb to the card container (has a Pick button, wide enough)
        const hasPick = [...c.querySelectorAll("button")].some((b) => /pick/i.test(b.textContent));
        if (hasPick && c.textContent.includes(label) && c.getBoundingClientRect().width >= 260) break;
        c = c.parentElement;
      }
      if (c) c.setAttribute("data-shot", "card");
    }, CARD_LABEL);
    const card = page.locator("[data-shot=card]");
    if (await card.count()) await card.screenshot({ path: path.join(OUT_DIR, "card.png") });
  }

  await browser.close();
  console.log(JSON.stringify({ subjects: subjects.length, rows: rows.length, renderErrs, out: OUT_DIR }));
}

main().catch((e) => { console.error(e); process.exit(1); });
