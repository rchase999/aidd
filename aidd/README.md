# aidd — AI-Driven Development with a human gate

Three phases, one gate.

```
IDEATE  ──►  RESEARCH  ──►  [ GATE ]  ──►  EXECUTE
sharpen      sweep           you choose     build under
the idea     everything      in a browser   contract
```

Most AI development fails the same way: the model quietly makes a hundred technical decisions nobody saw, and by the time you notice, they're load-bearing. This plugin moves those decisions into one visible moment — a themed page in your browser where every option shows its pros, its costs, and links to the sources it came from — and then holds the build to what you picked.

## The twist: three stances, not one choice

Every option on the gate page has three buttons.

| | |
| --- | --- |
| **Apply** | Build exactly this. Binding. Max one per segment. |
| **Infer** | Use it as a source and nothing more — read it, then decide independently. |
| **Innovate** | This is ground already covered. Go invent something better. |

Mix them freely. `Apply` React, `Infer` from three state libraries, `Innovate` past every charting option you were shown. Plus a note box per segment and one at the end for everything the tabs didn't cover.

Nothing reaches Claude until you press **Submit**.

## Existing projects

`init` detects an existing codebase and switches to **brownfield** mode. The `aidd-surveyor` agent maps what is actually there — stack, conventions, constraints, what must not break — into `.aidd/00-context/codebase.md`.

Decisions the code has already made become **locked** segments: rendered read-only on the gate with the file that proves them, excluded from the submit requirement, delivered to the contract as `LOCKED`. Only genuinely open decisions get the three buttons. Locked segments keep their comment box, so an objection becomes a recorded design constraint instead of being lost.

`templates/options.brownfield.example.json` is the reference shape.

## Install

```bash
/plugin marketplace add rchase999/aidd
```

```bash
/plugin install aidd@aidd-marketplace
```

Requires Node 18+. Zero npm dependencies — the gate server is Node standard library only.

## Use

```bash
/aidd a tide and swell log for coastal photographers
```

That's the whole entry point; it routes to the right phase and resumes correctly in later sessions.

| Command | |
| --- | --- |
| `/aidd [idea]` | start or resume |
| `/aidd:ideate <idea>` | phase 1 — sharpen the idea, no tech talk |
| `/aidd:research` | phase 2 — exhaustive sweep, parallel scouts |
| `/aidd:gate` | build, theme, serve the gate; wait for you |
| `/aidd:execute` | phase 3 — build under the contract |
| `/aidd:status` | where the run is |

## How the gate actually talks to Claude

A browser page can't hand data to a terminal agent, so the gate ships its own server. Claude starts `gate-server.mjs` in the background; you choose in a real browser; on submit the server writes the contract, advances the phase, and **exits** — and that exit is what tells Claude the gate has passed. No polling, no copy-paste, no clipboard.

Opened the page without the server? It downloads a JSON file instead and tells you to run `/aidd:gate --ingest <file>`. Same validation, same output.

## What lands on disk

```
.aidd/
  state.json                    mode + phase + gate status
  00-context/codebase.md        brownfield only — the surveyor's map of what exists
  01-ideate/brief.md            the idea, sharp, with a "deliberately not" list
  02-research/
    dossier.md                  the full record — including what was rejected and why
    options.json                segments -> options -> pros/cons/sources + theme
    gate.html                   the themed decision page
    decisions.md                THE CONTRACT
    decisions.json              same, machine-readable
  03-execute/
    charter.md                  contract restated as build rules + every [claude-call]
    tasks.md
```

Commit `.aidd/` and you get the best record of *why* the project looks the way it does that the repo will ever have.

## Guarantees baked into the tooling, not the prompt

- **No lazy gates.** `options.json` fails validation unless every option has pros, cons, and a real `http(s)` source. You cannot ship a page that hides costs.
- **One binding choice per segment.** Two `Apply`s in one tab is rejected server-side with a readable error.
- **Deterministic contract.** `decisions.md` is rendered by code, not by a model, so the same submission always produces the same file.
- **A timeout is not a pass.** No submission means the gate stays unpassed.

## CLI

```bash
node scripts/aidd.mjs init [--mode auto|greenfield|brownfield] | scan | status | validate | scaffold-gate | phase <p> | ingest <f>
node scripts/gate-server.mjs [--port N] [--timeout MIN] [--no-open]
```

`scan` reports what it found in the directory and why it concluded the project is new or existing.

Gate server exit codes: `0` submitted · `2` timed out or interrupted · `3` bad inputs.

## Layout

```
aidd/
  .claude-plugin/plugin.json
  commands/     aidd, ideate, research, gate, execute, status
  agents/       aidd-surveyor, aidd-scout, aidd-gate-designer, aidd-executor
  skills/       aidd-core, research-dossier, decision-gate, execution-charter, craft-bar
  scripts/      aidd.mjs, gate-server.mjs, lib/, hooks/
  templates/    gate.template.html, options.example.json, options.brownfield.example.json
  hooks/        hooks.json  (SessionStart: reminds Claude where a run left off)
```

## Try the gate without a project

```bash
mkdir demo && cd demo
node ../aidd/scripts/aidd.mjs init --name Tidepool
mkdir -p .aidd/02-research && cp ../aidd/templates/options.example.json .aidd/02-research/options.json
node ../aidd/scripts/aidd.mjs scaffold-gate
node ../aidd/scripts/gate-server.mjs
```

Your browser opens on a working two-segment gate. Submitting writes `.aidd/02-research/decisions.md`.
