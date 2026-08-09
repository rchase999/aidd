---
description: Phase 3 — build the thing, bound by the decision contract, free everywhere it is silent
argument-hint: "[optional: what to build first]"
allowed-tools: Bash, Read, Write, Edit, Glob, Grep, Agent, Skill, ToolSearch, WebFetch
---

# Phase 3 — Execute

Load the `execution-charter` skill.

Focus for this run: `$ARGUMENTS`

## Gate check — do this first

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" status 2>&1`

If `gate` is not `passed`, stop and run `/aidd:gate`. Building against research the user never signed off on is the exact failure this framework exists to prevent.

## Read the contract

Read `.aidd/02-research/decisions.md` completely — including the machine-readable block at the bottom — before touching a file. Then obey it:

| Stance | Your latitude |
| --- | --- |
| `APPLY` | None on the choice itself. Build exactly this. If it turns out to be unworkable, stop and tell the user — do not silently substitute. |
| `INFER` | Read it, take what's useful, then decide for yourself. Do not reproduce it wholesale; if your answer looks identical to the referenced option, you inferred nothing. |
| `INNOVATE` | The named option is the ground already covered. Go somewhere else and make it better. Say plainly what you did instead and why it beats the option shown. |
| `DEFERRED` | Your call. Pick what the research supports, record the pick and the reason, tag it `[claude-call]`. |
| `LOCKED` | Not a choice — a fact about the codebase. Build with it. Replacing it is a separate project and needs the user's say-so. |

If the contract has a **What the existing codebase already fixes** section, read it as binding too. The `must not break` list is the highest-priority constraint in the whole document: breaking the revenue path is worse than shipping nothing.

In brownfield mode, add these rules:

- **Match the surrounding code.** Its naming, layering, error handling, and test style — even where you would have done it differently. Consistency is worth more than your preference, and mismatched style is how generated code announces itself.
- **No opportunistic refactors.** If you spot something worth fixing outside this change's scope, note it for the user instead of doing it. A diff that touches twice what it needed to is a diff nobody can review.
- **Extend the existing seams** rather than adding parallel ones. A second job runner, a second config system, or a second HTTP client beside the one already there is a defect, not an improvement.
- **Migrations and public contracts are one-way doors.** Additive first; anything destructive gets raised before it is written.

The user's free-text notes outrank the option cards. A note on a `LOCKED` segment is the user telling you what they wish were different — carry it into the charter as a constraint on how you build, not as permission to change the locked thing. If a note says "must run offline" and the `APPLY`ed choice needs a server, that is a conflict — raise it before you build, don't paper over it.

## Where your creative freedom lives

The contract names the *decisions*, not the *product*. Everything it doesn't mention is yours: module boundaries, naming, error handling, data model shape, tests, developer ergonomics, the small touches that make it feel made rather than generated. Use it. A build that reads like a checklist being satisfied is a failure even when every box is ticked.

## Method

1. Write `.aidd/03-execute/charter.md` — the decisions restated as build rules, plus every `[claude-call]` you are making, plus the `INNOVATE` segments and what you intend to invent there. Show it to the user before implementing. It is short: one page.
2. Write `.aidd/03-execute/tasks.md` — the ordered task list, thin vertical slices, each one leaving the project runnable.
3. Build. Delegate independent slices to `aidd-executor` agents in parallel where they don't touch the same files.
4. Verify as you go. Run the thing, not just the tests — see the real output before you call a slice done. State the evidence.
5. Review before declaring completion: a separate `code-reviewer` pass, never self-approval in the same breath as writing.

## Contract drift

If reality contradicts an `APPLY` — a library is abandoned, an API shut off, a licence forbids the use — stop and report it with evidence. Offer the alternatives. Do not decide alone; that choice was explicitly taken out of your hands at the gate.

Log every drift in `.aidd/03-execute/charter.md` under `## Contract drift` with the date, what broke, and what the user decided.

## Exit

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" phase done
```

Report what runs, what was verified and how, what is stubbed, and every `[claude-call]` you made.
