// Session checks shared by `npm run check` (scripts/check-sessions.mjs) and the builder.
// Plain JS so Node can run it without a build step. Rules mirror SESSION_FORMAT.md.

export const TYPES = ['cover', 'join', 'content', 'phone', 'flip', 'timer', 'scoreboard', 'checklist',
  'word-cloud', 'poll', 'find-it', 'swipe-sort', 'submit', 'chat-reaction', 'quiz',
  'order', 'scale', 'pin', 'type-answer', 'guess', 'qa', 'grid'];
export const APPS = ['sms', 'whatsapp', 'snapchat', 'instagram', 'tiktok', 'discord', 'roblox', 'fortnite', 'email', 'teamapp'];
const emoji = /\p{Extended_Pictographic}/u;

/** Returns a list of problems. Empty means the session is good. */
export function validateSession(s, fileName) {
  const out = [];
  const err = (m) => out.push(m);
  if (!s || typeof s !== 'object') return ['not a session'];
  if (s.format !== 'muster-session/1') err('format must be muster-session/1');
  if (!s.id || !/^[a-z0-9-]+$/.test(s.id)) err('session id must be kebab-case');
  if (fileName && `${s.id}.json` !== fileName) err('id must match the file name');
  if (!s.title) err('session title missing');
  const text = JSON.stringify(s);
  if (text.includes('—')) err('contains an em dash');
  if (emoji.test(text)) err('contains emoji');
  const msg = (where, m) => {
    if (!m || !APPS.includes(m.app)) err(`${where}: message app must be one of ${APPS.join(', ')}`);
    if (!m?.sender) err(`${where}: message sender missing`);
    if (!Array.isArray(m?.segments) || !m.segments.some((x) => x.text?.trim())) err(`${where}: message text missing`);
  };
  const ids = new Set();
  if (!Array.isArray(s.steps) || !s.steps.length) err('no steps');
  (s.steps ?? []).forEach((st, i) => {
    const w = `step ${i + 1} (${st.id || 'no id'})`;
    if (!st.id || !/^[a-z0-9-]+$/.test(st.id)) err(`${w}: id must be kebab-case`);
    if (ids.has(st.id)) err(`${w}: duplicate id`);
    ids.add(st.id);
    if (!TYPES.includes(st.type)) err(`${w}: unknown type ${st.type}`);
    if (!st.title) err(`${w}: title missing`);
    if (st.title?.endsWith('.')) err(`${w}: title ends with a full stop`);
    if (!st.notes) err(`${w}: notes missing`);
    if (st.type === 'phone') msg(w, st.message);
    if (st.type === 'find-it') {
      msg(w, st.message);
      if (!st.tags?.length) err(`${w}: no tags to find`);
      const tags = new Set([st.message?.senderTag, ...(st.message?.segments ?? []).map((x) => x.tag)].filter(Boolean));
      for (const t of st.tags ?? []) {
        if (!tags.has(t)) err(`${w}: tag ${t} not used in the message`);
        if (!st.explanations?.[t]) err(`${w}: no explanation for tag ${t}`);
      }
      const decoys = (st.message?.segments ?? []).filter((x) => !x.tag && x.text?.trim()).length;
      if (decoys < 2) err(`${w}: needs at least 2 untagged parts, so tapping everything doesn't work`);
    }
    if (st.type === 'swipe-sort') {
      if (!st.items?.length) err(`${w}: no messages`);
      st.items?.forEach((it, j) => {
        msg(`${w} item ${j + 1}`, it.message);
        if (!['left', 'right'].includes(it.answer)) err(`${w} item ${j + 1}: answer must be left or right`);
      });
    }
    if (st.type === 'quiz') {
      if (!st.questions?.length) err(`${w}: no questions`);
      st.questions?.forEach((q, j) => {
        if (![2, 4].includes(q.options?.length)) err(`${w} q${j + 1}: needs 2 or 4 options (keep it even)`);
        if (!(q.correct >= 0 && q.correct < (q.options?.length ?? 0))) err(`${w} q${j + 1}: correct out of range`);
        if (!q.question) err(`${w} q${j + 1}: question missing`);
      });
    }
    if (st.type === 'chat-reaction') st.script?.forEach((l, j) => {
      if (l.vote && !(l.vote.best >= 0 && l.vote.best < l.vote.options.length)) err(`${w} line ${j + 1}: vote best out of range`);
    });
    if (st.type === 'poll' && !(st.options?.length >= 2)) err(`${w}: poll needs options`);
    if ('image' in st && st.image !== undefined && !st.image?.src) err(`${w}: picture has no file`);
    if (st.image?.src && !st.image.alt) err(`${w}: picture needs a description`);
    st.questions?.forEach((q, j) => { if (q.image && !q.image.src) err(`${w} q${j + 1}: picture has no file`); });
    if (st.type === 'order') {
      if (!st.prompt) err(`${w}: prompt missing`);
      if (!(st.items?.length >= 3 && st.items.length <= 8)) err(`${w}: needs 3 to 8 items`);
    }
    if (st.type === 'scale') {
      if (!st.question) err(`${w}: question missing`);
      const lo = st.min ?? 1, hi = st.max ?? 10;
      if (!(Number.isInteger(lo) && Number.isInteger(hi) && hi > lo && hi - lo <= 10)) err(`${w}: min and max must be whole numbers, max above min, at most 11 choices`);
    }
    if (st.type === 'pin') {
      if (!st.prompt) err(`${w}: prompt missing`);
      if (!st.image?.src) err(`${w}: needs a picture`);
      const t = st.target;
      if (t && !(t.x >= 0 && t.x <= 100 && t.y >= 0 && t.y <= 100 && t.r > 0)) err(`${w}: target x and y must be 0 to 100, r above 0`);
      if (st.scored && !t) err(`${w}: scored needs a target`);
    }
    if (st.type === 'type-answer') {
      if (!st.question) err(`${w}: question missing`);
      if (!st.answers?.some((a) => a?.trim())) err(`${w}: needs at least one accepted answer`);
    }
    if (st.type === 'guess') {
      if (!st.question) err(`${w}: question missing`);
      if (typeof st.answer !== 'number' || !Number.isFinite(st.answer)) err(`${w}: answer must be a number`);
    }
    if (st.type === 'qa' && !st.prompt) err(`${w}: prompt missing`);
    if (st.type === 'grid') {
      if (!st.prompt) err(`${w}: prompt missing`);
      if (!(st.items?.length >= 1 && st.items.length <= 8)) err(`${w}: needs 1 to 8 items`);
      if (!st.x?.low || !st.x?.high || !st.y?.low || !st.y?.high) err(`${w}: all four axis labels needed`);
    }
    const secs = [st.seconds, ...(st.questions ?? []).map((q) => q.seconds), ...(st.script ?? []).map((l) => l.vote?.seconds)];
    if (secs.some((x) => x !== undefined && !(typeof x === 'number' && x >= 0))) err(`${w}: seconds must be a number, 0 or more`);
    if (st.type === 'scoreboard' && !['live', 'final'].includes(st.mode)) err(`${w}: mode must be live or final`);
  });
  return out;
}

/** Rough minutes per step, for planning. Same numbers as the muster-session skill. */
export function estimateMinutes(st) {
  switch (st.type) {
    case 'cover': return 1;
    case 'join': return 2;
    case 'content': return 1.5 + 0.3 * (st.items?.length ?? 0);
    case 'phone': case 'flip': return 2;
    case 'timer': return (st.seconds ?? 60) / 60 + 1;
    case 'scoreboard': return 1;
    case 'checklist': return 1 + (st.items?.length ?? 0) * 0.6;
    case 'word-cloud': case 'poll': return 2;
    case 'find-it': return 2.5;
    case 'swipe-sort': return 0.5 * (st.items?.length ?? 0);
    case 'submit': return (st.seconds ?? 300) / 60 + 2;
    case 'chat-reaction': return 0.3 * (st.script?.length ?? 0);
    case 'quiz': return 0.6 * (st.questions?.length ?? 0) + 1;
    case 'order': return 2;
    case 'scale': return 1.5;
    case 'pin': return 2;
    case 'type-answer': case 'guess': return 1.5;
    case 'qa': return 6;
    case 'grid': return 2 + 0.3 * (st.items?.length ?? 0);
    default: return 1;
  }
}
