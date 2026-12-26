# Court style and camera

Inside the hall the HUD offers two court styles, `Pro Mat` and `Wood Hall`, and `Reset view` restores the default broadcast camera after orbiting, panning or zooming.

## Sub-features

- `court-style` switches between `Pro Mat` and `Wood Hall` and remembers the choice.
- `camera-reset` restores the default camera with `Reset view`.

## How to get to it (user POV)

- Enter the hall; the `COURT` buttons and `Reset view` are under the scoreboard.

## Driving it with verify-web

Preconditions:

- The instance is healthy; inside the hall.

- **Switch style.** Run `$V browser screenshot court-01-pro-mat`, then click `Wood Hall` (`$V browser eval "[...document.querySelectorAll('#court-style button')].find(b=>b.textContent==='Wood Hall').click()"`). The court look changes and `Wood Hall` is marked active. Run `$V browser screenshot court-02-wood-hall`.
- **Persist.** Reload and enter again; the saved style is used.
- **Reset view.** Run `$V browser click '#cam-controls button'`. The camera returns to the broadcast view.

## Gotchas

- Court style buttons are created by `src/ui/hud.js` inside `#court-style`.
- Style choice is stored in `localStorage`; a fresh profile uses the default.
