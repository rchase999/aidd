---
description: Start or resume an AI-Driven Development run (ideate -> research -> gate -> execute)
argument-hint: "[one-line idea, or blank to resume]"
allowed-tools: Bash, Read, Skill
---

# AIDD

Load the `aidd-core` skill now. It defines the phases, the artifacts, and the gate contract.

Current workspace state:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" status 2>&1 || echo "no .aidd workspace yet"`

What is already in this directory:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" scan 2>&1`

## Routing

User input: `$ARGUMENTS`

- **No `.aidd` workspace and an idea was given** → run `node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" init`, then start the Ideate phase (`/aidd:ideate` behaviour) with that idea. If `init` reports `brownfield`, say so in one line and dispatch `aidd-surveyor` before asking the user anything about their stack — the code already knows.
- **No `.aidd` workspace and no idea** → ask the user for the one-line idea. One question, nothing else. Don't lecture them about the framework first.
- **Workspace exists** → report the phase in one line and continue from it:
  - `ideate` → keep shaping; the exit is `.aidd/01-ideate/brief.md`.
  - `research` → keep researching; the exit is `options.json` + `dossier.md`.
  - `gate` → the gate is unpassed. Do not write product code. Run `/aidd:gate`.
  - `execute` → read `.aidd/02-research/decisions.md` first, then build.
- **User input contradicts the stored phase** (e.g. a brand-new idea mid-run) → say so, ask whether to branch into a fresh workspace or overwrite, and wait.

Never skip a phase because the idea seems obvious. The gate exists to stop exactly that.
