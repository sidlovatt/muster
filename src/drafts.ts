// Sessions made in the builder, saved in this browser. The host can run them like built-in ones.
import type { Session } from './types';
import { getSession } from './session';

const KEY = 'muster-drafts-v1';
export const DRAFT = 'draft:'; // prefix on a host session id that points at a draft

export interface Draft { session: Session; savedAt: number }

export function listDrafts(): Record<string, Draft> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; }
}
const write = (d: Record<string, Draft>) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage blocked */ } };

/** Save a draft under its session id. Pass the previous id if it was renamed. */
export function putDraft(s: Session, oldId?: string) {
  const d = listDrafts();
  if (oldId && oldId !== s.id) delete d[oldId];
  d[s.id] = { session: s, savedAt: Date.now() };
  write(d);
}
export function removeDraft(id: string) {
  const d = listDrafts();
  delete d[id];
  write(d);
}

/** A built-in session by id, or a draft by `draft:<id>`. */
export function resolveSession(sid: string): Session | undefined {
  if (sid.startsWith(DRAFT)) return listDrafts()[sid.slice(DRAFT.length)]?.session;
  return getSession(sid);
}
