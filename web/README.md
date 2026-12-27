# Shuttle Queue web app

`index.html` is the standalone Shuttle Queue web application, paired with `cloud.js` for real-time multi-club Firebase sync. The dashboard adapts to phones with Courts / Queue tabs, keeps the queue beside courts on tablets, and expands the court grid on laptops and desktops. Playing courts animate a rallying shuttlecock with independent paths and speeds; Reduce Motion hides it.

Open it via Firebase Hosting (`https://hampashers.web.app`) or a local HTTP server. In **Local Offline Mode**, sessions are saved in browser `localStorage`.

Keep `cloud.js`, `manifest.json`, `logo.png`, `app-icon.png`, and `courtside-podium.webp` alongside `index.html` when copying or hosting the web app.

Run its syntax and embedded self-checks with:

```sh
node --check web/cloud.js
node tools/web-check.js web/index.html
```

## Notes on matching and data transfer

- Players have seven fixed levels (`Low beginner` … `Pro`) set by the organiser; results never change them.
- Queue matching is **Auto**: same or neighbouring level, then up to 2 levels, never wider (the court waits instead). An optional Session Settings switch, **3 levels to avoid repeats**, lets a doubles game go 3 levels apart with exactly even teams when every closer game would be a repeat (`--wide` in `tools/web-sim.js --parity`). Equal Skill and Balanced Skill are hidden from Session Settings, and live sessions saved in them load as Auto.
- **Locked Teammates** replace the older pair-request percentages (`--locks` in `tools/web-sim.js --parity`).
- **Settings → Export Data / Import Data** moves sessions between devices by copying and pasting a single text code. Matching session IDs are replaced and other sessions are retained. Invalid or incomplete codes are rejected before saved sessions change.
- Streaks show 🔥 after three wins and 🧊 after three losses. A player on a 3-win streak can also be matched one level up in doubles (counted at that level for the 2-level limit and team balance) until they lose; levels themselves never change and there is no preferential hot/cold teaming.
