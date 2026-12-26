# badminton_3d verification map

This directory is the maintained source for verifying the user-facing behaviour of the badminton doubles simulator. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch an isolated instance with `.cursor/skills/verify-badminton-3d/scripts/verify-web.cjs launch` (production build via `vite preview`, default port 4615, URL `http://127.0.0.1:4615/badminton_3d/`).
- Run `verify-web.cjs doctor` and require `"ok": true`.
- Fresh profile: the app starts outside the hall, score 0–0, default court style.
- Never drive an instance that this verification run did not start.

## Driving conventions

- Start every recipe with `$V browser goto` unless its preconditions say otherwise.
- Prefer the element ids listed in each file.
- `V` means `.cursor/skills/verify-badminton-3d/scripts/verify-web.cjs`.
- Software WebGL is slow; wait for HUD text to change rather than fixed short sleeps.
- Do not remove proof artifacts during cleanup.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof includes a screenshot with the HUD visible, plus `#status` and score text.
- Record the feature ID and entry point used with every artifact.
- Report an unreachable path with the attempted command and the unmet precondition. Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behaviour. It then uses exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify-web`, `Gotchas`.

## Features

- [Enter the hall](./enter-hall.md) covers starting outside, entering with `Enter hall`, the door, and `Watch rally` → `Play`.
- [Serve, rally and scoring](./rally-scoring.md) covers serving, hitting, rally outcomes, the scoreboard and `New rally`.
- [Court style and camera](./court-and-camera.md) covers switching `Pro Mat` / `Wood Hall` and `Reset view`.
