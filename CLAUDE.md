# Notes for Claude Code

Single-page vanilla-JS app. Edit `src/app.js` / `src/style.css`, then run `python make.py` to regenerate `index.html` (commit it – GitHub Pages serves the committed file; there is no CI build).

- `render()` rebuilds `#app`; events go through delegation on `[data-act]` plus a global keydown handler.
- Progress `P` lives in `localStorage` key `yr2-qbank-v1` (don't rename; it would wipe users' progress). Shape: `q[id]=[attempts,correct,last,ts,ms]`, `fl`, `nt`, `rp`, `blocks`, `stu`, `srs`, `days`, `cnt`, `set`, `cfg`.
- Global question id = `bankIdx*10000 + localId`; lecture key `"bank:lec"`.
- Page is `STANDALONE` when it has `data-site` (hosted) or embedded `#bankdata` (offline file).
- `window.__qbank` exposes `P()` and `S` for Playwright tests.
- Must work at phone width (~400px), light + dark.
- Bump `VERSION` in `sw.js` after changing `bank.json` or the app.
