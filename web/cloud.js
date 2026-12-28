// Firebase Modular SDK (v11) cloud backend for Hampashers / Shuttle Queue multi-club live sync.
// Loaded as an ES module before the main script in index.html so Node test harnesses remain untouched.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  runTransaction,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAoyPJHjdcnUH9VMSSizO0mTPz312yAbkQ',
  authDomain: 'hampashers.firebaseapp.com',
  projectId: 'hampashers',
  storageBucket: 'hampashers.firebasestorage.app',
  messagingSenderId: '804102347788',
  appId: '1:804102347788:web:e13322ba15865a53962229',
  measurementId: 'G-WMDVJTN8QQ',
};

const LEVEL_KEYS = ['lowBeginner', 'highBeginner', 'lowInterm', 'highInterm', 'lowAdv', 'highAdv', 'pro'];
const LEVEL_PRESETS = [1, 1.8, 2.6, 3.4, 4.2, 5, 5.8];

function skillToLevelKey(skill) {
  const n = Number.isFinite(skill) ? skill : 3.4;
  const idx = Math.min(LEVEL_KEYS.length - 1, Math.max(0, Math.round((Math.min(5.8, n) - 1) / 0.8)));
  return LEVEL_KEYS[idx];
}

function levelKeyToSkill(levelKey, fallbackSkill) {
  if (typeof levelKey === 'string') {
    const idx = LEVEL_KEYS.indexOf(levelKey);
    if (idx >= 0) return LEVEL_PRESETS[idx];
  }
  if (Number.isFinite(fallbackSkill)) {
    const idx = Math.min(LEVEL_PRESETS.length - 1, Math.max(0, Math.round((Math.min(5.8, fallbackSkill) - 1) / 0.8)));
    return LEVEL_PRESETS[idx];
  }
  return 3.4;
}

function slugify(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}

function isValidSlug(slug) {
  return typeof slug === 'string' && /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug);
}

function authEmail(slug) {
  return `${slug}@clubs.hampashers.web.app`;
}

function stripUndefined(val) {
  if (Array.isArray(val)) return val.map(v => (v === undefined ? null : stripUndefined(v)));
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out;
  }
  return val;
}

function encodePlayerForCloud(p) {
  const out = {
    id: String(p.id),
    name: String(p.name || '').slice(0, 80),
    level: typeof p.level === 'string' && LEVEL_KEYS.includes(p.level) ? p.level : skillToLevelKey(p.skill),
    pref: ['any', 'singles', 'doubles'].includes(p.pref) ? p.pref : 'any',
    paused: !!p.paused,
    readyAt: Number.isFinite(p.readyAt) ? p.readyAt : Date.now(),
  };
  if (p.first) out.first = true;
  if (Number.isFinite(p.since)) out.since = p.since;
  if (Number.isFinite(p.credit)) out.credit = p.credit;
  if (p.away) out.away = true;
  if (p.lock) out.lock = String(p.lock);
  if (Number.isFinite(p.levelSet)) out.levelSet = p.levelSet;
  if (Number.isFinite(p.levelSnooze)) out.levelSnooze = p.levelSnooze;
  if (typeof p.catchUp === 'boolean') out.catchUp = p.catchUp; // true on, false off even under the session switch
  return out;
}

function decodePlayerFromCloud(p, fallbackDate) {
  const out = {
    id: String(p.id),
    name: String(p.name || 'Player'),
    skill: levelKeyToSkill(p.level, p.skill),
    pref: ['any', 'singles', 'doubles'].includes(p.pref) ? p.pref : 'any',
    paused: !!p.paused,
    readyAt: Number.isFinite(p.readyAt) ? p.readyAt : fallbackDate,
  };
  if (p.first) out.first = true;
  if (Number.isFinite(p.since)) out.since = p.since;
  if (Number.isFinite(p.credit)) out.credit = p.credit;
  if (p.away) out.away = true;
  if (p.lock) out.lock = String(p.lock);
  if (Number.isFinite(p.levelSet)) out.levelSet = p.levelSet;
  if (Number.isFinite(p.levelSnooze)) out.levelSnooze = p.levelSnooze;
  if (typeof p.catchUp === 'boolean') out.catchUp = p.catchUp; // true on, false off even under the session switch
  return out;
}

function encodeTournamentForCloud(t) {
  if (!t) return null;
  const out = {
    format: t.format,
    advance: t.advance,
    entrants: (t.entrants || []).map(ids => ({ ids: Array.isArray(ids) ? ids : (ids?.ids || []) })),
    matches: (t.matches || []).map(m => {
      const slot = s => (Array.isArray(s) ? { k: s[0], i: s[1] } : s);
      const copy = { id: m.id, stage: m.stage, label: m.label, a: slot(m.a), b: slot(m.b) };
      if (m.winner != null) copy.winner = m.winner;
      return copy;
    }),
  };
  if (Array.isArray(t.seeds)) out.seeds = t.seeds;
  return out;
}

function decodeTournamentFromCloud(t) {
  if (!t) return null;
  return {
    format: t.format,
    advance: t.advance,
    seeds: Array.isArray(t.seeds) ? t.seeds : null,
    entrants: (t.entrants || []).map(e => (Array.isArray(e) ? e : (e?.ids || []))),
    matches: (t.matches || []).map(m => {
      const slot = s => (Array.isArray(s) ? s : [s.k, s.i]);
      return { id: m.id, stage: m.stage, label: m.label, a: slot(m.a), b: slot(m.b), winner: m.winner ?? null };
    }),
  };
}

/** Encodes a web session strictly matching `firestore.rules` (allowed fields only, no nested arrays, discrete levels). */
function encodeSessionForCloud(x) {
  const nowMs = Date.now();
  const docObj = {
    // Normalize to uppercase UUIDs so Firestore document IDs stay consistent across existing sessions.
    id: String(x.id).toUpperCase(),
    date: Number.isFinite(x.date) && x.date > 0 ? x.date : nowMs,
    updatedAt: nowMs,
    players: (x.players || []).slice(0, 200).map(encodePlayerForCloud),
    courts: (x.courts || []).slice(0, 30).map(c => stripUndefined({
      id: c.id,
      name: c.name,
      format: c.format,
      match: c.match ?? null,
      shuffles: c.shuffles ?? null,
      plan: c.plan ?? null,
      locked: c.locked ?? null,
      manual: c.manual ?? null,
    })),
    results: (x.results || []).slice(0, 500).map(r => {
      const copy = { a: r.a || [], b: r.b || [], court: r.court || '', start: r.start, end: r.end };
      if (r.winner != null) copy.winner = r.winner;
      if (r.label) copy.label = r.label;
      if (r.scheduled) copy.scheduled = r.scheduled;
      if (r.jumpers) copy.jumpers = r.jumpers;
      return stripUndefined(copy);
    }),
  };
  if (typeof x.name === 'string' && x.name.length > 0) docObj.name = x.name.slice(0, 100);
  else docObj.name = null;
  docObj.ended = Number.isFinite(x.ended) && x.ended >= 0 ? x.ended : null;
  if (Number.isFinite(x.hours)) docObj.hours = Math.min(24, Math.max(0, x.hours));
  if (typeof x.wide === 'boolean') docObj.wide = x.wide;
  if (x.lateCatchUp) docObj.lateCatchUp = true; // only when on, so sessions save even before the rules allow it
  if (Number.isInteger(x.maxLevelGap) && x.maxLevelGap >= 1 && x.maxLevelGap <= 6 && x.maxLevelGap !== 2) docObj.maxLevelGap = x.maxLevelGap;
  if (['auto', 'equalSkill', 'balancedSkill'].includes(x.queueMatching)) docObj.queueMatching = x.queueMatching;
  if (Array.isArray(x.scheduled)) docObj.scheduled = x.scheduled.slice(0, 100).map(stripUndefined);
  // only when there are some, so sessions save even before the rules allow the field
  if (Array.isArray(x.nextGames) && x.nextGames.length) docObj.nextGames = x.nextGames.slice(0, 30).map(g => stripUndefined({ format: g.format, a: g.a, b: g.b, note: g.note || null, ...(g.manual ? { manual: true } : {}) }));
  if (typeof x.scheduleUnlocked === 'boolean') docObj.scheduleUnlocked = x.scheduleUnlocked;
  if (typeof x.scheduledActive === 'string') docObj.scheduledActive = x.scheduledActive.slice(0, 100);
  docObj.tournament = x.tournament ? encodeTournamentForCloud(x.tournament) : null;
  return stripUndefined(docObj);
}

function decodeSessionFromCloud(data) {
  const date = Number.isFinite(data.date) && data.date > 0 ? data.date : Date.now();
  const out = {
    id: String(data.id),
    date,
    name: data.name || null,
    ended: Number.isFinite(data.ended) ? data.ended : null,
    players: (data.players || []).map(p => decodePlayerFromCloud(p, date)),
    courts: (data.courts || []).map(c => ({
      id: c.id,
      name: c.name,
      format: c.format || 'doubles',
      match: c.match || null,
      shuffles: c.shuffles || 0,
      plan: c.plan || null,
      locked: c.locked ?? null,
      manual: c.manual || null,
    })),
    results: (data.results || []).map(r => ({
      a: r.a || [],
      b: r.b || [],
      winner: r.winner ?? null,
      court: r.court || '',
      start: r.start,
      end: r.end,
      ...(r.label ? { label: r.label } : {}),
      ...(r.scheduled ? { scheduled: r.scheduled } : {}),
      ...(r.jumpers ? { jumpers: r.jumpers } : {}),
    })),
    tournament: decodeTournamentFromCloud(data.tournament),
  };
  if (Number.isFinite(data.updatedAt)) out.updatedAt = data.updatedAt;
  if (Number.isFinite(data.hours)) out.hours = data.hours;
  if (data.wide) out.wide = true;
  if (data.lateCatchUp) out.lateCatchUp = true;
  if (Number.isInteger(data.maxLevelGap) && data.maxLevelGap >= 1 && data.maxLevelGap <= 6) out.maxLevelGap = data.maxLevelGap;
  if (['auto', 'equalSkill', 'balancedSkill'].includes(data.queueMatching)) out.queueMatching = data.queueMatching;
  if (Array.isArray(data.scheduled)) out.scheduled = data.scheduled;
  if (Array.isArray(data.nextGames) && data.nextGames.length) out.nextGames = data.nextGames.map(g => ({ format: g.format, a: g.a || [], b: g.b || [], ...(g.note ? { note: g.note } : {}), ...(g.manual ? { manual: true } : {}) }));
  if (typeof data.scheduleUnlocked === 'boolean') out.scheduleUnlocked = data.scheduleUnlocked;
  if (data.scheduledActive) out.scheduledActive = data.scheduledActive;
  return out;
}

function friendlyAuthError(err, isCreate) {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') {
    return 'A club with that URL name already exists. Try entering it or pick a different name.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return isCreate ? 'Could not create club.' : 'Incorrect admin password.';
  }
  if (code === 'auth/weak-password') return 'Admin password must be at least 6 characters.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Wait a moment and try again.';
  if (code === 'auth/network-request-failed') return 'No internet connection. Check your connection and try again.';
  return err?.message || 'Authentication failed.';
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let authReadyResolve;
const authReady = new Promise(r => { authReadyResolve = r; });
let authInitialized = false;
const authListeners = new Set();

onAuthStateChanged(auth, user => {
  if (!authInitialized) {
    authInitialized = true;
    authReadyResolve(user);
  }
  for (const fn of authListeners) {
    try { fn(user); } catch {}
  }
});

window.ClubCloud = {
  slugify,
  isValidSlug,
  authEmail,
  encodeSessionForCloud,
  decodeSessionFromCloud,

  waitForAuth: () => authReady,
  currentUid: () => auth.currentUser?.uid || null,
  onAuthChange(cb) {
    authListeners.add(cb);
    return () => authListeners.delete(cb);
  },

  subscribeClubs(onData, onError) {
    const q = query(collection(db, 'clubs'), where('active', '==', true));
    return onSnapshot(
      q,
      snap => {
        const clubs = snap.docs
          .map(d => ({ ...d.data(), slug: d.data().slug || d.id }))
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        onData(clubs);
      },
      err => onError?.(err)
    );
  },

  async getClub(slug) {
    const clean = slugify(slug);
    if (!isValidSlug(clean)) return null;
    const snap = await getDoc(doc(db, 'clubs', clean));
    return snap.exists() ? { ...snap.data(), slug: snap.data().slug || snap.id } : null;
  },

  async createClub({ name, slug: rawSlug, password }) {
    const trimmed = String(name || '').trim();
    const slug = slugify(rawSlug || trimmed);
    if (!trimmed || trimmed.length > 80) throw new Error('Enter a club name (up to 80 characters).');
    if (!isValidSlug(slug)) throw new Error('Club URL name must be 3–40 lowercase letters, numbers, or hyphens.');
    if (String(password || '').length < 6) throw new Error('Admin password must be at least 6 characters.');

    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, authEmail(slug), password);
    } catch (e) {
      throw new Error(friendlyAuthError(e, true));
    }
    const nowMs = Date.now();
    const clubDoc = {
      name: trimmed,
      slug,
      active: true,
      adminUid: cred.user.uid,
      createdAt: nowMs,
      updatedAt: nowMs,
      activeSessionCount: 0,
      liveSessionTitle: null,
    };
    await setDoc(doc(db, 'clubs', slug), clubDoc);
    return clubDoc;
  },

  async signInAdmin(slug, password) {
    const clean = slugify(slug);
    if (!isValidSlug(clean)) throw new Error('Invalid club name.');
    if (!password) throw new Error('Enter the admin password.');
    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, authEmail(clean), password);
    } catch (e) {
      throw new Error(friendlyAuthError(e, false));
    }
    const club = await this.getClub(clean);
    if (!club) throw new Error('Club not found.');
    if (club.adminUid !== cred.user.uid) {
      await signOut(auth).catch(() => {});
      throw new Error('This password does not match the club admin.');
    }
    return club;
  },

  async changeAdminPassword(slug, currentPassword, newPassword) {
    const clean = slugify(slug);
    const user = auth.currentUser;
    if (!isValidSlug(clean) || !user || user.email !== authEmail(clean)) {
      throw new Error('Sign in as this club’s admin to change its password.');
    }
    if (!currentPassword) throw new Error('Enter the current admin password.');
    if (newPassword.length < 6) throw new Error('Use at least 6 characters for the new password.');
    if (currentPassword === newPassword) throw new Error('Choose a password different from the current one.');

    const club = await this.getClub(clean);
    if (club?.adminUid !== user.uid || auth.currentUser !== user) {
      throw new Error('Sign in as this club’s admin to change its password.');
    }

    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
      if (auth.currentUser !== user) throw new Error('Your sign-in changed. Reopen Session Settings and try again.');
      await updatePassword(user, newPassword);
    } catch (err) {
      throw new Error(friendlyAuthError(err, false));
    }
  },

  async signOutAdmin() {
    await signOut(auth);
  },

  subscribeSessions(clubId, onData, onError) {
    return onSnapshot(
      collection(db, 'clubs', clubId, 'sessions'),
      snap => {
        // Deduplicate by uppercase ID (newest updatedAt wins) so mixed-case UUIDs can never create duplicate cards.
        const byId = new Map();
        for (const d of snap.docs) {
          const raw = d.data();
          const key = String(raw.id || d.id).toUpperCase();
          const prev = byId.get(key);
          if (!prev || (raw.updatedAt || 0) >= (prev.updatedAt || 0)) {
            byId.set(key, { ...raw, id: key });
          }
        }
        const list = [...byId.values()].map(raw => decodeSessionFromCloud(raw));
        onData(list);
      },
      err => onError?.(err)
    );
  },

  /** Saves only if the cloud copy is still the version `baseUpdatedAt` was read from (undefined = never seen it).
   *  Throws { code: 'conflict' } when another device wrote first, so edits are never silently overwritten.
   *  Returns the saved updatedAt, the next save's base. */
  async saveSession(clubId, sessionObj, baseUpdatedAt) {
    const payload = encodeSessionForCloud(sessionObj);
    const ref = doc(db, 'clubs', clubId, 'sessions', payload.id);
    await runTransaction(db, async tx => {
      const cur = await tx.get(ref);
      if (cur.exists() && (cur.data().updatedAt ?? null) !== (baseUpdatedAt ?? null)) {
        throw Object.assign(new Error('Session changed on another device'), { code: 'conflict' });
      }
      tx.set(ref, payload);
    });
    return payload.updatedAt;
  },

  async deleteSession(clubId, sessionId) {
    await deleteDoc(doc(db, 'clubs', clubId, 'sessions', String(sessionId).toUpperCase()));
  },

  async updateClubSummary(club, sessionList) {
    if (!club || !auth.currentUser || auth.currentUser.uid !== club.adminUid) return;
    const live = (sessionList || []).filter(x => x.ended == null).sort((a, b) => b.date - a.date);
    const liveTitle = live[0]
      ? (live[0].name || new Date(live[0].date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })).slice(0, 100)
      : null;
    const payload = {
      name: club.name,
      slug: club.slug,
      active: true,
      adminUid: club.adminUid,
      createdAt: Math.trunc(club.createdAt || Date.now()),
      updatedAt: Date.now(),
      activeSessionCount: Math.min(live.length, 50),
      liveSessionTitle: liveTitle,
    };
    if (Number.isInteger(club.defaultMaxLevelGap) && club.defaultMaxLevelGap >= 1 && club.defaultMaxLevelGap <= 6 && club.defaultMaxLevelGap !== 2) {
      payload.defaultMaxLevelGap = club.defaultMaxLevelGap;
    }
    await setDoc(doc(db, 'clubs', club.slug), payload);
  },
};

window.dispatchEvent(new CustomEvent('clubcloud:ready'));
