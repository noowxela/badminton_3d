# Enter the hall

The simulator starts outside a badminton hall. The player walks in by clicking the door, pressing `Enter hall`, or choosing `Watch rally` to see an AI vs AI point and then `Play`.

## Sub-features

- `enter-exterior` shows the hall exterior with `Enter hall` and `Watch rally`.
- `enter-button` enters with `Enter hall` (no raycast needed; works on mobile).
- `enter-door` enters by clicking/tapping the door.
- `enter-watch` plays the AI demo from `Watch rally`, then `Play` gives control.
- `enter-inside` shows the interior court, scoreboard and controls.

## How to get to it (user POV)

- Open the app.
- Desktop: hover the door to open it, click to walk in.
- Mobile: tap the door or use `Enter hall`.

## Driving it with verify-web

Preconditions:

- The instance is healthy; freshly opened page outside the hall.

- **Exterior.** Run `$V browser goto` and `$V browser screenshot enter-01-exterior`. `#status` reads `Tap the door, Enter hall, or Watch rally`; `aria` lists `Enter hall` and `Watch rally`.
- **Enter.** Run `$V browser click '#enter-hall'`. `#status` reads `Entering hall…`, then after the dolly and fade (about 3–5 s) the interior appears: scoreboard `YOU 0 – AI 0`, `Your serve — tap Serve / Space / Click`. Run `$V browser screenshot enter-02-inside`.
- **Door.** Reload, then click the door on the canvas with `$V browser click-at X Y` (find the door in the exterior screenshot; centre of the doorway). Same inside state.
- **Watch rally.** Reload, `$V browser click '#watch-rally'`. An AI vs AI point plays and `#play-cta` (`Play`) appears; click it to take control.

## Gotchas

- The screenshot right after clicking can catch the fade (dark frame). Wait until `#status` leaves `Entering hall…`.
- `Enter hall` and `Watch rally` are hidden once inside.
- Door clicks depend on canvas coordinates and camera; prefer `#enter-hall` for a reliable entry and treat door entry as a separate check.
