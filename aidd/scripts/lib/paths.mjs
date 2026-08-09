import fs from 'node:fs';
import path from 'node:path';

export const STATE_DIRNAME = '.aidd';

export const PHASES = ['ideate', 'research', 'gate', 'execute', 'done'];

export function stateRoot(cwd = process.cwd()) {
  return path.join(cwd, STATE_DIRNAME);
}

export function paths(cwd = process.cwd()) {
  const root = stateRoot(cwd);
  return {
    root,
    state: path.join(root, 'state.json'),
    context: path.join(root, '00-context'),
    codebase: path.join(root, '00-context', 'codebase.md'),
    ideate: path.join(root, '01-ideate'),
    brief: path.join(root, '01-ideate', 'brief.md'),
    research: path.join(root, '02-research'),
    dossier: path.join(root, '02-research', 'dossier.md'),
    options: path.join(root, '02-research', 'options.json'),
    gateHtml: path.join(root, '02-research', 'gate.html'),
    decisionsJson: path.join(root, '02-research', 'decisions.json'),
    decisionsMd: path.join(root, '02-research', 'decisions.md'),
    execute: path.join(root, '03-execute'),
    charter: path.join(root, '03-execute', 'charter.md'),
    tasks: path.join(root, '03-execute', 'tasks.md'),
    logs: path.join(root, 'logs')
  };
}

export function ensureDirs(cwd = process.cwd()) {
  const p = paths(cwd);
  for (const dir of [p.root, p.context, p.ideate, p.research, p.execute, p.logs]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return p;
}

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
  return file;
}

const DEFAULT_STATE = {
  version: 1,
  project: null,
  mode: 'greenfield',
  phase: 'ideate',
  gate: { status: 'not-started', submittedAt: null, segments: 0, resolved: 0 },
  history: []
};

export function loadState(cwd = process.cwd()) {
  return readJson(paths(cwd).state, { ...DEFAULT_STATE });
}

export function saveState(next, cwd = process.cwd()) {
  return writeJson(paths(cwd).state, next);
}

export function patchState(patch, cwd = process.cwd()) {
  const current = loadState(cwd);
  const next = {
    ...current,
    ...patch,
    gate: { ...current.gate, ...(patch.gate || {}) },
    history: [
      ...(current.history || []),
      { at: new Date().toISOString(), ...(patch.__event ? { event: patch.__event } : { event: 'patch' }) }
    ].slice(-100)
  };
  delete next.__event;
  saveState(next, cwd);
  return next;
}
