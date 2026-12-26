# badminton_3d agent notes

Vite + Three.js badminton doubles simulator, served under `/badminton_3d/` on GitHub Pages. The court is procedural; `public/assets/court.glb` is kept for future Blender exports.

Before claiming a gameplay or scene change is done, prove it with `.cursor/skills/verify-badminton-3d/SKILL.md` (launch on port 4615, doctor, drive a mapped feature, keep evidence in `/tmp/verify-badminton-3d-evidence/`, cleanup).

| Rule | Enforced by |
| --- | --- |
| `vite.config.js` keeps `base: '/badminton_3d/'` | `npm run check:repo` (`scripts/check-repo.mjs`), run in CI |
| Public asset URLs are built from `import.meta.env.BASE_URL`, never hardcoded `/assets/...` | `npm run check:repo`, run in CI |
| No env files committed | `npm run check:repo`, run in CI |
| The production build succeeds | `npm run build`, run in CI (pull requests and `main`) |
| Court axes: X = width, Z = length; floor points go to the team on the other half | Past fix 6921190; verify rallies with the verification skill (not machine-checked) |
