#!/usr/bin/env node
// Repeatable frame-time benchmark for badminton_3d.
//
//   npm run bench                 # build, serve production bundle, run scenarios
//   npm run bench -- --no-build   # reuse existing dist/
//   npm run bench -- --runs 5 --json bench-results/after.json --profile
//   npm run bench -- --dir /tmp/b3d-base --no-build   # benchmark another checkout's dist/
//
// The benchmark records browser CPU time from Linux /proc. First-time setup:
//   npx playwright install chromium
//
// Headless Chromium (Playwright) with SwiftShader software WebGL, because the
// benchmark box has no GPU. Absolute frame times are therefore box-relative and
// dominated by software rasterisation; compare runs on the same machine and
// look at relative changes, plus the CPU-side metrics (main-thread ms per
// frame, JS self time per function from the CPU profile).
import { chromium } from 'playwright';
import { preview } from 'vite';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { cpuMs, findBrowserPid } from './lib/proc-cpu.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const RUNS = Number(opt('--runs', 3));
const PORT = Number(opt('--port', 4631));
const JSON_OUT = opt('--json', null);
const PROFILE = args.includes('--profile');
const LABEL = opt('--label', '');
const VIEWPORT = { width: 1280, height: 720 };
const BASE = '/badminton_3d/';

const ROOT = path.resolve(opt('--dir', process.cwd()));

if (!args.includes('--no-build')) {
  execSync('npm run build', { stdio: 'ignore', cwd: ROOT });
}

// Serve in-process so the server always stops with this script, and fail if the
// port is taken instead of silently measuring a leftover server's build.
const localIndex = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
const bundles = [...localIndex.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const url = `http://127.0.0.1:${PORT}${BASE}`;

// Installed before any page script: counts GL draw calls/triangles per frame and
// records rAF intervals plus main-thread time spent inside rAF callbacks.
const INIT = `
(() => {
  const b = (window.__bench = { frames: [], draws: 0, tris: 0, cbMs: 0, perFrame: [] });
  const count = (mode, n, instances = 1) => {
    b.draws++;
    if (mode === 4) b.tris += (n / 3) * instances;
    else if (mode === 5 || mode === 6) b.tris += Math.max(0, n - 2) * instances;
  };
  for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!P) continue;
    const pr = P.prototype;
    const de = pr.drawElements, da = pr.drawArrays;
    pr.drawElements = function (mode, n, ...r) { count(mode, n); return de.call(this, mode, n, ...r); };
    pr.drawArrays = function (mode, f, n) { count(mode, n); return da.call(this, mode, f, n); };
    if (pr.drawElementsInstanced) {
      const dei = pr.drawElementsInstanced;
      pr.drawElementsInstanced = function (mode, n, ...r) { count(mode, n, r[2]); return dei.call(this, mode, n, ...r); };
    }
  }
  const raf = window.requestAnimationFrame.bind(window);
  let last = null;
  window.requestAnimationFrame = (cb) => raf((t) => {
    if (b.recording) {
      if (last !== null) b.frames.push(t - last);
      last = t;
      b.perFrame.push({ draws: b.draws, tris: b.tris });
    }
    b.draws = 0; b.tris = 0;
    const s = performance.now();
    try { return cb(t); } finally { if (b.recording) b.cbMs += performance.now() - s; }
  });
  b.start = () => { b.frames = []; b.perFrame = []; b.cbMs = 0; last = null; b.recording = true; b.t0 = performance.now(); };
  b.stop = () => { b.recording = false; b.t1 = performance.now(); };
})();
`;

const pct = (arr, p) => {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const median = (a) => pct(a, 50);
const r2 = (x) => Math.round(x * 100) / 100;

let browserPid = null;
async function measure(page, ms) {
  await page.evaluate(() => window.__bench.start());
  const c0 = cpuMs(browserPid);
  await page.waitForTimeout(ms);
  const cpu = cpuMs(browserPid) - c0;
  const d = await page.evaluate(() => {
    window.__bench.stop();
    const b = window.__bench;
    return {
      frames: b.frames,
      cbMs: b.cbMs,
      dur: b.t1 - b.t0,
      draws: b.perFrame.map((f) => f.draws),
      tris: b.perFrame.map((f) => f.tris),
      heap: performance.memory ? performance.memory.usedJSHeapSize : null,
      status: document.getElementById('status')?.textContent,
      score: document.getElementById('score-a')?.textContent + '-' + document.getElementById('score-b')?.textContent,
    };
  });
  const f = d.frames;
  return {
    n: f.length,
    p50: pct(f, 50),
    p95: pct(f, 95),
    p99: pct(f, 99),
    mean: f.reduce((a, b) => a + b, 0) / f.length,
    longPct: (100 * f.filter((x) => x > 16.7).length) / f.length,
    cpuMsPerFrame: d.cbMs / Math.max(1, f.length),
    procCpuMsPerFrame: cpu / Math.max(1, f.length),
    draws: median(d.draws),
    tris: median(d.tris),
    heapMB: d.heap ? d.heap / 1048576 : null,
    status: d.status,
    score: d.score,
  };
}

async function loadAndReady(page) {
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => /Enter hall|door/i.test(document.getElementById('status')?.textContent || ''), null, { timeout: 30000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return Date.now() - t0;
}

async function enterInside(page, button) {
  await page.click(button);
  await page.waitForFunction(() => /Watching|serve/i.test(document.getElementById('status')?.textContent || ''), null, { timeout: 60000 });
  await page.waitForTimeout(1500); // first serve
}

// Scripted gameplay: AI-vs-AI rally, then player-controlled rally with movement and hits.
async function runOnce(browser, profileOut) {
  await browser.addInitScript(INIT);
  let page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const loadMs = await loadAndReady(page);
  const out = { loadMs, scenarios: {} };
  out.scenarios.exterior = await measure(page, 3000);

  await enterInside(page, '#watch-rally');
  let cdp = null;
  if (profileOut) {
    cdp = await browser.newCDPSession(page);
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
    await cdp.send('Profiler.start');
  }
  out.scenarios.watchRally = await measure(page, 12000);
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop');
    fs.writeFileSync(profileOut, JSON.stringify(profile));
  }

  // Take control, serve, play: move around and swing.
  // fresh page: enter as the player (not spectator) and serve
  await page.close();
  page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await loadAndReady(page);
  await enterInside(page, '#enter-hall');
  await page.mouse.move(640, 300);
  await page.keyboard.press('Space');
  await page.evaluate(() => window.__bench.start());
  const pc0 = cpuMs(browserPid);
  const keys = ['a', 'd', 'w', 's'];
  const tEnd = Date.now() + 12000;
  let i = 0;
  while (Date.now() < tEnd) {
    const k = keys[i % keys.length];
    await page.keyboard.down(k);
    await page.mouse.move(400 + ((i * 97) % 480), 250 + ((i * 53) % 250));
    await page.keyboard.press('Space');
    await page.waitForTimeout(350);
    await page.keyboard.up(k);
    const nr = page.locator('#btn-new-rally');
    if (await nr.evaluate((el) => el.classList.contains('urgent')).catch(() => false)) await nr.click().catch(() => {});
    i++;
  }
  const pcpu = cpuMs(browserPid) - pc0;
  const d = await page.evaluate(() => {
    window.__bench.stop();
    const b = window.__bench;
    return { frames: b.frames, cbMs: b.cbMs, draws: b.perFrame.map((f) => f.draws), tris: b.perFrame.map((f) => f.tris), heap: performance.memory?.usedJSHeapSize ?? null, status: document.getElementById('status')?.textContent, score: document.getElementById('score-a')?.textContent + '-' + document.getElementById('score-b')?.textContent };
  });
  const f = d.frames;
  out.scenarios.play = {
    n: f.length, p50: pct(f, 50), p95: pct(f, 95), p99: pct(f, 99),
    mean: f.reduce((a, b) => a + b, 0) / f.length,
    longPct: (100 * f.filter((x) => x > 16.7).length) / f.length,
    cpuMsPerFrame: d.cbMs / Math.max(1, f.length),
    procCpuMsPerFrame: pcpu / Math.max(1, f.length),
    draws: median(d.draws), tris: median(d.tris), heapMB: d.heap ? d.heap / 1048576 : null,
    status: d.status, score: d.score,
  };
  out.errors = errors;
  await page.close();
  return out;
}

function summarizeProfile(file) {
  const p = JSON.parse(fs.readFileSync(file, 'utf8'));
  const nodes = new Map(p.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const hits = new Map();
  for (const n of p.nodes) hits.set(n.id, n.hitCount || 0);
  const total = [...hits.values()].reduce((a, b) => a + b, 0);
  const dt = (p.endTime - p.startTime) / 1000; // ms
  const agg = new Map();
  for (const n of p.nodes) {
    const cf = n.callFrame;
    const file = (cf.url || '').split('/').slice(-2).join('/');
    const key = `${cf.functionName || '(anonymous)'}  ${file}:${cf.lineNumber + 1}`;
    agg.set(key, (agg.get(key) || 0) + (n.hitCount || 0));
  }
  return [...agg.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([k, h]) => ({ fn: k, pct: r2((100 * h) / total), ms: r2((h / total) * dt) }));
}

let server = null;
try {
  server = await preview({ root: ROOT, logLevel: 'silent', preview: { host: '127.0.0.1', port: PORT, strictPort: true, open: false } });
  const servedIndex = await (await fetch(url)).text();
  if (servedIndex !== localIndex) throw new Error('served index.html does not match ' + ROOT + '/dist');
  for (const src of bundles) {
    const u = new URL(src, url);
    const rel = u.pathname.startsWith(BASE) ? u.pathname.slice(BASE.length) : u.pathname.slice(1);
    const served = Buffer.from(await (await fetch(u)).arrayBuffer());
    if (sha(served) !== sha(fs.readFileSync(path.join(ROOT, 'dist', rel)))) throw new Error('served bundle does not match ' + ROOT + '/dist');
  }
  const loadStart = os.loadavg();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'badminton-bench-profile-'));
  const browser = await chromium.launchPersistentContext(profileDir, {
    headless: true,
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'],
  });
  browserPid = findBrowserPid(profileDir);
  const results = [];
  const profDir = fs.mkdtempSync(path.join(os.tmpdir(), 'badminton-bench-'));
  for (let i = 0; i < RUNS; i++) {
    const prof = PROFILE && i === RUNS - 1 ? path.join(profDir, 'watch.cpuprofile') : null;
    results.push(await runOnce(browser, prof));
    process.stderr.write(`run ${i + 1}/${RUNS} done\n`);
  }
  await browser.close();

  const names = ['exterior', 'watchRally', 'play'];
  const metrics = ['p50', 'p95', 'p99', 'mean', 'longPct', 'cpuMsPerFrame', 'procCpuMsPerFrame', 'draws', 'tris', 'heapMB'];
  const summary = { label: LABEL, runs: RUNS, viewport: VIEWPORT, bundles, loadAverageStart: loadStart.map(r2), loadAverageEnd: os.loadavg().map(r2), loadMs: median(results.map((r) => r.loadMs)), scenarios: {} };
  for (const s of names) {
    summary.scenarios[s] = {};
    for (const m of metrics) summary.scenarios[s][m] = r2(median(results.map((r) => r.scenarios[s][m])));
    summary.scenarios[s].lastStatus = results.at(-1).scenarios[s].status;
    summary.scenarios[s].lastScore = results.at(-1).scenarios[s].score;
  }
  summary.errors = results.flatMap((r) => r.errors);

  console.log(`\nbadminton_3d bench${LABEL ? ' [' + LABEL + ']' : ''} — ${RUNS} runs, median, 1280x720, headless Chromium + SwiftShader (box-relative)\n`);
  console.log(`load to first frame: ${summary.loadMs} ms\n`);
  console.log('| scenario | p50 ms | p95 ms | p99 ms | mean ms | >16.7ms % | main-thread ms/frame | browser CPU ms/frame | draws/frame | tris/frame | JS heap MB |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of names) {
    const x = summary.scenarios[s];
    console.log(`| ${s} | ${x.p50} | ${x.p95} | ${x.p99} | ${x.mean} | ${x.longPct} | ${x.cpuMsPerFrame} | ${x.procCpuMsPerFrame} | ${x.draws} | ${x.tris} | ${x.heapMB} |`);
  }
  for (const s of names) console.log(`${s}: status="${summary.scenarios[s].lastStatus}" score=${summary.scenarios[s].lastScore}`);
  if (summary.errors.length) console.log('page errors:', summary.errors);
  const prof = path.join(profDir, 'watch.cpuprofile');
  if (PROFILE && fs.existsSync(prof)) {
    summary.profile = summarizeProfile(prof);
    console.log('\nCPU profile during watchRally (self time):');
    for (const e of summary.profile) console.log(`  ${String(e.pct).padStart(6)}%  ${String(e.ms).padStart(8)} ms  ${e.fn}`);
  }
  if (JSON_OUT) {
    fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true });
    fs.writeFileSync(JSON_OUT, JSON.stringify({ summary, results }, null, 2));
  }
} finally {
  if (server) {
    server.httpServer.closeAllConnections?.();
    await new Promise((resolve) => server.httpServer.close(resolve));
  }
  try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
}
