#!/usr/bin/env node
/**
 * SessionStart hook — if this project is mid-flight in the aidd framework,
 * remind Claude where it left off. Silent in every other project.
 */
import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const root = path.join(cwd, '.aidd');
const statePath = path.join(root, 'state.json');

if (!fs.existsSync(statePath)) process.exit(0);

let state;
try {
  state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
} catch {
  process.exit(0);
}

const rel = (p) => path.relative(cwd, p).replace(/\\/g, '/');
const has = (p) => fs.existsSync(path.join(root, p));

const lines = [];
lines.push(`[aidd] AI-Driven Development run in progress — project: ${state.project || '(unnamed)'}`);
lines.push(
  `[aidd] mode: ${state.mode || 'greenfield'} | phase: ${state.phase} | gate: ${state.gate?.status || 'not-started'}`
);
if ((state.mode || 'greenfield') === 'brownfield') {
  lines.push(
    fs.existsSync(path.join(root, '00-context', 'codebase.md'))
      ? `[aidd] existing codebase mapped: ${rel(path.join(root, '00-context', 'codebase.md'))} — decisions marked LOCKED are not open for debate.`
      : '[aidd] existing codebase not yet surveyed — dispatch aidd-surveyor before offering the user any choices.'
  );
}

const next = {
  ideate: 'Continue shaping the idea, then run /aidd:research.',
  research: 'Continue the research sweep, then run /aidd:gate.',
  gate: 'The decision gate is unpassed. Run /aidd:gate to serve it and wait for the user.',
  execute: 'Decisions are binding. Read .aidd/02-research/decisions.md before writing any code.',
  done: 'Run complete. /aidd:status for the record.'
}[state.phase] || 'Run /aidd:status.';

if (state.phase === 'execute' && has('02-research/decisions.md')) {
  lines.push(`[aidd] decision contract: ${rel(path.join(root, '02-research', 'decisions.md'))} — it overrides your defaults.`);
}
if (state.gate?.status === 'timed-out') {
  lines.push('[aidd] the last gate timed out without a submission; it must be re-served before execution.');
}
lines.push(`[aidd] next: ${next}`);

process.stdout.write(lines.join('\n') + '\n');
