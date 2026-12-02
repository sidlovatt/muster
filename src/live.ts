// Firebase Realtime Database layer. Everything here is optional:
// if Firebase is not configured or can't be reached, the host runs offline.
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  getDatabase, connectDatabaseEmulator, ref, onValue, set, update, remove, get, serverTimestamp, query, orderByChild, endAt,
  type Database,
} from 'firebase/database';
import { firebaseConfig } from './firebase-config';
import type { GameState, Team, Player, Responses, Submissions } from './types';
import type { Opened } from './session';

// Local testing: VITE_EMULATOR=1 npm run dev, with `firebase emulators:start` running.
const EMULATOR = !!import.meta.env.VITE_EMULATOR;
const config = EMULATOR
  ? { apiKey: 'demo-key', projectId: 'demo-muster', databaseURL: 'http://127.0.0.1:9000?ns=demo-muster' }
  : firebaseConfig;

/** Volunteer votes for one Scam Factory style entry. */
export interface Vote { n: number; teamId: string }

export const hasFirebase = !!config;

let app: FirebaseApp | undefined;
let db: Database | undefined;
let auth: Auth | undefined;
let offset = 0;

export const serverNow = () => Date.now() + offset;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout')), ms);
    p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
  });
}

/** Sign in anonymously. Rejects if Firebase is missing or unreachable. */
export async function connect(timeoutMs = 8000): Promise<string> {
  if (!config) throw new Error('not-configured');
  if (!app) {
    app = initializeApp(config);
    db = getDatabase(app);
    auth = getAuth(app);
    if (EMULATOR) {
      const host = location.hostname;
      connectDatabaseEmulator(db, host, 9000);
      connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    }
    onValue(ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() ?? 0; });
  }
  const cred = auth!.currentUser ?? (await withTimeout(signInAnonymously(auth!), timeoutMs)).user;
  // Prove the database answers too, not just auth.
  await withTimeout(get(ref(db!, 'games/0000/sessionId')), timeoutMs);
  return cred.uid;
}

export const uid = () => auth?.currentUser?.uid ?? '';

export function onConnected(cb: (ok: boolean) => void) {
  if (!db) return () => {};
  return onValue(ref(db, '.info/connected'), (s) => cb(!!s.val()));
}

export interface GameData {
  hostUid?: string;
  sessionId?: string;
  sessionJson?: string; // the whole session, for drafts phones don't have built in
  createdAt?: number;
  expiresAt?: number;
  state?: GameState;
  teams?: Record<string, Team>;
  players?: Record<string, Player>;
  responses?: Responses;
  submissions?: Submissions;
  votes?: Record<string, Record<string, Vote>>; // stepId -> submission id -> volunteer votes
  opened?: Opened;
}

const g = (code: string, path = '') => ref(db!, `games/${code}${path ? '/' + path : ''}`);

export function watchGame(code: string, cb: (d: GameData | null) => void) {
  return onValue(g(code), (s) => cb(s.val()));
}

// ---------- host ----------

const SIX_HOURS = 6 * 60 * 60 * 1000;

export async function cleanupExpired() {
  try {
    const q = query(ref(db!, 'games'), orderByChild('expiresAt'), endAt(serverNow()));
    const snap = await get(q);
    const jobs: Promise<void>[] = [];
    snap.forEach((c) => { jobs.push(remove(c.ref)); });
    await Promise.all(jobs);
  } catch { /* best effort */ }
}

export async function createGame(sessionId: string, teams: Team[], sessionJson?: string): Promise<string> {
  const me = uid();
  for (let tries = 0; tries < 20; tries++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const existing = await get(g(code, 'hostUid')).catch(() => null);
    if (existing?.exists()) continue;
    const now = serverNow();
    await set(g(code), {
      hostUid: me,
      sessionId,
      ...(sessionJson ? { sessionJson } : {}),
      createdAt: now,
      expiresAt: now + SIX_HOURS,
      teams: Object.fromEntries(teams.map((t) => [t.id, { name: t.name, adjust: t.adjust ?? 0 }])),
    });
    return code;
  }
  throw new Error('no-code');
}

export const hostWrite = {
  state(code: string, s: Omit<GameState, 'openedAt'>) {
    return set(g(code, 'state'), { ...s, openedAt: serverTimestamp() }).catch(() => {});
  },
  opened(code: string, stepId: string, item: number) {
    return set(g(code, `opened/${stepId}/${item}`), serverTimestamp()).catch(() => {});
  },
  adjust(code: string, teamId: string, adjust: number) {
    return set(g(code, `teams/${teamId}/adjust`), adjust).catch(() => {});
  },
  hide(code: string, stepId: string, id: string, hidden: boolean) {
    return set(g(code, `submissions/${stepId}/${id}/hidden`), hidden ? true : null).catch(() => {});
  },
  vote(code: string, stepId: string, id: string, v: Vote | null) {
    return set(g(code, `votes/${stepId}/${id}`), v).catch(() => {});
  },
  removePlayer(code: string, playerUid: string) {
    return set(g(code, `players/${playerUid}/removed`), true).catch(() => {});
  },
  scores(code: string, scores: Record<string, number>) {
    const u: Record<string, number> = {};
    for (const [k, v] of Object.entries(scores)) u[`players/${k}/score`] = v;
    if (!Object.keys(u).length) return Promise.resolve();
    return update(g(code), u).catch(() => {});
  },
  end(code: string) {
    return remove(g(code)).catch(() => {});
  },
};

// ---------- player ----------

export async function gameExists(code: string) {
  const s = await get(g(code, 'sessionId'));
  return s.exists() ? (s.val() as string) : null;
}

export function join(code: string, nick: string, teamId: string | null) {
  const me = uid();
  return update(g(code), {
    [`players/${me}/nick`]: nick,
    [`players/${me}/teamId`]: teamId,
    [`players/${me}/joinedAt`]: serverTimestamp(),
  });
}

export function respond(code: string, stepId: string, item: number, answer: Record<string, unknown>) {
  return set(g(code, `responses/${stepId}/${item}/${uid()}`), { ...answer, at: serverTimestamp() });
}

export function submit(code: string, stepId: string, id: string, text: string, teamId?: string) {
  return set(g(code, `submissions/${stepId}/${id}`), {
    uid: uid(), teamId: teamId ?? null, text, at: serverTimestamp(),
  });
}
