---
name: verify-badminton-3d
description: Launch the badminton doubles simulator (noowxela/badminton_3d, Vite + Three.js) on an isolated port and drive it like a player in headless Chrome (software WebGL) to prove a change works. Use after editing src/ or index.html, before claiming a badminton_3d change is done, or when asked to verify entering the hall, serving and rallies, scoring, court styles, camera or Watch rally.
---

# Verify badminton-3d

A static Vite + Three.js game served under `/badminton_3d/`. It opens **outside** a badminton hall: the HUD offers `Enter hall` and `Watch rally`, or click/tap the door. Inside, the player (1 human + 3 simple AI, doubles) serves and hits with Space, click, or the on-screen `Serve` / `HIT` buttons, moves with WASD/arrows, and resets with `New rally` or R. Rally-point scoring to 21, win by 2, cap 30. The HUD shows the scoreboard (`#score-a`, `#score-b`), `#status`, serve info, court style buttons (`Pro Mat`, `Wood Hall`) and `Reset view`.

All commands run from the repo root. The driver is `.cursor/skills/verify-badminton-3d/scripts/verify-web.cjs` (Node 22+, only the repo's own `npm ci`; browser commands need Chrome, override with `CHROME=/path/to/chrome`). Run it with no arguments to list commands. Settings are in `verify.config.json` next to `SKILL.md`.

```bash
V=.cursor/skills/verify-badminton-3d/scripts/verify-web.cjs
```

Read `features/README.md` first, then the feature file for the behaviour you are proving.

## Launch

```bash
$V launch --port 4615 --evidence /tmp/verify-badminton-3d-evidence
```

- Runs `npm run build`, then `vite preview` on `127.0.0.1:<port>` detached. Ready means `GET /badminton_3d/` returns 200 with `game-canvas`.
- Chrome starts with SwiftShader software WebGL, so Three.js renders without a GPU (slower; animations take longer).
- Options: `--port` (default 4615), `--evidence` (default `/tmp/verify-badminton-3d-evidence`), `--no-build`.
- State goes to `${VERIFY_STATE:-/tmp/verify-badminton-3d-state.json}`. For a parallel run give each run its own `VERIFY_STATE`, port and evidence dir.
- `launch` refuses a port that already answers HTTP and a second launch while the state file's instance is alive.

## Doctor

```bash
$V doctor
```

Read-only. Prints JSON, exits non-zero when the instance is not worth driving: server pid alive, `GET /badminton_3d/` is 200, the port is owned by our server (`ss`), HEAD at launch vs now (preview serves the build made at launch; relaunch after code changes).

## Drive

```bash
$V browser goto                                   # opens /badminton_3d/, waits for #game-canvas + ~4 s
$V browser click '#enter-hall'
$V browser click '#watch-rally'
$V browser press space                            # serve / hit
$V browser press w                                # move (single key events; holding a key is not supported)
$V browser click '#btn-hit'
$V browser click '#btn-new-rally'
$V browser click-at 700 450                       # click the canvas (door, or hit inside)
$V browser text '#status'
$V browser eval "document.getElementById('score-a').textContent + '-' + document.getElementById('score-b').textContent"
$V browser aria                                   # visible HUD controls
$V browser screenshot NAME                        # -> <evidence>/NAME.png
$V browser viewport 390 844                       # phone layout
$V browser console
```

Stable handles: `#game-canvas`, `#enter-hall`, `#watch-rally`, `#play-cta`, `#btn-serve`, `#btn-hit`, `#btn-new-rally`, `#status`, `#score-a`, `#score-b`, `#serve-info`, `#court-style .style-btn`, `#cam-controls button` (`Reset view`). Buttons marked `hidden` are not shown; `aria` lists only visible ones.

## Evidence

```bash
$V evidence enter-status.txt "$($V browser text '#status')"
```

- Evidence goes to the `--evidence` directory (default `/tmp/verify-badminton-3d-evidence`), outside the run dir, so cleanup keeps it. `cleanup` copies recorded console errors there as `console-errors.jsonl`.
- Proof standard: use the real controls (buttons, Space), capture before + after screenshots and HUD text (`#status`, scores). Game state lives only in the page, so the HUD is the observable state.
- Known noise: the page requests `/favicon.ico`, which 404s (no favicon in the repo). Those `log-network` entries in `console-errors.jsonl` are expected; any other error is not.
- Software WebGL renders the same scene more slowly; judge behaviour by HUD state and screenshots, not frame rate.

## Cleanup

```bash
$V cleanup
```

Stops only the Chrome and preview processes recorded by this run's `launch` (plus children), deletes the run dir under `/tmp`, removes the state file, and reports leftovers. It never deletes the evidence directory and lists what remains. Never kill processes by name.

## Helpers

- `.cursor/skills/verify-badminton-3d/scripts/verify-web.cjs` — executable Node script, the only helper. Commands: `launch`, `doctor`, `browser <goto|eval|click|click-at|fill|select|press|text|aria|screenshot|upload|downloads|console|viewport>`, `http`, `evidence`, `cleanup`, `status`.
- `.cursor/skills/verify-badminton-3d/verify.config.json` — port, build/serve commands, base path, ready selector, SwiftShader flags.
