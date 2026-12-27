# AGENTS.md

This file provides guidance to Codex (claude.ai/code) when working with code in this repository.

## What this is

Shuttle Queue: a responsive multi-club badminton queue web app backed by Firebase Hosting, Firebase Auth, and Cloud Firestore. It manages a fair player queue, singles/doubles matchmaking across courts, discrete 7-tier skill levels, standings with shareable podium screenshots, scheduled matches, and a double-elimination tournament mode. **[RULES.md](RULES.md) is the spec** of how the app behaves, written for organisers. When you change behaviour or a tunable constant, update `RULES.md` to match (§13 lists the tunable numbers).

## Local preview and checks

No build step or npm dependencies are required to run the app or its checks (Node.js 22+ is used for verification scripts).

```sh
# Local dev server (serves web/ with SPA fallback on port 5173 via .claude/launch.json, or simple static server)
python3 -m http.server 8080 --directory web

# Syntax and embedded self-checks (also run in GitHub Actions on PRs and pushes to main)
node --check web/cloud.js
node tools/web-check.js web/index.html
node tools/transfer-check.js web/index.html
```

### Simulation & diagnostics

- `node tools/web-sim.js web/index.html <sessions.json> --courts 3 [--runs N]` simulates club nights through `web/index.html`'s own matching engine in seconds (supports `--parity`, `--locks "A,B;C,D"`, `--wide`).
- `node tools/web-scan.js web/index.html <sessions.json> [--courts N] [--late "Name:25,..."]` counts odd queue behaviour per night (straight-back calls, players 2+ games behind left waiting, waits over 30, repeats, wide or lopsided games) with examples.
- `node tools/web-tiers.js web/index.html <sessions.json> [--courts N] [--minutes M]` breaks games down by skill tier and counts hot/cold teamings.
- `node tools/web-levels.js web/index.html <sessions.json> [--session "Name"] [--nights 20] [--runs 10] [--true "Name:+1,Name:-1"]` simulates multi-night level checks to measure detection speed and false-flag rates.

Add new engine regression tests to the embedded `selfCheck()` block in `web/index.html`, which `tools/web-check.js` executes.

## Architecture

- **`web/index.html`**: single-file HTML/CSS/JS web application containing the full UI (Active Clubs directory, Player view-only mode, Admin mode, courts dashboard, projected Up Next, queue, standings/podium & screenshot generator, settings, tournament mode), local storage persistence, transfer import/export, matchmaking engine, and embedded `selfCheck()`.
- **`web/cloud.js`**: Firebase Modular Web SDK v11 client handling club directory queries, club creation, club-scoped admin authentication, password changes, and real-time Firestore session sync.
- **`web/manifest.json`, `web/logo.png`, `web/app-icon.png`, `web/courtside-podium.webp`**: PWA manifest and static visual assets served alongside `index.html`.
- **`firestore.rules` / `firestore.indexes.json` / `firebase.json` / `.firebaserc`**: Firestore security rules (public read-only, schema-validated club-admin-only writes) and Firebase Hosting configuration (SPA rewrite `/club/**` → `/index.html`).
- **`.github/workflows/`**: CI workflows running `node --check web/cloud.js` and `node tools/web-check.js web/index.html`, then deploying previews (PRs) or live Hosting (`main`) to Firebase (`hampashers`).

Key implementation points:

- **Backward-compatible persistence:** saved sessions (in `localStorage`, Firestore, and Export/Import Data codes) must keep loading cleanly across updates; treat new fields as optional and preserve migration paths for legacy saves.
- **One source of truth for "who plays next":** open-court previews and Start read from the same matchmaking state so Start always begins what is displayed; busy courts show projected upcoming games.
- **Deterministic shuffles & hand-set lineups:** shuffles are deterministic per shuffle count and pin other open courts so previews do not jump on re-render.
- **Discrete levels:** seven fixed organiser-set levels (`Low beginner` through `Pro`). Match results never mutate saved levels; they only feed optional level-check suggestions in All Players.

## Conventions

- Tunable rule values are top-level constants in `web/index.html` and documented in `RULES.md` §13. Many are marked with `// ponytail:` comments that name deliberate simplifications and when to revisit them. Keep that convention when cutting a corner on purpose.

## User update preferences

- Starting November 2, 2026 (Asia/Manila), do not commit, push, publish, or otherwise update any GitHub copy unless the user explicitly asks. Local work remains allowed.
