import type {
  Session, Step, Phase, Responses, Player, Team, Message, QuizStep, FindItStep, OrderStep, PinStep, TypeAnswerStep, GuessStep,
} from './types';

// All sessions in /sessions are bundled at build time.
const files = import.meta.glob('/sessions/*.json', { eager: true, import: 'default' }) as Record<string, Session>;
export const sessions: Session[] = Object.values(files).sort((a, b) => a.title.localeCompare(b.title));
export const getSession = (id: string) => sessions.find((s) => s.id === id);

// ---------- positions: every click within a step ----------

export interface Pos { item: number; phase: Phase; sub: number }

export function positions(step: Step, teamCount: number): Pos[] {
  const one: Pos[] = [{ item: 0, phase: 'open', sub: 0 }];
  switch (step.type) {
    case 'phone':
      return step.reveal ? [...one, { item: 0, phase: 'reveal', sub: 1 }] : one;
    case 'flip':
      return [...one, { item: 0, phase: 'reveal', sub: 1 }];
    case 'poll':
    case 'order':
    case 'scale':
    case 'pin':
    case 'type-answer':
    case 'guess':
    case 'grid':
      return [...one, { item: 0, phase: 'reveal', sub: 1 }];
    case 'find-it':
      return [...one, ...step.tags.map((_, i) => ({ item: 0, phase: 'reveal' as Phase, sub: i + 1 }))];
    case 'swipe-sort':
      return step.items.flatMap((_, i) => [
        { item: i, phase: 'open' as Phase, sub: 0 },
        { item: i, phase: 'reveal' as Phase, sub: 1 },
      ]);
    case 'quiz':
      return step.questions.flatMap((_, i) => [
        { item: i, phase: 'open' as Phase, sub: 0 },
        { item: i, phase: 'reveal' as Phase, sub: 1 },
        { item: i, phase: 'reveal' as Phase, sub: 2 },
      ]);
    case 'chat-reaction':
      return step.script.flatMap((line, i) => {
        const open = { item: i, phase: 'open' as Phase, sub: 0 };
        const rev = { item: i, phase: 'reveal' as Phase, sub: 1 };
        if ('vote' in line) return [open, rev];
        return line.flag ? [open, rev] : [open];
      });
    case 'scoreboard':
      if (step.mode === 'final') {
        return Array.from({ length: Math.max(1, teamCount) + 1 }, (_, i) => ({ item: 0, phase: 'reveal' as Phase, sub: i }));
      }
      return one;
    default:
      return one;
  }
}

// ---------- scoring ----------

/** Seconds phones get to answer this item, or 0 for no limit. Only applies with phones. */
export function answerSeconds(step: Step, item: number): number {
  switch (step.type) {
    case 'quiz': return step.questions[item]?.seconds ?? 20;
    case 'find-it': return step.seconds ?? 30;
    case 'swipe-sort': return step.seconds ?? 10;
    case 'poll': return step.seconds ?? 0;
    case 'order': return step.seconds ?? 45;
    case 'scale': return step.seconds ?? 20;
    case 'pin': return step.seconds ?? 20;
    case 'type-answer': return step.seconds ?? 30;
    case 'guess': return step.seconds ?? 30;
    case 'grid': return step.seconds ?? 60;
    case 'chat-reaction': { const l = step.script[item]; return l && 'vote' in l ? l.vote.seconds ?? 20 : 0; }
    default: return 0;
  }
}

export const MANUAL_POINT = 100; // one click on the manual scoreboard

export function quizPoints(elapsedMs: number, seconds: number) {
  const limit = seconds * 1000;
  if (elapsedMs > limit + 1500) return 0; // small grace for network delay
  const e = Math.max(0, Math.min(elapsedMs, limit));
  return Math.round(1000 * (1 - e / limit / 2));
}

export const segKey = (i: number | 's') => String(i);

export function findItTaggedKeys(msg: Message): Record<string, string> {
  const out: Record<string, string> = {};
  if (msg.senderTag) out['s'] = msg.senderTag;
  msg.segments.forEach((s, i) => { if (s.tag) out[String(i)] = s.tag; });
  return out;
}

/** How many parts a player may pick: one per warning sign, so tapping everything gains nothing. */
export const findItLimit = (step: FindItStep) => step.tags.length;

export function findItPoints(step: FindItStep, taps: Record<string, boolean> | undefined) {
  if (!taps) return 0;
  if (Object.values(taps).filter(Boolean).length > findItLimit(step)) return 0;
  const tagged = findItTaggedKeys(step.message);
  const found = new Set<string>();
  let wrong = 0;
  for (const [k, on] of Object.entries(taps)) {
    if (!on) continue;
    const t = tagged[k];
    if (t && step.tags.includes(t)) found.add(t);
    else if (!t) wrong++;
  }
  return Math.max(0, found.size * 100 - wrong * 50);
}

export type Opened = Record<string, Record<string, number>>; // stepId -> item -> openedAt

export function quizAnswerPoints(step: QuizStep, item: number, ans: any, opened: Opened | undefined) {
  const q = step.questions[item];
  if (!ans || ans.choice !== q.correct) return 0;
  const o = opened?.[step.id]?.[String(item)];
  if (!o || !ans.at) return 500;
  return quizPoints(ans.at - o, q.seconds ?? 20);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/** True if a typed answer matches one of the accepted answers. */
export const typedRight = (step: TypeAnswerStep, text: unknown) =>
  typeof text === 'string' && !!norm(text) && step.answers.some((a) => norm(a) === norm(text));

/** True if a pin lands inside the target circle (x, y and r in percent of the picture). */
export function pinHit(step: PinStep, ans: any) {
  const t = step.target;
  if (!t || typeof ans?.x !== 'number' || typeof ans?.y !== 'number') return false;
  return Math.hypot(ans.x - t.x, ans.y - t.y) <= t.r;
}

/** Closest guesses: 1st 500, 2nd 300, 3rd 200 (ties share the place). */
export function guessPoints(step: GuessStep, byUid: Record<string, any>) {
  const list = Object.entries(byUid).filter(([, a]) => typeof a?.n === 'number').map(([uid, a]) => ({ uid, d: Math.abs(a.n - step.answer) }));
  const ds = [...new Set(list.map((x) => x.d))].sort((a, b) => a - b);
  const prize = [500, 300, 200];
  const out: Record<string, number> = {};
  for (const x of list) { const place = ds.indexOf(x.d); if (place < 3) out[x.uid] = prize[place]; }
  return out;
}

/** The order a phone first shows the items in: a fixed shuffle, never already correct. */
export function orderShuffle(step: OrderStep): number[] {
  const n = step.items.length;
  let h = 0;
  for (const ch of step.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const idx = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  if (n > 1 && idx.every((v, i) => v === i)) idx.reverse();
  return idx;
}

/** 100 for each item in the right place. `order` lists item indexes, top first. */
export function orderPoints(step: OrderStep, order: number[] | undefined) {
  if (!Array.isArray(order)) return 0;
  return order.reduce((t, v, i) => t + (v === i ? 100 : 0), 0);
}

export interface QAItem { key: string; uid: string; text: string; votes: number }

/** Every question from the room, with its upvotes. Keys are `${uid}_${n}`. */
export function qaItems(byUid: Record<string, any>): QAItem[] {
  const out: QAItem[] = [];
  const votes: Record<string, number> = {};
  for (const a of Object.values(byUid)) for (const [k, on] of Object.entries(a?.up ?? {})) if (on) votes[k] = (votes[k] ?? 0) + 1;
  for (const [uid, a] of Object.entries(byUid)) {
    for (const [n, text] of Object.entries(a?.qs ?? {})) if (typeof text === 'string' && text.trim()) out.push({ key: `${uid}_${n}`, uid, text, votes: votes[`${uid}_${n}`] ?? 0 });
  }
  return out.sort((a, b) => b.votes - a.votes);
}

/** Total score per player from every scored step. */
export function computeScores(session: Session, responses: Responses | undefined, opened: Opened | undefined) {
  const scores: Record<string, number> = {};
  const add = (uid: string, n: number) => { scores[uid] = (scores[uid] ?? 0) + n; };
  if (!responses) return scores;
  for (const step of session.steps) {
    if (!step.scored) continue;
    const r = responses[step.id];
    if (!r) continue;
    if (step.type === 'quiz') {
      for (const [item, byUid] of Object.entries(r)) {
        for (const [uid, ans] of Object.entries(byUid ?? {})) add(uid, quizAnswerPoints(step, Number(item), ans, opened));
      }
    } else if (step.type === 'find-it') {
      for (const [uid, ans] of Object.entries(r['0'] ?? {})) add(uid, findItPoints(step, ans?.taps));
    } else if (step.type === 'pin') {
      for (const [uid, ans] of Object.entries(r['0'] ?? {})) add(uid, pinHit(step, ans) ? 300 : 0);
    } else if (step.type === 'type-answer') {
      for (const [uid, ans] of Object.entries(r['0'] ?? {})) add(uid, typedRight(step, ans?.text) ? 500 : 0);
    } else if (step.type === 'guess') {
      for (const [uid, n] of Object.entries(guessPoints(step, r['0'] ?? {}))) add(uid, n);
    } else if (step.type === 'order') {
      for (const [uid, ans] of Object.entries(r['0'] ?? {})) add(uid, orderPoints(step, ans?.order));
    } else if (step.type === 'swipe-sort') {
      for (const [item, byUid] of Object.entries(r)) {
        const it = step.items[Number(item)];
        for (const [uid, ans] of Object.entries(byUid ?? {})) if (it && ans?.choice === it.answer) add(uid, 100);
      }
    }
  }
  return scores;
}

export interface TeamScore { team: Team; score: number; players: number }

export function teamScores(teams: Team[], players: Record<string, Player>, scores: Record<string, number>): TeamScore[] {
  return teams.map((team) => {
    const members = Object.entries(players).filter(([, p]) => !p.removed && p.teamId === team.id);
    const avg = members.length ? members.reduce((s, [uid]) => s + (scores[uid] ?? 0), 0) / members.length : 0;
    return { team, score: Math.round(avg) + (team.adjust ?? 0), players: members.length };
  });
}

export const DEFAULT_TEAM_NAMES = ['Nelson', 'Drake', 'Anson', 'Hawke', 'Rodney', 'Jervis'];

// ---------- safeguarding ----------

// Matched anywhere (no common innocent words contain these).
const BAD_ANY = [
  'fuck', 'shit', 'cunt', 'bitch', 'bastard', 'pussy', 'wank', 'twat', 'slut', 'whore', 'nigg',
  'faggot', 'retard', 'asshole', 'bollock', 'bellend', 'killyourself', 'porn',
];
// Matched as whole words only (to avoid Arsenal, Dickens, grapes, Essex).
const BAD_WORD = [
  'arse', 'dick', 'cock', 'sex', 'sexy', 'tits', 'boobs', 'nude', 'nudes', 'rape', 'slag', 'fag', 'spaz',
  'paki', 'prick', 'knob', 'nonce', 'kys', 'wtf', 'stfu',
];
const squash = (s: string) =>
  s.toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o')
    .replace(/[5$]/g, 's').replace(/7/g, 't').replace(/[^a-z ]/g, ' ');

export function isRude(text: string) {
  const t = squash(text);
  const joined = t.replace(/ /g, '');
  if (BAD_ANY.some((w) => joined.includes(w))) return true;
  const words = t.split(/ +/);
  return words.some((w) => BAD_WORD.includes(w));
}

export function cleanNick(s: string) {
  return s.replace(/\s+/g, ' ').trim().slice(0, 16);
}

/** A session picture path works from the phone page, /host/ and /builder/. */
export function assetUrl(src: string) {
  if (/^(data:|blob:|https?:|\/)/.test(src)) return src;
  return (/\/(host|builder)\/[^/]*$/.test(location.pathname) ? '../' : '') + src;
}
