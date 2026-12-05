# Shuttle Queue 🏸

Run a badminton club night without juggling a paper queue. Shuttle Queue manages courts, fair player turns, balanced matches, discrete player levels, tournaments, and real-time club syncing across iPad and the web.

[Open the web app](https://hampashers.web.app) · [Full playing rules](RULES.md) · [MIT license](LICENSE)

## Screenshots

iPad app screens with a fictional demo roster. Players have seven organiser-set levels, from Low beginner through Pro. The web app also adapts cleanly to mobile phones and iPad mini (portrait & landscape).

| Home | Live courts and queue | Player levels |
| --- | --- | --- |
| <img src="docs/screenshots/ipad-home.png" width="320" alt="Shuttle Queue Home with session creation, All Players, How the App Works, and a demo club night"> | <img src="docs/screenshots/ipad-courts.png" width="320" alt="Three doubles courts playing with the Auto queue and named player levels"> | <img src="docs/screenshots/ipad-levels.png" width="320" alt="All Players showing fictional players across the seven fixed levels"> |

## Features

- **Multi-club live directory (Web + Firebase):** browse active clubs at [hampashers.web.app](https://hampashers.web.app), create a club with just a club name and admin password, and enter any club as:
  - **Player (View Only):** watch live courts, projected Up Next, queue order, standings/podium, and match history in real time with zero mutating controls.
  - **Admin:** unlock full control of courts, players, and sessions with the club's admin password, plus one-tap **Share Link** (`/club/<slug>?role=player`) and **Player View** preview.
- **Offline-first iPad Cloud Sync:** connect the iPad app to any club from **Club Cloud Sync** on the Home screen. Run the entire club night completely offline — every change and deletion is queued durably on-device (`Documents/cloud-sync.json`) and syncs automatically to Firebase as soon as the iPad reconnects (`NWPathMonitor`, zero third-party Swift packages).
- **Multiple courts:** run singles and doubles together, start ready courts, and see each court's next game without booking a player twice.
- **Fair player rotation:** counted games and rest order guide selection, with support for arrivals, sitting out, returning players, late-arrival rules, and organiser adjustments.
- **Auto matching:** same or neighbouring levels first, then up to two levels apart (plus an optional **3 levels to avoid repeats** switch for even teams, and temporary one-level-up matching in doubles during a 3-win streak).
- **Control when you need it:** shuffle a lineup, lock one side, replace a player, select a manual lineup, or lock regular teammates together.
- **Scheduled matches:** reserve exact teams after their first game, with court assignment, postponement, cancellation, and queue-priority protections.
- **Seven discrete skill levels (no numeric ratings):** Low beginner, High beginner, Low interm, High interm, Low adv, High adv, and Pro. Levels are organiser-set and never change automatically from wins/losses; evidence-based level check suggestions appear in All Players after enough games across sessions.
- **Tournament play:** round robin followed by a double-elimination bracket, for singles or doubles.
- **Adaptive interface:** responsive layouts tuned for mobile phones (Courts/Queue tabs), iPad mini (portrait & landscape), desktop, light/dark appearance, and court rally animations that respect Reduce Motion.

## Queue matching

Auto prefers players at the same or neighbouring levels, then up to two levels apart. Automatic games never exceed that limit unless **3 levels to avoid repeats** is enabled in Session Settings (which only allows 3-level doubles games with evenly balanced teams when every closer game would repeat). Game counts, rest, teammate locks, and partnership rotation guide picks. Manual lineups and scheduled matches retain their overrides.

Players have seven discrete levels: **Low beginner, High beginner, Low interm, High interm, Low adv, High adv, Pro**. Only the organiser changes a level. Results can trigger a level review suggestion after enough evidence across multiple sessions; they never change levels automatically.

See [RULES.md](RULES.md) for the complete specification and tunable values.

## Use the app

### Web (Firebase Hosting)

Open **[hampashers.web.app](https://hampashers.web.app)** on any phone, tablet, or computer:

1. Select an active club from the directory (or tap **Create a Club** to register your own club with a club name and admin password).
2. Choose **Enter as Player** for a live read-only view, or **Enter as Admin** with your club's admin password to run sessions.
3. Need offline browser-only play? Tap **Local Offline Mode** on the Active Clubs screen. **Settings → Export Data Code / Import Data Code** also supports manual JSON transfer between devices.

To run the web app locally:

```sh
python3 -m http.server 8080 --directory web
# Open http://localhost:8080
```

Keep `web/cloud.js`, `web/logo.png`, and `web/app-icon.png` alongside `web/index.html`.

### Native iPad app

Requires **iPadOS 17 or later**, macOS, and Xcode. The app uses SwiftUI, Swift 5 mode, and **zero third-party dependencies** (Cloud Sync uses native `Network` + `URLSession` against Firebase Auth & Firestore REST APIs).

1. Clone this repository and open `ShuttleQueue.xcodeproj`.
2. Select the **ShuttleQueue** scheme and your simulator or iPad.
3. For a physical device, select your development team under Signing & Capabilities.
4. Build and run. Always use an optimized **Release** build for club nights (Debug builds run extensive self-checks and are slower at matchmaking).
5. Tap **Club Cloud Sync** on the Home screen to create a club or connect to an existing one using its club name and admin password.

```sh
# Debug build for an iPad simulator (runs all self-checks at launch)
xcodebuild -project ShuttleQueue.xcodeproj -scheme ShuttleQueue \
  -configuration Debug -destination 'platform=iOS Simulator,name=iPad mini (A17 Pro)' \
  -derivedDataPath build/sim build

# Optimized Release build for a physical iPad
xcodebuild -project ShuttleQueue.xcodeproj -scheme ShuttleQueue \
  -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath build/dev -allowProvisioningUpdates build

# Install onto a connected iPad (preserves existing saved sessions)
xcrun devicectl device install app --device <iPad-UDID> \
  build/dev/Build/Products/Release-iphoneos/ShuttleQueue.app
```

Free Apple development signing expires after seven days. The app shows its signing expiry in **Settings → This iPad copy**; reinstall a freshly signed build to renew it. Updating the same app preserves its saved sessions.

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
| `ShuttleQueue/ShuttleQueueApp.swift` | Models, discrete `SkillLevel`, persistence, matchmaking, offline-first `CloudSync`, self-checks, and simulation |
| `ShuttleQueue/ContentView.swift` | Native session, court, player, settings, and `CloudSyncSheet` UI |
| `ShuttleQueue/Tournament.swift` | Tournament model, matching, and views |
| `web/index.html` | Responsive multi-club web app (Active Clubs, Player view-only mode, Admin mode, and matching engine) |
| `web/cloud.js` | Firebase Modular Web SDK v11 real-time Firestore & Auth module |
| `firestore.rules` | Firestore Security Rules enforcing public read + club-admin-only schema-validated writes |
| `firebase.json` / `.firebaserc` | Firebase Hosting, Auth, and Firestore configuration |
| `tools/` | Browser self-checks, deterministic replays, and simulation diagnostics |
| `RULES.md` | Organiser-facing specification and tunable rules |

Run the browser checks with Node.js:

```sh
node --check web/cloud.js
node tools/web-check.js web/index.html

# Deterministic parity or simulation using an exported session file outside version control
node tools/web-sim.js web/index.html /path/to/session.json --courts 3 --minutes 180 --runs 30
```

The simulator runs native `assert`-based self-checks (including `CloudSync.selfCheck()`) on every Debug launch. Launch with `-simulate` for virtual nights, or use `-parity -courts 3` and `tools/web-sim.js --parity` to compare native/web matching.

When changing behavior or a tuning constant, update [RULES.md](RULES.md) and keep native and web matching consistent. Do not commit player exports, device backups, signing material, or build output.

## License

[MIT](LICENSE) © 2026 blueratdota.
