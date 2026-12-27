# Shuttle Queue 🏸

Run a badminton club night without juggling a paper queue. Shuttle Queue is a web app backed by Firebase that manages courts, fair player turns, balanced matches, discrete player levels, standings, tournaments, and real-time multi-club syncing.

[Open the web app](https://hampashers.web.app) · [Full playing rules](RULES.md) · [MIT license](LICENSE)

## Features

- **Multi-club live directory (Web + Firebase):** browse active clubs at [hampashers.web.app](https://hampashers.web.app), create a club with just a club name and admin password, and enter any club as:
  - **Player (View Only):** watch live courts, projected Up Next, queue order, standings/podium, and match history in real time with zero mutating controls.
  - **Admin:** unlock full control of courts, players, and sessions with the club's admin password, plus one-tap **Share Link** (`/club/<slug>?role=player`), **Player View** preview, and **Change Admin Password**.
- **Multiple courts:** run singles and doubles together, start ready courts, and see each court's next game (plus projected upcoming games for busy courts) without booking a player twice.
- **Fair player rotation:** counted games and rest order guide selection, with support for arrivals, sitting out, returning players, late-arrival rules, Catch Up, and organiser adjustments.
- **Auto matching:** same or neighbouring levels first, then up to two levels apart (plus an optional **3 levels to avoid repeats** switch for even teams, and temporary one-level-up matching in doubles during a 3-win streak).
- **Control when you need it:** shuffle a lineup, lock one side, replace a player, select a manual lineup, or lock regular teammates together.
- **Scheduled matches:** reserve exact teams after their first game, with court assignment, postponement, cancellation, and queue-priority protections.
- **Seven discrete skill levels (no numeric ratings):** Low beginner, High beginner, Low interm, High interm, Low adv, High adv, and Pro. Levels are organiser-set and never change automatically from wins/losses; evidence-based level check suggestions appear in All Players after enough games across sessions.
- **Standings & shareable screenshots:** ranked by win percentage, total wins, and average opponent difficulty, with a Courtside trophy podium and full-length screenshot export.
- **Tournament play:** round robin followed by a double-elimination bracket, for singles or doubles.
- **Adaptive interface:** responsive layouts tuned for mobile phones (Courts/Queue tabs), tablets, desktop, light/dark appearance, and court rally animations that respect Reduce Motion.

## Queue matching

Auto prefers players at the same or neighbouring levels, then up to two levels apart. Automatic games never exceed that limit unless **3 levels to avoid repeats** is enabled in Session Settings (which only allows 3-level doubles games with evenly balanced teams when every closer game would repeat). Game counts, rest, teammate locks, and partnership rotation guide picks. Manual lineups and scheduled matches retain their overrides.

Players have seven discrete levels: **Low beginner, High beginner, Low interm, High interm, Low adv, High adv, Pro**. Only the organiser changes a level. Results can trigger a level review suggestion after enough evidence across multiple sessions; they never change levels automatically.

See [RULES.md](RULES.md) for the complete specification and tunable values.

## Use the app

Open **[hampashers.web.app](https://hampashers.web.app)** on any phone, tablet, or computer:

1. Select an active club from the directory (or tap **Create a Club** to register your own club with a club name and admin password).
2. Choose **Enter as Player** for a live read-only view, or **Enter as Admin** with your club's admin password to run sessions.
3. Need offline browser-only play? Tap **Local Offline Mode** on the Active Clubs screen. **Settings → Export Data / Import Data** also supports manual copy/paste JSON transfer between devices.

To run the web app locally:

```sh
python3 -m http.server 8080 --directory web
# Open http://localhost:8080
```

Keep `web/cloud.js`, `web/logo.png`, `web/app-icon.png`, `web/courtside-podium.webp`, and `web/manifest.json` alongside `web/index.html`.

## Firebase backend & deployment

The multi-club backend runs on Firebase (Spark free tier):

- **Firebase Auth:** Email/Password provider (used under the hood with club-scoped identities so organisers only ever enter a Club Name + Admin Password).
- **Cloud Firestore:** `/clubs/{clubId}` and `/clubs/{clubId}/sessions/{sessionId}`, strictly validated by [firestore.rules](firestore.rules) (public read-only for players; authenticated club-admin-only writes with field whitelists and immutable ownership).
- **Firebase Hosting:** serves `web/` with SPA routing (`/club/<slug>` → `/index.html`).
- **Auto-deploy from GitHub:** pushing changes in `web/` to `main` automatically runs `web-check.js` and deploys to https://hampashers.web.app via [.github/workflows/firebase-hosting-merge.yml](.github/workflows/firebase-hosting-merge.yml) (using the `FIREBASE_SERVICE_ACCOUNT_HAMPASHERS` GitHub Actions secret). Pull requests get automatic preview URLs via [.github/workflows/firebase-hosting-pull-request.yml](.github/workflows/firebase-hosting-pull-request.yml).

Deploy updates manually with the Firebase CLI:

```sh
npx -y firebase-tools@latest deploy --only hosting,firestore --project hampashers
```

## Development and checks

| Location | Purpose |
| --- | --- |
| `web/index.html` | Responsive multi-club web app (Active Clubs, Player view-only mode, Admin mode, UI, and matching engine) |
| `web/cloud.js` | Firebase Modular Web SDK v11 real-time Firestore & Auth module |
| `web/manifest.json` | Web app manifest and icon configuration |
| `firestore.rules` | Firestore Security Rules enforcing public read + club-admin-only schema-validated writes |
| `firebase.json` / `.firebaserc` | Firebase Hosting and Firestore configuration |
| `tools/` | Self-checks, deterministic replays, and simulation diagnostics |
| `RULES.md` | Organiser-facing specification and tunable rules |

Run the checks with Node.js:

```sh
node --check web/cloud.js
node tools/web-check.js web/index.html
node tools/transfer-check.js web/index.html

# Simulation using an exported session file outside version control
node tools/web-sim.js web/index.html /path/to/sessions.json --courts 3 --minutes 180 --runs 30
```

When changing behavior or a tuning constant, update [RULES.md](RULES.md). Do not commit player exports, backups, or signing/credential material.

## License

[MIT](LICENSE) © 2026 blueratdota.
