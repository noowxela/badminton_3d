# Serve, rally and scoring

Inside the hall the player serves and hits the shuttle; the rally ends when the shuttle lands or goes out, and the scoreboard updates with rally-point scoring (21, win by 2, cap 30). `New rally` or R resets a dead or stuck rally.

## Sub-features

- `rally-serve` serves with Space, click, or `Serve`.
- `rally-hit` returns the shuttle with Space, click, or `HIT`.
- `rally-score` awards the point and updates `#score-a` / `#score-b` and serve info.
- `rally-reset` resets with `New rally` or R.
- `rally-move` moves the human with WASD/arrows.

## How to get to it (user POV)

- Enter the hall, then press Space or click to serve; press again to hit.

## Driving it with verify-web

Preconditions:

- The instance is healthy; inside the hall (see `enter-hall.md`), status `Your serve — tap Serve / Space / Click`.

- **Serve.** Run `$V browser press space`. `#status` changes to `Rally!` and the `HIT` button shows. Run `$V browser screenshot rally-01-served`.
- **Rally.** Repeat `$V browser press space` every ~2 s while the shuttle comes to the player, or click `#btn-hit`. Eventually `#status` reports the rally result and a score changes. Read `$V browser eval "document.getElementById('score-a').textContent + '-' + document.getElementById('score-b').textContent"`.
- **Reset.** Run `$V browser click '#btn-new-rally'`. Status returns to `Your serve — tap Serve / Space / Click`.
- **Proof.** Screenshots before serving, during the rally, and after the point, plus status and score text.

## Gotchas

- Hitting is timing-based; pressing Space when the shuttle is not reachable does nothing. Rally outcomes are not deterministic from the driver's point of view, so assert that the rally progresses and ends, not a specific score.
- The driver sends single key presses; holding WASD to move continuously is not supported.
- A serve that dies before the net was a past bug (6921190); if every serve fails on the server's half, report it.
