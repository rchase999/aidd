#!/usr/bin/env node
/**
 * aidd CLI — state, validation, and offline gate ingestion.
 *
 *   node aidd.mjs init [--name "Project"]
 *   node aidd.mjs status [--json]
 *   node aidd.mjs phase <ideate|research|gate|execute|done>
 *   node aidd.mjs validate            # check .aidd/02-research/options.json
 *   node aidd.mjs scaffold-gate       # copy the gate template into the project
 *   node aidd.mjs ingest <file.json>  # offline path: file downloaded from the gate page
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paths, ensureDirs, readJson, writeJson, loadState, patchState, PHASES } from './lib/paths.mjs';
import { validateOptions, validateSubmission } from './lib/schema.mjs';
import { renderDecisions } from './lib/render.mjs';
import { detectProject, describeDetection } from './lib/detect.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const cmd = argv[0];
function arg(name, fallback = null) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}
const cwd = path.resolve(arg('cwd', process.cwd()));
const P = paths(cwd);

function out(s) {
  process.stdout.write(s.endsWith('\n') ? s : s + '\n');
}

function fail(s, code = 1) {
  process.stderr.write(`[aidd] ${s}\n`);
  process.exit(code);
}

function cmdInit() {
  const requested = arg('mode', 'auto');
  if (!['auto', 'greenfield', 'brownfield'].includes(requested)) {
    fail('--mode must be auto, greenfield, or brownfield');
  }
  // Detect before creating .aidd/, so our own scaffolding never counts as "existing code".
  const detected = detectProject(cwd);

  ensureDirs(cwd);
  const name = arg('name', null);
  const existing = loadState(cwd);
  const mode = requested === 'auto' ? detected.mode : requested;
  const next = {
    version: 1,
    project: name || existing.project || null,
    mode,
    phase: existing.phase || 'ideate',
    gate: existing.gate || { status: 'not-started', submittedAt: null, segments: 0, resolved: 0 },
    history: existing.history || []
  };
  writeJson(P.state, next);
  out(`[aidd] workspace ready at ${P.root}`);
  out(`[aidd] mode: ${mode}${requested === 'auto' ? ' (auto-detected)' : ' (forced)'}`);
  if (mode === 'brownfield') {
    const m = detected.signals.manifests;
    if (m.length) out(`[aidd] existing project detected: ${m.map((x) => x.file).join(', ')}`);
    out(`[aidd] ${detected.signals.sourceFileCount} source file(s) already here — survey them before offering choices`);
    out('[aidd] decisions the codebase already made must be marked "locked" in options.json, not re-asked');
  }
  out(`[aidd] phase: ${next.phase}`);
}

function cmdScan() {
  const result = detectProject(cwd);
  if (argv.includes('--json')) {
    out(JSON.stringify(result, null, 2));
    return;
  }
  out(describeDetection(result));
  if (fs.existsSync(P.state)) {
    const s = loadState(cwd);
    if (s.mode && s.mode !== result.mode) {
      out(`\n[aidd] note: state.json says "${s.mode}" but this directory looks ${result.mode}.`);
      out(`[aidd] run: aidd.mjs init --mode ${result.mode}`);
    }
  }
}

function cmdStatus() {
  const s = loadState(cwd);
  const has = (f) => (fs.existsSync(f) ? 'yes' : 'no');
  if (argv.includes('--json')) {
    out(
      JSON.stringify(
        {
          ...s,
          artifacts: {
            brief: fs.existsSync(P.brief),
            dossier: fs.existsSync(P.dossier),
            options: fs.existsSync(P.options),
            gateHtml: fs.existsSync(P.gateHtml),
            decisions: fs.existsSync(P.decisionsMd),
            charter: fs.existsSync(P.charter)
          }
        },
        null,
        2
      )
    );
    return;
  }
  out(`project      : ${s.project || '(unnamed)'}`);
  out(`mode         : ${s.mode || 'greenfield'}`);
  out(`phase        : ${s.phase}`);
  out(`gate         : ${s.gate?.status || 'not-started'}${s.gate?.url ? ` (${s.gate.url})` : ''}`);
  if (s.gate?.submittedAt) out(`submitted at : ${s.gate.submittedAt}`);
  out('artifacts:');
  if ((s.mode || 'greenfield') === 'brownfield') {
    out(`  00 codebase  ${has(P.codebase)}   ${path.relative(cwd, P.codebase)}`);
  }
  out(`  01 brief     ${has(P.brief)}   ${path.relative(cwd, P.brief)}`);
  out(`  02 dossier   ${has(P.dossier)}   ${path.relative(cwd, P.dossier)}`);
  out(`  02 options   ${has(P.options)}   ${path.relative(cwd, P.options)}`);
  out(`  02 gate.html ${has(P.gateHtml)}   ${path.relative(cwd, P.gateHtml)}`);
  out(`  02 decisions ${has(P.decisionsMd)}   ${path.relative(cwd, P.decisionsMd)}`);
  out(`  03 charter   ${has(P.charter)}   ${path.relative(cwd, P.charter)}`);
}

function cmdPhase() {
  const target = argv[1];
  if (!PHASES.includes(target)) fail(`phase must be one of: ${PHASES.join(', ')}`);
  patchState({ phase: target, __event: `phase:${target}` }, cwd);
  out(`[aidd] phase -> ${target}`);
}

function cmdValidate() {
  if (!fs.existsSync(P.options)) fail(`missing ${P.options}`);
  const doc = readJson(P.options);
  if (!doc) fail(`${P.options} is not valid JSON`);
  const r = validateOptions(doc);
  r.warnings.forEach((w) => out(`warning: ${w}`));
  if (!r.ok) {
    r.errors.forEach((e) => process.stderr.write(`error: ${e}\n`));
    fail(`options.json rejected (${r.errors.length} error(s))`);
  }
  const segs = doc.segments.length;
  const opts = doc.segments.reduce((n, s) => n + s.options.length, 0);
  const srcs = doc.segments.reduce(
    (n, s) => n + s.options.reduce((m, o) => m + (o.sources?.length || 0), 0),
    0
  );
  out(`[aidd] options.json OK — ${segs} segment(s), ${opts} option(s), ${srcs} source link(s)`);
}

function cmdScaffoldGate() {
  ensureDirs(cwd);
  const src = path.join(HERE, '..', 'templates', 'gate.template.html');
  if (!fs.existsSync(src)) fail(`template missing at ${src}`);
  if (fs.existsSync(P.gateHtml) && !argv.includes('--force')) {
    fail(`${P.gateHtml} already exists (use --force to overwrite)`);
  }
  fs.copyFileSync(src, P.gateHtml);
  out(`[aidd] wrote ${P.gateHtml}`);
  out('[aidd] restyle it freely; keep window.AIDD_OPTIONS + AIDD.submit() intact.');
}

function cmdIngest() {
  const file = argv[1];
  if (!file) fail('usage: aidd.mjs ingest <downloaded-decisions.json>');
  const payload = readJson(path.resolve(cwd, file));
  if (!payload) fail(`cannot read ${file}`);
  const options = readJson(P.options);
  if (!options) fail(`missing ${P.options}`);
  const r = validateSubmission(payload, options);
  r.warnings.forEach((w) => out(`warning: ${w}`));
  if (!r.ok) {
    r.errors.forEach((e) => process.stderr.write(`error: ${e}\n`));
    fail(`submission rejected (${r.errors.length} error(s))`);
  }
  writeJson(P.decisionsJson, r.normalized);
  fs.writeFileSync(P.decisionsMd, renderDecisions(r.normalized), 'utf8');
  patchState(
    {
      project: r.normalized.project,
      phase: 'execute',
      gate: {
        status: 'passed',
        submittedAt: r.normalized.submittedAt,
        segments: r.normalized.counts.segments,
        resolved: r.normalized.counts.resolved
      },
      __event: 'gate:passed:ingest'
    },
    cwd
  );
  const c = r.normalized.counts;
  out(`[aidd] segments=${c.segments} locked=${c.locked || 0} open=${c.open ?? c.segments} resolved=${c.resolved} deferred=${c.deferred}`);
  out(`[aidd] apply=${c.apply} infer=${c.infer} innovate=${c.innovate}`);
  out(`[aidd] wrote ${P.decisionsMd}`);
  out('[aidd] GATE PASSED — proceed to the execution phase.');
}

function cmdHelp() {
  out(`aidd — AI-Driven Development state helper

  init [--name "P"] [--mode auto|greenfield|brownfield]
                              create .aidd/; mode is auto-detected by default
  scan [--json]               report whether this directory already holds a project
  status [--json]             show mode, phase, gate status, artifacts
  phase <${PHASES.join('|')}>
  validate                    check .aidd/02-research/options.json
  scaffold-gate [--force]     copy the gate HTML template into the project
  ingest <file.json>          offline gate submission -> decisions.md

All commands accept --cwd <dir> (defaults to the current directory).`);
}

switch (cmd) {
  case 'init':
    cmdInit();
    break;
  case 'scan':
    cmdScan();
    break;
  case 'status':
    cmdStatus();
    break;
  case 'phase':
    cmdPhase();
    break;
  case 'validate':
    cmdValidate();
    break;
  case 'scaffold-gate':
    cmdScaffoldGate();
    break;
  case 'ingest':
    cmdIngest();
    break;
  case 'help':
  case '--help':
  case undefined:
    cmdHelp();
    break;
  default:
    fail(`unknown command "${cmd}" (try: help)`);
}
