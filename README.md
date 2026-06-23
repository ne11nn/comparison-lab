# comparison-lab

A Claude Code **Agent Skill** that turns "compare some options for X" into a real instrument. It generates genuinely distinct, research-backed variants of anything — solution approaches, UI/component designs, eval strategies, or generated media (code, images, audio, text) — and renders each as a sticky-note card on **one shareable, dependency-free comparison board** with objective metric badges, a pick + feedback loop, and a raw-vs-processed toggle to isolate pipeline confounds.

## Why

"Which approach is better?" usually gets answered by vibes or a wall of prose. comparison-lab forces the comparison to be **controlled** (freeze every input, vary one dimension), **honest** (render the real artifact next to its metric and let disagreements show), and **decidable** (a human picks winners on the board, and the picks come back to deepen them).

## Install

It follows the open Agent Skills format, so it works anywhere skills do (Claude Code, Claude.ai, Codex).

Claude Code — clone into your skills directory:

```bash
git clone https://github.com/ne11nn/comparison-lab ~/.claude/skills/comparison-lab
```

(or per-project, into `.claude/skills/comparison-lab/`). Then invoke with `/comparison-lab <what to compare>`, or just ask to "compare / A/B test / build a comparison board for …".

## Usage

```
/comparison-lab three caching strategies for the API layer
```

The skill researches the real named techniques, generates a distinct variant per card with real content + metric badges, builds the board, and hands you a single file/link to pick winners on. Your picks export as Markdown/JSON and come back to deepen the winners.

## What's in here

| Path | What |
| --- | --- |
| `SKILL.md` | The skill: principles + workflow the agent follows. |
| `reference.md` | Variant-design deep dive, per-domain research prompts, the modality table, badges, and the headless render recipe. |
| `template/comparison-lab.html` | The board — one self-contained HTML file, inline CSS + vanilla JS, zero dependencies, mobile-first. |
| `template/data.sample.json` | A working dataset (html, code, pass/fail, image+raw, an N-view toggle, audio across two subjects). |
| `template/render-artifacts.example.mjs` | Copy-and-adapt harness for rendering real domain artifacts (notation/charts/diagrams) into the board. |
| `template/README.md` | The `data.json` schema, field by field, plus the export format. |

## License

MIT © Brian Chen. Part of the [Cantos](https://github.com/ne11nn/cantos-plugin) system.
