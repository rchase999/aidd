import fs from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set([
  '.git', '.aidd', '.omc', 'node_modules', 'dist', 'build', 'out', 'target',
  'vendor', '.venv', 'venv', '__pycache__', '.next', '.nuxt', '.svelte-kit',
  'coverage', '.gradle', '.idea', '.vscode', 'Pods', 'DerivedData'
]);

const MANIFESTS = [
  ['package.json', 'JavaScript / TypeScript'],
  ['deno.json', 'Deno'],
  ['pyproject.toml', 'Python'],
  ['requirements.txt', 'Python'],
  ['Pipfile', 'Python'],
  ['go.mod', 'Go'],
  ['Cargo.toml', 'Rust'],
  ['pom.xml', 'Java (Maven)'],
  ['build.gradle', 'JVM (Gradle)'],
  ['build.gradle.kts', 'Kotlin (Gradle)'],
  ['Gemfile', 'Ruby'],
  ['composer.json', 'PHP'],
  ['pubspec.yaml', 'Dart / Flutter'],
  ['mix.exs', 'Elixir'],
  ['Package.swift', 'Swift'],
  ['CMakeLists.txt', 'C / C++'],
  ['*.csproj', '.NET'],
  ['*.sln', '.NET']
];

const CODE_EXT = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.svelte', '.vue',
  '.py', '.go', '.rs', '.java', '.kt', '.rb', '.php', '.dart', '.ex', '.exs',
  '.swift', '.c', '.h', '.cc', '.cpp', '.hpp', '.cs', '.scala', '.sh', '.sql'
]);

/**
 * Bounded walk — depth and entry capped so this stays fast on large trees.
 */
function walk(dir, { maxDepth = 4, maxEntries = 6000 } = {}) {
  const files = [];
  const queue = [[dir, 0]];
  while (queue.length && files.length < maxEntries) {
    const [current, depth] = queue.shift();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') && entry.name !== '.github') {
        if (SKIP_DIRS.has(entry.name)) continue;
      }
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        if (depth < maxDepth) queue.push([path.join(current, entry.name), depth + 1]);
      } else if (entry.isFile()) {
        files.push(path.join(current, entry.name));
        if (files.length >= maxEntries) break;
      }
    }
  }
  return files;
}

/**
 * Decide whether this directory already contains a project.
 * Returns evidence, never a bare boolean — the caller shows its reasoning to the user.
 */
export function detectProject(cwd = process.cwd()) {
  const files = walk(cwd);
  const rel = (f) => path.relative(cwd, f).replace(/\\/g, '/');

  const manifests = [];
  for (const [pattern, label] of MANIFESTS) {
    if (pattern.startsWith('*')) {
      const ext = pattern.slice(1);
      const hit = files.find((f) => f.endsWith(ext) && !rel(f).includes('/'));
      if (hit) manifests.push({ file: rel(hit), stack: label });
    } else if (fs.existsSync(path.join(cwd, pattern))) {
      manifests.push({ file: pattern, stack: label });
    }
  }

  const sourceFiles = files.filter((f) => CODE_EXT.has(path.extname(f).toLowerCase()));
  const hasGitHistory = fs.existsSync(path.join(cwd, '.git'));
  const testDirs = ['test', 'tests', '__tests__', 'spec'].filter((d) =>
    fs.existsSync(path.join(cwd, d))
  );
  const docs = ['README.md', 'CONTRIBUTING.md', 'ARCHITECTURE.md', 'CLAUDE.md', 'AGENTS.md'].filter(
    (d) => fs.existsSync(path.join(cwd, d))
  );

  const mode = manifests.length > 0 || sourceFiles.length > 5 ? 'brownfield' : 'greenfield';

  return {
    mode,
    signals: {
      manifests,
      sourceFileCount: sourceFiles.length,
      truncated: files.length >= 6000,
      hasGitHistory,
      testDirs,
      docs,
      topLevelDirs: (() => {
        try {
          return fs
            .readdirSync(cwd, { withFileTypes: true })
            .filter((e) => e.isDirectory() && !SKIP_DIRS.has(e.name))
            .map((e) => e.name)
            .slice(0, 20);
        } catch {
          return [];
        }
      })()
    }
  };
}

export function describeDetection(result) {
  const s = result.signals;
  const lines = [];
  lines.push(`mode: ${result.mode}`);
  if (s.manifests.length) {
    lines.push('manifests:');
    s.manifests.forEach((m) => lines.push(`  ${m.file}  ->  ${m.stack}`));
  } else {
    lines.push('manifests: none found');
  }
  lines.push(`source files: ${s.sourceFileCount}${s.truncated ? '+ (walk truncated)' : ''}`);
  lines.push(`git history: ${s.hasGitHistory ? 'yes' : 'no'}`);
  if (s.testDirs.length) lines.push(`test dirs: ${s.testDirs.join(', ')}`);
  if (s.docs.length) lines.push(`docs: ${s.docs.join(', ')}`);
  if (s.topLevelDirs.length) lines.push(`top-level dirs: ${s.topLevelDirs.join(', ')}`);
  return lines.join('\n');
}
