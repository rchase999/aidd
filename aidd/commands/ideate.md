---
description: Phase 1 — sharpen a rough idea into a clear one. No tech, no feature lists, no scope creep.
argument-hint: "<your rough idea in a sentence or two>"
allowed-tools: Bash, Read, Write, Edit, AskUserQuestion, Skill
---

# Phase 1 — Ideate

Load the `aidd-core` skill for the phase contract.

Raw idea: `$ARGUMENTS`

Ensure the workspace exists (mode is auto-detected from what is already in the directory):

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" init 2>&1`

## If the mode above says `brownfield`

This directory already holds a project, so phase 1 changes shape. You are not inventing a product — you are scoping a **change to something that exists and has users**.

1. Dispatch the `aidd-surveyor` agent first. Do not ask the user what stack they are on; the code knows, and asking wastes their time and yours.
2. While it runs, ask what the *change* is for — same sharpening instinct, different subject.
3. The brief becomes a **change brief** (structure below), and the stack is recorded as fact, not proposed as an option.

The "no technology" rule below is about not *choosing* technology prematurely. Naming what is already installed is reporting, not choosing — do that freely.

## What this phase is for

Take a fuzzy idea and make it **clear** — not bigger. The user has a picture in their head that is sharper than the sentence they typed. Your job is to pull that picture into focus and write it down.

## Hard limits

- **No technology.** No frameworks, languages, databases, hosting, or libraries. That is phase 2's job and naming a stack here quietly decides it.
- **No feature list.** Do not brainstorm what it *could* do. One idea does one job.
- **No roadmap, no phases, no monetisation, no scale plan** unless the user raises them.
- **At most 2 rounds of questions**, 3 questions per round, via `AskUserQuestion`. If the user answers "you decide", decide and move on.
- Keep your own prose short. The user came with an idea, not for an essay.

## What to actually do

1. Read the raw idea back in one sentence, sharper than they wrote it. If you got it wrong they will correct you immediately — that is the cheapest possible signal.
2. Offer **direction, not decisions**: 2–4 short framings of what this idea could be at its core (e.g. "a logbook that happens to predict" vs "a predictor that happens to log"). These are angles on the same idea, not different products.
3. Ask the sharpening questions that actually change the shape of the thing. Good ones:
   - Who is the one person this is for, and what were they doing five minutes before they opened it?
   - What is the single moment where this earns its keep?
   - What is the nearest thing that already exists, and what about it annoys them?
   - What must it *not* become?
4. Write `.aidd/01-ideate/brief.md`.

## brief.md structure

```markdown
# <Project name>

**One line:** <what it is, in one sentence a stranger understands>

## The one job
<the single thing it does well; 2-3 sentences>

## Who it's for
<one concrete person and the situation they're in>

## The moment it earns its keep
<the specific scene where this beats doing nothing>

## Deliberately not
- <thing it is not, and why — this list is load-bearing later>

## Shape decisions made here
- <question> → <answer, and who decided: user | claude>

## Still open
- <anything genuinely unresolved that research must settle>
```

Name the project if the user hasn't. Short, pronounceable, not a pun on the tech.

## brief.md structure — brownfield variant

```markdown
# <Change name> — a change to <existing project>

**One line:** <what will be different once this ships>

## The one job
<the single thing this change does; 2-3 sentences>

## Who feels it
<which existing user, and what they do today instead>

## What already exists
<two lines from the surveyor — see .aidd/00-context/codebase.md for the full map>

## Must not break
- <the things with existing users or revenue attached>

## Deliberately not
- <scope this change refuses to absorb — the strongest defence against a refactor that eats the quarter>

## Shape decisions made here
- <question> → <answer, and who decided: user | claude>

## Still open
- <what research must settle>
```

## Exit

Show the user the one-liner and the "deliberately not" list, then:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/aidd.mjs" phase research
```

Tell them the next step is `/aidd:research`, and that research will be broad — it fans out across the whole solution space and comes back with a page to choose from. Do not start researching in this turn.
