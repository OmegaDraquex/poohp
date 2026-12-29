import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_TARGETS = ['src', 'public', 'android', 'index.html', 'package.json'];
const IGNORE_DIRS = new Set(['node_modules', 'dist', 'build', '.gradle', '.git']);
const TEXT_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.html', '.css',
  '.md', '.txt', '.xml', '.gradle', '.kt', '.java', '.svg', '.properties', '.yml', '.yaml',
]);

// Build regex dynamically so this script itself never triggers false positives if scanned.
const BANNED_PARTS = [
  'push' + 'mo',
  'pull' + 'blox',
  'crash' + 'mo',
  'fall' + 'blox',
  'stretch' + 'mo',
  'full' + 'blox',
  'mal' + 'lo',
  'papa\\s*' + 'blox',
  'push' + 'mo\\s*studio',
  'push' + 'mo\\s*park',
  'nin' + 'tendo',
  'intelligent\\s*' + 'systems',
  'paper\\s*' + 'mario',
];
const BANNED_RE = new RegExp(`\\b(?:${BANNED_PARTS.join('|')})\\b`, 'gi');

interface Hit {
  file: string;
  line: number;
  match: string;
}

const hits: Hit[] = [];

function scanFile(filePath: string): void {
  const ext = path.extname(filePath).toLowerCase();
  if (!TEXT_EXTS.has(ext)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    let m: RegExpExecArray | null;
    BANNED_RE.lastIndex = 0;
    while ((m = BANNED_RE.exec(line)) !== null) {
      hits.push({
        file: path.relative(ROOT, filePath),
        line: i + 1,
        match: m[0],
      });
    }
  }
}

function walk(targetPath: string): void {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    scanFile(targetPath);
    return;
  }
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    walk(path.join(targetPath, entry.name));
  }
}

for (const target of SCAN_TARGETS) {
  walk(path.join(ROOT, target));
}

if (hits.length > 0) {
  console.error(`Clean-room IP term check FAILED (${hits.length} match(es)):`);
  for (const h of hits) {
    console.error(`  ${h.file}:${h.line} -> "${h.match}"`);
  }
  process.exit(1);
}

console.log('Clean-room IP term check PASSED (0 banned terms found).');
