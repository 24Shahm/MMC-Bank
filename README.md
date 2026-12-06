# Year 2 QBank

UWorld-style question bank for Year 2 medicine (7,523 MCQs, 106 lectures). Plain HTML/CSS/JS, no framework, no server. Progress is stored in the browser (`localStorage`); Settings has copy/paste and file backup, and optional sign-in with cloud sync (Supabase, see [SUPABASE_SETUP.md](SUPABASE_SETUP.md)).

## Files
- `src/app.js`, `src/style.css` – the app. **Edit these.**
- `bank.json` – all questions (fetched by the page).
- `make.py` – builds `index.html` (`python make.py`) or a one-file `dist/offline.html` (`python make.py offline`).
- `sw.js`, `manifest.webmanifest`, `icon.svg` – offline cache + "install to home screen".
- `supabase-config.js` – optional cloud sync settings (project URL + anon/publishable key; never the service_role key). Empty = local only.
- `tools/build_data.py` – how `bank.json` was merged from the original per-bank files (needs those source files).

## Run locally
```
python make.py
python -m http.server 8000     # open http://localhost:8000
```

## Deploy (GitHub Pages)
Repo **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`**. Run `python make.py` and commit `index.html` before pushing; GitHub serves the repo root.

When `index.html` or `bank.json` changes, bump `VERSION` in `sw.js` so phones fetch the new copy.
