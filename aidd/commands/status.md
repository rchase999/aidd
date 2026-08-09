---
description: Show the current AIDD phase, gate status, and artifacts
allowed-tools: Bash, Read
---

# AIDD Status

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" status 2>&1 || echo "no .aidd workspace in this directory"`

Summarise in three lines: where the run is, what is blocking it, what the single next command is.

If the gate has passed, also name the load-bearing `APPLY` choices from `.aidd/02-research/decisions.md` so the constraints stay visible.
