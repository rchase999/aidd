#!/usr/bin/env node
/**
 * aidd gate server — serves the research decision gate and blocks until the user submits.
 *
 * Zero dependencies. Designed to be launched with run_in_background: the process exits
 * as soon as the gate is satisfied, which is the signal that the phase may advance.
 *
 *   node gate-server.mjs [--cwd <dir>] [--port 0] [--timeout 90] [--no-open]
 *
 * Exit codes:
 *   0  submission received and written
 *   2  timed out with no submission
 *   3  bad configuration (missing/invalid options.json or gate.html)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { paths, readJson, writeJson, patchState } from './lib/paths.mjs';
import { validateOptions, validateSubmission } from './lib/schema.mjs';
import { renderDecisions } from './lib/render.mjs';

const argv = process.argv.slice(2);
function arg(name, fallback = null) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}
const flag = (name) => argv.includes(`--${name}`);

const cwd = path.resolve(arg('cwd', process.cwd()));
const port = Number(arg('port', '0'));
const timeoutMin = Number(arg('timeout', '90'));
const shouldOpen = !flag('no-open');
const P = paths(cwd);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

function die(msg) {
  console.error(`[aidd:gate] ${msg}`);
  process.exit(3);
}

if (!fs.existsSync(P.options)) die(`missing ${P.options} — run the research phase first`);
if (!fs.existsSync(P.gateHtml)) die(`missing ${P.gateHtml} — build the gate page first`);

const options = readJson(P.options);
const check = validateOptions(options);
check.warnings.forEach((w) => console.error(`[aidd:gate] warning: ${w}`));
if (!check.ok) {
  check.errors.forEach((e) => console.error(`[aidd:gate] invalid options.json: ${e}`));
  process.exit(3);
}

const SHIM = `
<script id="aidd-runtime">
window.AIDD = {
  served: true,
  async submit(payload) {
    const res = await fetch('/submit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const body = await res.json().catch(() => ({ ok: false, errors: ['server returned malformed JSON'] }));
    if (!res.ok || !body.ok) throw new Error((body.errors || ['submission rejected']).join('\\n'));
    return body;
  }
};
</script>
`;

function buildPage() {
  let html = fs.readFileSync(P.gateHtml, 'utf8');
  const injection = `<script id="aidd-data">window.AIDD_OPTIONS = ${JSON.stringify(options)};</script>${SHIM}`;
  if (html.includes('<!-- AIDD:INJECT -->')) {
    html = html.replace('<!-- AIDD:INJECT -->', injection);
  } else if (html.includes('</head>')) {
    html = html.replace('</head>', `${injection}\n</head>`);
  } else {
    html = injection + html;
  }
  return html;
}

let settled = false;
let timer = null;

function finish(code) {
  if (timer) clearTimeout(timer);
  server.close(() => process.exit(code));
  // Do not let a lingering keep-alive socket hold the gate open.
  setTimeout(() => process.exit(code), 1500).unref();
}

function readBody(req, limitBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limitBytes) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function json(res, code, value) {
  const body = JSON.stringify(value);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body) });
  res.end(body);
}

function serveStatic(res, urlPath) {
  // Static assets (theme imagery, fonts) live next to gate.html and never escape it.
  const rel = decodeURIComponent(urlPath.replace(/^\/+/, ''));
  const target = path.resolve(P.research, rel);
  if (!target.startsWith(path.resolve(P.research) + path.sep)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const html = buildPage();
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(html);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/options.json') {
    json(res, 200, options);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/health') {
    json(res, 200, { ok: true, settled });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/submit') {
    if (settled) {
      json(res, 409, { ok: false, errors: ['this gate has already been submitted'] });
      return;
    }
    let payload;
    try {
      payload = JSON.parse(await readBody(req));
    } catch (err) {
      json(res, 400, { ok: false, errors: [`unreadable submission: ${err.message}`] });
      return;
    }

    const result = validateSubmission(payload, options);
    if (!result.ok) {
      json(res, 422, { ok: false, errors: result.errors, warnings: result.warnings });
      return;
    }

    settled = true;
    writeJson(P.decisionsJson, result.normalized);
    fs.writeFileSync(P.decisionsMd, renderDecisions(result.normalized), 'utf8');
    patchState(
      {
        project: result.normalized.project,
        phase: 'execute',
        gate: {
          status: 'passed',
          submittedAt: result.normalized.submittedAt,
          segments: result.normalized.counts.segments,
          resolved: result.normalized.counts.resolved
        },
        __event: 'gate:passed'
      },
      cwd
    );

    json(res, 200, {
      ok: true,
      warnings: result.warnings,
      decisions: path.relative(cwd, P.decisionsMd),
      counts: result.normalized.counts
    });

    const c = result.normalized.counts;
    console.log('[aidd:gate] SUBMITTED');
    console.log(`[aidd:gate] segments=${c.segments} resolved=${c.resolved} deferred=${c.deferred}`);
    console.log(`[aidd:gate] apply=${c.apply} infer=${c.infer} innovate=${c.innovate}`);
    result.warnings.forEach((w) => console.log(`[aidd:gate] warning: ${w}`));
    console.log(`[aidd:gate] wrote ${P.decisionsMd}`);
    console.log(`[aidd:gate] wrote ${P.decisionsJson}`);
    console.log('[aidd:gate] GATE PASSED — research decisions are now binding; proceed to the execution phase.');
    setTimeout(() => finish(0), 250);
    return;
  }

  if (req.method === 'GET') {
    serveStatic(res, url.pathname);
    return;
  }

  res.writeHead(405).end('method not allowed');
});

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '""', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    /* the printed URL is the fallback */
  }
}

server.listen(port, '127.0.0.1', () => {
  const actual = server.address().port;
  const url = `http://127.0.0.1:${actual}/`;
  patchState({ gate: { status: 'open', url }, __event: 'gate:open' }, cwd);
  console.log(`[aidd:gate] serving ${P.gateHtml}`);
  console.log(`[aidd:gate] OPEN ${url}`);
  console.log(`[aidd:gate] waiting for submission (timeout ${timeoutMin} min)`);
  if (shouldOpen) openBrowser(url);

  timer = setTimeout(() => {
    if (settled) return;
    console.error('[aidd:gate] TIMEOUT — no submission received. Gate is still unpassed.');
    patchState({ gate: { status: 'timed-out' }, __event: 'gate:timeout' }, cwd);
    finish(2);
  }, Math.max(1, timeoutMin) * 60_000);
});

process.on('SIGINT', () => {
  console.error('[aidd:gate] interrupted before submission');
  finish(2);
});
