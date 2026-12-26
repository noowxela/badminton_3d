#!/usr/bin/env node
// Repo guardrails run by CI (.github/workflows/ci.yml) and locally with `npm run check:repo`.
// 1. vite.config.js keeps base '/badminton_3d/' (GitHub Pages project path).
// 2. Source files do not hardcode root-absolute asset paths ('/assets/...' or '/badminton_3d/...'):
//    build public URLs from import.meta.env.BASE_URL, as src/court/loadCourt.js does.
// 3. No env files are tracked.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
const errors = [];

const vite = fs.readFileSync(path.join(root, 'vite.config.js'), 'utf8');
if (!/base:\s*['"]\/badminton_3d\/['"]/.test(vite)) {
  errors.push("vite.config.js: base must stay '/badminton_3d/' so GitHub Pages serves assets from the project path");
}

for (const f of tracked.filter(f => /^(src\/.*\.js|index\.html)$/.test(f))) {
  const lines = fs.readFileSync(path.join(root, f), 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (/['"`]\/(assets|badminton_3d)\//.test(line) && !/BASE_URL/.test(line)) {
      errors.push(`${f}:${i + 1}: hardcoded root-absolute asset path; prefix with import.meta.env.BASE_URL instead`);
    }
  });
}

for (const f of tracked) if (/^\.env(\..+)?$/.test(path.basename(f)) && path.basename(f) !== '.env.example') errors.push(`${f}: env files must not be committed`);

if (errors.length) {
  console.error('check-repo failed:\n' + errors.map(e => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log('check-repo ok: Pages base, BASE_URL asset paths, no env files');
