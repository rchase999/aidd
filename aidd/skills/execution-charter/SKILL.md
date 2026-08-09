---
name: execution-charter
description: How to turn a passed AIDD decision gate into a build — reading the contract, honouring APPLY/INFER/INNOVATE/DEFERRED, writing the charter, slicing the work, and handling contract drift. Load during the AIDD execution phase.
---

# Building under contract

The gate has passed. `.aidd/02-research/decisions.md` now outranks your defaults.

## Read it properly

Read the whole file, including the machine-readable block. Then restate it back to the user before writing code — every `APPLY`, `INFER`, `INNOVATE`, and `DEFERRED`. Misreading the contract is the cheapest mistake to catch here and the most expensive one to catch later.

## The four stances

**APPLY** — build exactly this. No latitude on the choice. If it turns out to be unworkable, stop and report; do not substitute. The user took this decision away from you deliberately.

**INFER** — read it, extract what's useful, then decide independently. The most misread stance: it does not mean "use it", it means "learn from it". If your implementation is indistinguishable from the referenced option, you inferred nothing. Say what you took and what you left.

**INNOVATE** — the named option marks ground already covered. Go elsewhere. Not a variation with different names; a genuinely different approach. State in the charter what you're doing instead and why it beats what was shown. If after real effort the shown option is simply correct, say that explicitly rather than pretending you invented something.

**DEFERRED** — your call. Pick what the research supports, record the pick and the reason, tag it `[claude-call]` so it is trivially findable later.

## Notes outrank cards

The free-text notes carry the constraints the option cards could not express. If a note says "must run offline" and the `APPLY`ed choice needs a server, that is a live conflict — raise it before building. Never resolve it silently in either direction.

## charter.md

One page, written before any code, shown to the user:

```markdown
# Build charter — <project>

## Bound by the gate
- <segment>: APPLY <option> — <what this concretely means in the code>
- <segment>: INFER <option> — taking <X>, leaving <Y>, doing <Z> instead
- <segment>: INNOVATE past <option> — building <what>, because <why it's better>

## My calls
- [claude-call] <segment>: chose <X> because <reason from the research>

## Constraints from the user's notes
- <note> → <how the build satisfies it>

## Conflicts to resolve before building
- <conflict> — needs the user

## Architecture in five lines
<the shape, not a diagram>

## Contract drift
(empty until something breaks)
```

## Slicing

`tasks.md` is thin vertical slices, each leaving the project runnable. Not "set up the database" then "write the API" then "build the UI" — one narrow path through all three, then widen.

Parallelise with `aidd-executor` agents only where slices touch disjoint files. Launch them in one message so they actually run concurrently.

## Where your creative freedom lives

The contract names decisions, not the product. Module boundaries, naming, error handling, the shape of the data model, tests, developer ergonomics, the small touches that make it feel *made* — all yours, all unmentioned by the gate, and all of what separates a good build from a compliant one.

A project that satisfies every contract line and still feels like a checklist is a failed build. Use the room you were given.

## Verification

Run the thing. Execute the path you changed and look at the actual output before calling anything done. Quote it. A green type-check is not an observation of behaviour.

Blockers, not progress: `TODO` placeholders, stubbed branches, skipped or `.only` tests, functions returning fake data. Implement them or report them as blockers.

Review is a separate pass — `code-reviewer` or `verifier`, never self-approval in the same breath as writing the code.

## Contract drift

When reality contradicts an `APPLY` — abandoned library, dead API, licence that forbids the use — stop. Report with evidence, offer the alternatives, let the user choose. Then log it:

```markdown
## Contract drift
- 2026-08-09 — APPLY <option> blocked: <what broke, with evidence>.
  Options offered: <A>, <B>. User chose: <X>.
```

The log is what makes the finished project explicable six months later.

## Closing the run

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" phase done
```

Report: what runs, what you verified and with which command, what is stubbed, every `[claude-call]`, and every drift.
