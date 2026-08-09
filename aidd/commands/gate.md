---
description: Serve the themed research decision gate in the browser and block until the user submits
argument-hint: "[--ingest <downloaded.json>] [--timeout <minutes>]"
allowed-tools: Bash, Read, Write, Edit, Skill, BashOutput
---

# The Research Gate

Load the `decision-gate` skill for the page contract and theming rules.

Arguments: `$ARGUMENTS`

## If `--ingest <file>` was passed

The user submitted from a page opened without the server. Skip straight to:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" ingest "<file>"
```

Then continue at **After the gate passes** below.

## Otherwise

### 1. Check the inputs

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" validate
```

If `options.json` is missing or invalid, stop — the gate cannot be honest about research that isn't there. Go back to `/aidd:research`.

### 2. Build the page

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" scaffold-gate
```

That drops the working template at `.aidd/02-research/gate.html`.

Now **theme it for this project** — dispatch the `aidd-gate-designer` agent, giving it the project brief and `options.json`. Everything above the `THEME LAYER ENDS` marker in the stylesheet is its to rewrite, as is the hero markup and the `theme` block in `options.json`. The mechanism below that marker is not.

The contract you must not break:

- the page reads `window.AIDD_OPTIONS` (the server injects it — never inline your own copy)
- the page calls `window.AIDD.submit(payload)` with the documented payload shape
- `<!-- AIDD:INJECT -->` stays in `<head>`
- every option keeps three stance buttons, its pros, its cons, and its source links

### 3. Serve it and wait

Run in the **background** — the process exits the moment the user submits, which is how you find out:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/gate-server.mjs" --timeout 90
```

Tell the user the browser is opening and that nothing is sent back until they press **Submit decisions**. Then stop and wait. Do not write product code, do not "get a head start on scaffolding", do not guess which options they will pick. The gate is a gate.

Exit codes: `0` submitted · `2` timed out or interrupted · `3` bad inputs.

If it times out, say so plainly and offer to re-serve. A timed-out gate is not a passed gate.

## After the gate passes

1. Read `.aidd/02-research/decisions.md` in full.
2. Read back, in a short list, exactly what you now believe: every `APPLY`, every `INFER`, every `INNOVATE`, every `DEFERRED`. This is the last cheap moment to catch a misread.
3. Surface anything the user's free-text notes contradict in the choices they made — that conflict is real information, and it is better resolved now than in code.
4. Move on with `/aidd:execute`.
