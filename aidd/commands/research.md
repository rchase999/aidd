---
description: Phase 2 — exhaustive research sweep across every dimension the project needs, ending in options.json
argument-hint: "[optional: extra angles to cover]"
allowed-tools: Bash, Read, Write, Edit, Glob, Grep, WebSearch, WebFetch, Agent, Skill, ToolSearch
---

# Phase 2 — Research

Load the `research-dossier` skill. It is the protocol; this command is the trigger.

Extra angles requested: `$ARGUMENTS`

Read `.aidd/01-ideate/brief.md` first. If it is missing, stop and run `/aidd:ideate`.

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" phase research 2>&1`

## The standard

Sweep, don't sample. The user asked for everything findable, so absence of an option in the gate means you could not find it — not that you did not look. Concretely: for each segment, keep searching until two consecutive fresh searches turn up nothing you haven't already seen.

Every option carries **pros, cons, and at least one real source URL you actually opened**. An option with no cons means you didn't read far enough.

## Method

1. **Derive the segments** from the brief — the decisions this specific project actually has to make. Do not paste a generic checklist. The `research-dossier` skill has a catalogue to draw from; a small CLI might need 4 segments, a consumer app 10.
2. **Fan out.** Launch `aidd-scout` agents in parallel, one per segment, in a single message. Each scout runs the full multi-source sweep for its segment and returns a JSON fragment.
3. **Sweep in more than one direction** per segment: official docs, GitHub (search repos *and* code), the package registry, at least one critical write-up or post-mortem, and any existing project that already solves 80% of it. A gate built only from marketing pages is a bad gate.
4. **Synthesise.** Merge the fragments into `.aidd/02-research/options.json`. Deduplicate, normalise names, mark exactly one `recommended: true` per segment where the evidence genuinely supports a pick.
5. **Write `.aidd/02-research/dossier.md`** — the long-form record: what you searched, what you found, what you rejected and why. The gate page is the summary; this is the receipt.
6. **Derive the theme.** Pull a palette, a typeface pairing, and a motif from the project itself — the domain, not your favourite colours. A tide app is cold teal and slate; a butcher's inventory tool is not. Put it in `options.json` under `theme`. Author the motif as inline SVG, or download a real image into `.aidd/02-research/` and reference it by relative path.
7. **Validate:**

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" validate
```

Fix every error before continuing. Warnings about single-option segments are real: a segment with one option is a decision you already made for the user, so either find a genuine alternative or fold it into the dossier as an assumption.

## Rejected options still matter

Anything you rejected outright goes in `dossier.md` with the reason. When the user later asks "why isn't X here", the answer must already be written down.

## Exit

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" phase gate
```

Report: number of segments, options, and sources; the biggest genuine trade-off you found; anything you could not resolve. Then tell the user to run `/aidd:gate`. Do not build the HTML page in this turn.
