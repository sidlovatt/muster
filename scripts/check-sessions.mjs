// Checks every session in sessions/ against the rules in SESSION_FORMAT.md.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const TYPES = ['cover', 'join', 'content', 'phone', 'flip', 'timer', 'scoreboard', 'checklist',
  'word-cloud', 'poll', 'find-it', 'swipe-sort', 'submit', 'chat-reaction', 'quiz'];
const APPS = ['sms', 'whatsapp', 'snapchat', 'instagram', 'tiktok', 'discord', 'roblox', 'fortnite', 'email', 'teamapp'];
const dir = new URL('../sessions/', import.meta.url).pathname;
let errors = 0;
const err = (f, m) => { errors++; console.error(`${f}: ${m}`); };
const emoji = /\p{Extended_Pictographic}/u;

for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  let s;
  try { s = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { err(f, `bad JSON: ${e.message}`); continue; }
  if (s.format !== 'muster-session/1') err(f, 'format must be muster-session/1');
  if (`${s.id}.json` !== f) err(f, 'id must match the file name');
  const ids = new Set();
  const text = JSON.stringify(s);
  if (text.includes('—')) err(f, 'contains an em dash');
  if (emoji.test(text)) err(f, 'contains emoji');
  const msg = (where, m) => {
    if (!m || !APPS.includes(m.app)) err(f, `${where}: message.app must be one of ${APPS.join(', ')}`);
    if (!m?.sender) err(f, `${where}: message.sender missing`);
    if (!Array.isArray(m?.segments) || !m.segments.length) err(f, `${where}: message.segments missing`);
  };
  (s.steps ?? []).forEach((st, i) => {
    const w = `step ${i + 1} (${st.id})`;
    if (!st.id || !/^[a-z0-9-]+$/.test(st.id)) err(f, `${w}: id must be kebab-case`);
    if (ids.has(st.id)) err(f, `${w}: duplicate id`);
    ids.add(st.id);
    if (!TYPES.includes(st.type)) err(f, `${w}: unknown type ${st.type}`);
    if (!st.title) err(f, `${w}: title missing`);
    if (st.title?.endsWith('.')) err(f, `${w}: title ends with a full stop`);
    if (!st.notes) err(f, `${w}: notes missing`);
    if (st.type === 'phone') msg(w, st.message);
    if (st.type === 'find-it') {
      msg(w, st.message);
      const tags = new Set([st.message?.senderTag, ...(st.message?.segments ?? []).map((x) => x.tag)].filter(Boolean));
      for (const t of st.tags ?? []) {
        if (!tags.has(t)) err(f, `${w}: tag ${t} not used in the message`);
        if (!st.explanations?.[t]) err(f, `${w}: no explanation for tag ${t}`);
      }
      const decoys = (st.message?.segments ?? []).filter((x) => !x.tag && x.text.trim()).length;
      if (decoys < 2) err(f, `${w}: needs at least 2 untagged parts, so tapping everything doesn't work`);
    }
    if (st.type === 'swipe-sort') st.items?.forEach((it, j) => {
      msg(`${w} item ${j + 1}`, it.message);
      if (!['left', 'right'].includes(it.answer)) err(f, `${w} item ${j + 1}: answer must be left or right`);
    });
    if (st.type === 'quiz') st.questions?.forEach((q, j) => {
      if (![2, 4].includes(q.options?.length)) err(f, `${w} q${j + 1}: needs 2 or 4 options (keep it even)`);
      if (!(q.correct >= 0 && q.correct < q.options.length)) err(f, `${w} q${j + 1}: correct out of range`);
    });
    if (st.type === 'chat-reaction') st.script?.forEach((l, j) => {
      if (l.vote && !(l.vote.best >= 0 && l.vote.best < l.vote.options.length)) err(f, `${w} line ${j + 1}: vote.best out of range`);
    });
    if (st.type === 'poll' && !(st.options?.length >= 2)) err(f, `${w}: poll needs options`);
    if (st.type === 'scoreboard' && !['live', 'final'].includes(st.mode)) err(f, `${w}: mode must be live or final`);
  });
  if (!errors) console.log(`${f}: ok (${s.steps.length} steps)`);
}
process.exit(errors ? 1 : 0);
