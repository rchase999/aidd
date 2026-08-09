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

## If the run is in `brownfield` mode

Check first:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" scan 2>&1`

An existing codebase has already answered most of the questions a greenfield gate would ask. Offering them again is noise that trains the user to click through the gate without reading it — which destroys the only thing this framework is for.

So before deriving segments:

1. Read `.aidd/00-context/codebase.md`. If it does not exist, dispatch `aidd-surveyor` now.
2. Split every candidate decision into **closed** (the codebase committed to it) and **open** (genuinely undecided).
3. Closed decisions become `"locked": true` segments with a `lockedReason` citing the file that proves it. They render read-only, are excluded from the submit requirement, and reach the contract as `LOCKED`.
4. Put the stack, constraints, and must-not-break list into the top-level `context` block of `options.json`. Every `context.stack` entry needs `evidence` — the file that proves it — or validation fails.
5. Research the **open** segments as hard as you would greenfield, but filter every option against the locked constraints. An option that needs Python 3.12 in a repo pinned to 3.11 is not an option; it is a distraction. If it is genuinely worth the pin change, present it *and* price the change honestly.

Locking is a judgement with teeth. Lock something that was actually open and you have silently made the user's decision for them. When it is borderline, leave it open with a strong recommendation and state what switching would cost.

## Method

1. **Derive the segments** from the brief — the decisions this specific project actually has to make. Do not paste a generic checklist. The `research-dossier` skill has a catalogue to draw from; a small CLI might need 4 segments, a consumer app 10. In brownfield mode, most of the foundation segments will be locked and only a handful genuinely open — that is the correct shape, not a thin gate.
2. **Fan out.** Launch `aidd-scout` agents in parallel, one per **open** segment, in a single message. Each scout runs the full multi-source sweep for its segment and returns a JSON fragment. In brownfield mode, hand every scout the locked constraints — a scout that does not know the runtime is pinned will waste its sweep on options that cannot ship.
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
