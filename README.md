# Year 2 QBank

UWorld-style question bank for Year 2 medicine (7,523 MCQs, 106 lectures). Plain HTML/CSS/JS, no framework, no server. Progress is stored in the browser (`localStorage`); Settings has copy/paste and file backup.

## Files
- `src/app.js`, `src/style.css` – the app. **Edit these.**
- `bank.json` – all questions (fetched by the page).
- `make.py` – builds `index.html` (`python make.py`) or a one-file `dist/offline.html` (`python make.py offline`).
- `sw.js`, `manifest.webmanifest`, `icon.svg` – offline cache + "install to home screen".
- `tools/build_data.py` – how `bank.json` was merged from the original per-bank files (needs those source files).
- `.github/workflows/pages.yml` – auto-deploys to GitHub Pages on every push to `main`.

## Run locally
```
python make.py
python -m http.server 8000     # open http://localhost:8000
```

## Deploy (GitHub Pages)
1. Push to a GitHub repo, branch `main`.
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. The site appears at `https://<username>.github.io/<repo>/` after the first workflow run.

When `index.html` or `bank.json` changes, bump `VERSION` in `sw.js` so phones fetch the new copy.
