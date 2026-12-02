import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Presentation, Flag, Check, X, Send, Plus, ChevronLeft, ChevronRight, Trophy, Hourglass } from 'lucide-preact';
import type {
  Session, Step, FindItStep, SwipeSortStep, SubmitStep, ChatReactionStep, QuizStep, WordCloudStep, PollStep,
} from '../types';
import {
  getSession, answerSeconds, cleanNick, isRude, findItPoints, findItLimit, quizAnswerPoints, teamScores,
} from '../session';
import * as live from '../live';
import { MockPhone } from '../ui/MockPhone';
import { Shape, SHAPE_NAMES } from '../ui/Shapes';
import { fmtClock, useNow } from '../ui/useNow';
import LOGO from '../assets/logo-white.png';
import { OrderP, ScaleP, PinP, TypeAnswerP, GuessP, QAP, GridP } from './MorePlay';

const KEY = 'muster-player-v1';
const remember = (code: string) => { try { localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() })); } catch { /* ignore */ } };
const recall = (): string | null => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return v && Date.now() - v.at < 6 * 3600 * 1000 ? v.code : null;
  } catch { return null; }
};
const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export function PlayApp() {
  const urlCode = new URLSearchParams(location.search).get('code')?.replace(/\D/g, '').slice(0, 4) ?? '';
  const [uid, setUid] = useState('');
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [game, setGame] = useState<live.GameData | null | undefined>(undefined);

  useEffect(() => {
    if (!live.hasFirebase) { setErr('Phones are not switched on for this session. Eyes on the big screen.'); return; }
    live.connect(12000).then(setUid).catch(() => setErr("Can't connect. Check you have signal or Wi-Fi, then refresh."));
  }, []);

  useEffect(() => {
    if (!code) return;
    return live.watchGame(code, setGame);
  }, [code]);

  if (err) return <Shell><Centre icon={<Presentation />} big="Eyes on the big screen" sub={err} /></Shell>;
  if (!uid) return <Shell><Centre icon={<Hourglass />} big="Connecting" /></Shell>;

  if (!code) return <JoinFlow uid={uid} initialCode={urlCode || recall() || ''} onJoined={(c) => { remember(c); setCode(c); }} />;
  if (game === undefined) return <Shell><Centre icon={<Hourglass />} big="Connecting" /></Shell>;
  if (game === null) return <Shell><Centre icon={<Check />} big="Session over" sub="Thanks for taking part. BZ." /></Shell>;

  const me = game.players?.[uid];
  if (!me?.nick) return <JoinFlow uid={uid} initialCode={code} onJoined={(c) => { remember(c); setCode(c); }} />;
  if (me.removed) return <Shell><Centre icon={<X />} big="You've been removed" sub="Speak to a volunteer if you think this is a mistake." /></Shell>;

  const session = getSession(game.sessionId ?? '') ?? parseSession(game.sessionJson);
  if (!session) return <Shell><Centre icon={<Presentation />} big="Eyes on the big screen" sub="This phone has an older version. Refresh the page." /></Shell>;

  const team = me.teamId ? game.teams?.[me.teamId]?.name : undefined;
  return (
    <Shell chip={`${code} · ${me.nick}${team ? ` · ${team}` : ''}`}>
      <Live session={session} game={game} uid={uid} code={code} />
    </Shell>
  );
}

const parsed = new Map<string, Session>();
/** A draft session sent by the host (not built into this app). */
function parseSession(json?: string): Session | undefined {
  if (!json) return undefined;
  if (!parsed.has(json)) { try { parsed.set(json, JSON.parse(json)); } catch { return undefined; } }
  return parsed.get(json);
}

function Shell({ chip, children }: { chip?: string; children: any }) {
  return (
    <div class="p-app">
      <div class="p-head">
        <img src={LOGO} alt="Sea Cadets" />
        <span class="sp" />
        {chip && <span class="chip">{chip}</span>}
      </div>
      {children}
    </div>
  );
}

export function Centre({ icon, big, sub }: { icon: any; big: string; sub?: string }) {
  return (
    <main class="p-main center">
      <div class="p-icon">{icon}</div>
      <div class="p-big">{big}</div>
      {sub && <p class="p-sub" style={{ textAlign: 'center' }}>{sub}</p>}
    </main>
  );
}

// ---------------- join ----------------

function JoinFlow({ uid, initialCode, onJoined }: { uid: string; initialCode: string; onJoined: (code: string) => void }) {
  const [code, setCode] = useState(initialCode);
  const [game, setGame] = useState<{ teams: { id: string; name: string }[]; existingNick?: string } | null>(null);
  const [nick, setNick] = useState('');
  const [teamId, setTeamId] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const check = async (c: string) => {
    setErr('');
    if (!/^\d{4}$/.test(c)) { setErr('The game code is 4 numbers.'); return; }
    setBusy(true);
    try {
      const sid = await live.gameExists(c);
      if (!sid) { setErr("That game code isn't running. Check the big screen."); setBusy(false); return; }
      let teams: { id: string; name: string }[] = [];
      let existingNick: string | undefined;
      await new Promise<void>((res) => {
        const off = live.watchGame(c, (d) => {
          teams = Object.entries(d?.teams ?? {}).map(([id, t]) => ({ id, name: t.name }));
          const me = d?.players?.[uid];
          existingNick = me?.nick;
          if (me?.teamId) setTeamId(me.teamId);
          off(); res();
        });
      });
      if (existingNick) { onJoined(c); return; }
      setGame({ teams, existingNick });
    } catch {
      setErr("Can't connect. Check you have signal or Wi-Fi.");
    }
    setBusy(false);
  };

  useEffect(() => { if (/^\d{4}$/.test(initialCode)) check(initialCode); }, []);

  const join = async () => {
    const n = cleanNick(nick);
    setErr('');
    if (n.length < 2) { setErr('Your nickname needs at least 2 letters.'); return; }
    if (isRude(n)) { setErr('Pick a different nickname.'); return; }
    if (game!.teams.length && !teamId) { setErr('Pick your team.'); return; }
    setBusy(true);
    try {
      await live.join(code, n, game!.teams.length ? teamId : null);
      onJoined(code);
    } catch {
      setErr("Couldn't join. The host may have removed you, or the game has ended.");
      setBusy(false);
    }
  };

  if (!game) {
    return (
      <Shell>
        <main class="p-main center">
          <h1 class="p-title">Join a session</h1>
          <p class="p-sub">Type the game code on the big screen.</p>
          <input
            class="p-input p-code" inputMode="numeric" autoComplete="off" maxLength={4} value={code} placeholder="0000"
            aria-label="Game code"
            onInput={(e) => setCode((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => e.key === 'Enter' && check(code)}
          />
          <button class="p-btn" disabled={busy} onClick={() => check(code)}>Next</button>
          {err && <div class="p-err">{err}</div>}
        </main>
      </Shell>
    );
  }

  return (
    <Shell chip={code}>
      <main class="p-main">
        <h1 class="p-title">Who are you?</h1>
        <p class="p-sub">First name or a sensible nickname.</p>
        <input
          class="p-input" maxLength={16} value={nick} placeholder="Nickname" aria-label="Nickname" autoComplete="off"
          onInput={(e) => setNick((e.target as HTMLInputElement).value)}
        />
        {game.teams.length > 0 && (
          <>
            <p class="p-sub">Pick your team.</p>
            <div class="p-teams">
              {game.teams.map((t, i) => (
                <button key={t.id} class={`p-team ${teamId === t.id ? 'on' : ''}`} onClick={() => setTeamId(t.id)}>
                  <span class="badge">{i + 1}</span>{t.name}
                </button>
              ))}
            </div>
          </>
        )}
        <button class="p-btn" disabled={busy} onClick={join}>Join</button>
        {err && <div class="p-err">{err}</div>}
      </main>
    </Shell>
  );
}

// ---------------- live ----------------

export interface PCtx {
  session: Session;
  game: live.GameData;
  uid: string;
  code: string;
  step: Step;
  item: number;
  open: boolean;
  sub: number;
  mine: any; // my response for this step + item
  openedAt: number; // server ms
  send: (answer: Record<string, unknown>) => void;
}

function Live({ session, game, uid, code }: { session: Session; game: live.GameData; uid: string; code: string }) {
  const st = game.state;
  if (!st) return <Centre icon={<Presentation />} big="You're in" sub="Eyes on the big screen. Your phone follows along." />;
  const step = session.steps.find((s) => s.id === st.stepId) ?? session.steps[st.step];
  if (!step) return <Eyes />;
  const ctx: PCtx = {
    session, game, uid, code, step, item: st.item, open: st.phase === 'open', sub: st.sub ?? 0,
    mine: game.responses?.[step.id]?.[String(st.item)]?.[uid],
    openedAt: typeof st.openedAt === 'number' ? st.openedAt : live.serverNow(),
    send: (a) => { live.respond(code, step.id, st.item, a).catch(() => {}); },
  };
  const k = `${step.id}-${st.item}`;
  const secs = step.type !== 'quiz' && ctx.open ? answerSeconds(step, st.item) : 0;
  if (secs > 0) return <Timed key={k} secs={secs} ctx={ctx}>{() => body(step, ctx, k)}</Timed>;
  return body(step, ctx, k);
}

/** Countdown above an answer screen; when time runs out, answers lock. */
function Timed({ secs, ctx, children }: { secs: number; ctx: PCtx; children: () => any }) {
  const now = useNow(true, 250);
  void now;
  const left = secs - (live.serverNow() - ctx.openedAt) / 1000;
  if (left <= 0) return <Centre icon={<Hourglass />} big="Time's up" sub="Eyes on the big screen." />;
  return (
    <>
      <div class={`p-timer ${left <= 5 ? 'low' : ''}`}><span style={{ width: `${Math.max(0, Math.min(100, (left / secs) * 100))}%` }} /><b>{Math.ceil(left)}</b></div>
      {children()}
    </>
  );
}

function body(step: Step, ctx: PCtx, k: string) {
  switch (step.type) {
    case 'join': return <Centre icon={<Check />} big="You're in" sub="Eyes on the big screen while everyone joins." />;
    case 'word-cloud': return <WordCloudP key={k} step={step} ctx={ctx} />;
    case 'poll': return <PollP key={k} step={step} ctx={ctx} />;
    case 'find-it': return <FindItP key={k} step={step} ctx={ctx} />;
    case 'swipe-sort': return <SwipeP key={k} step={step} ctx={ctx} />;
    case 'submit': return <SubmitP key={k} step={step} ctx={ctx} />;
    case 'chat-reaction': return <ChatP key={k} step={step} ctx={ctx} />;
    case 'quiz': return <QuizP key={k} step={step} ctx={ctx} />;
    case 'order': return <OrderP key={k} step={step} ctx={ctx} />;
    case 'scale': return <ScaleP key={k} step={step} ctx={ctx} />;
    case 'pin': return <PinP key={k} step={step} ctx={ctx} />;
    case 'type-answer': return <TypeAnswerP key={k} step={step} ctx={ctx} />;
    case 'guess': return <GuessP key={k} step={step} ctx={ctx} />;
    case 'qa': return <QAP key={k} step={step} ctx={ctx} />;
    case 'grid': return <GridP key={k} step={step} ctx={ctx} />;
    case 'scoreboard': return <RankP ctx={ctx} />;
    default: return <Eyes />;
  }
}

export const Eyes = () => <Centre icon={<Presentation />} big="Eyes on the big screen" />;

export function Locked({ text }: { text: string }) {
  return <Centre icon={<Check />} big={text} sub="Eyes on the big screen." />;
}

function WordCloudP({ step, ctx }: { step: WordCloudStep; ctx: PCtx }) {
  const max = step.maxWordsPerPlayer ?? 3;
  const maxLen = step.maxLength ?? 20;
  const sent: string[] = Array.isArray(ctx.mine?.words) ? ctx.mine.words : Object.values(ctx.mine?.words ?? {});
  const [words, setWords] = useState<string[]>(sent);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  if (!ctx.open) return <Eyes />;
  const add = () => {
    const w = text.trim().replace(/\s+/g, ' ').slice(0, maxLen);
    if (!w) return;
    if (isRude(w)) { setErr('Try a different word.'); return; }
    const next = [...words, w].slice(0, max);
    setWords(next); setText(''); setErr('');
    ctx.send({ words: next });
  };
  return (
    <main class="p-main">
      <h1 class="p-title">{step.prompt}</h1>
      <p class="p-sub">{words.length < max ? `Up to ${max}, one at a time.` : 'All sent. Watch the big screen.'}</p>
      {words.length < max && (
        <>
          <input class="p-input" maxLength={maxLen} value={text} aria-label="Your answer" autoComplete="off"
            onInput={(e) => setText((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button class="p-btn" onClick={add}><Plus />Send</button>
        </>
      )}
      {err && <div class="p-err">{err}</div>}
      <div class="p-words">{words.map((w, i) => <span key={i}>{w}</span>)}</div>
    </main>
  );
}

function PollP({ step, ctx }: { step: PollStep; ctx: PCtx }) {
  const choice = ctx.mine?.choice;
  if (!ctx.open) return <Eyes />;
  return (
    <main class="p-main">
      <h1 class="p-title">{step.question}</h1>
      <div class="p-opts">
        {step.options.map((o, i) => (
          <button key={o} class={`p-opt ${choice === i ? 'on' : ''}`} onClick={() => ctx.send({ choice: i })}>{o}</button>
        ))}
      </div>
    </main>
  );
}

function FindItP({ step, ctx }: { step: FindItStep; ctx: PCtx }) {
  const [taps, setTaps] = useState<Record<string, boolean>>(ctx.mine?.taps ?? {});
  const done = !!ctx.mine?.done;
  if (!ctx.open) {
    const pts = findItPoints(step, ctx.mine?.taps);
    return <Centre icon={<Flag />} big={step.scored ? `+${pts}` : 'Locked in'} sub="Watch the big screen to see what you found." />;
  }
  if (done) return <Locked text="Done" />;
  const limit = findItLimit(step);
  const left = limit - Object.values(taps).filter(Boolean).length;
  const toggle = (k: string) => {
    if (!taps[k] && left <= 0) return;
    const next = { ...taps, [k]: !taps[k] };
    setTaps(next);
    ctx.send({ taps: next });
  };
  return (
    <main class="p-main p-find">
      <p class="p-sub">Pick the {limit} parts that look most suspicious. The sender counts too. Wrong picks lose points. Tap again to undo.</p>
      <div class={`p-left ${left === 0 ? 'none' : ''}`}>{left === 0 ? 'No picks left' : `${left} ${left === 1 ? 'pick' : 'picks'} left`}</div>
      <MockPhone message={step.message} seg={{ taps, onTap: toggle }} />
      <button class="p-btn" onClick={() => ctx.send({ taps, done: true })}><Check />Done</button>
    </main>
  );
}

function SwipeP({ step, ctx }: { step: SwipeSortStep; ctx: PCtx }) {
  const it = step.items[ctx.item];
  const choice: 'left' | 'right' | undefined = ctx.mine?.choice;
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  if (!it) return <Eyes />;
  if (!ctx.open) {
    if (!choice) return <Eyes />;
    const right = choice === it.answer;
    return (
      <main class="p-main center">
        <div class={`p-result ${right ? 'good' : 'bad'}`}>
          <b>{right ? 'Spot on' : 'Not this time'}</b>
          <span>It was {(it.answer === 'left' ? step.left : step.right).label.toLowerCase()}.</span>
        </div>
      </main>
    );
  }
  if (choice) return <Locked text={`You said ${(choice === 'left' ? step.left : step.right).label.toLowerCase()}`} />;
  const pick = (c: 'left' | 'right') => ctx.send({ choice: c });
  return (
    <main class="p-main p-swipe">
      <p class="p-sub">Message {ctx.item + 1} of {step.items.length}. Swipe or tap a button.</p>
      <div
        class="card-wrap"
        onTouchStart={(e) => { start.current = e.touches[0].clientX; }}
        onTouchMove={(e) => { if (start.current !== null) setDx(e.touches[0].clientX - start.current); }}
        onTouchEnd={() => {
          if (dx < -80) pick('left'); else if (dx > 80) pick('right');
          start.current = null; setDx(0);
        }}
      >
        <div style={{ transform: `translateX(${dx}px) rotate(${dx / 30}deg)`, width: '100%' }}>
          <MockPhone message={it.message} extraClass={start.current !== null ? 'drag' : ''} />
        </div>
      </div>
      <div class="p-two">
        <button class="p-btn dark" onClick={() => pick('left')}><ChevronLeft />{step.left.label}</button>
        <button class="p-btn" onClick={() => pick('right')}>{step.right.label}<ChevronRight /></button>
      </div>
    </main>
  );
}

function SubmitP({ step, ctx }: { step: SubmitStep; ctx: PCtx }) {
  const me = ctx.game.players?.[ctx.uid];
  const id = step.perTeam && me?.teamId ? me.teamId : ctx.uid;
  const existing = ctx.game.submissions?.[step.id]?.[id];
  const [text, setText] = useState(existing?.text ?? '');
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  const now = useNow(!!step.seconds, 500);
  const left = step.seconds ? step.seconds - (live.serverNow() - ctx.openedAt) / 1000 : null;
  void now;
  const max = step.maxLength ?? 280;
  if (!ctx.open || (left !== null && left <= -2)) return <Locked text="Time's up" />;
  if (existing?.hidden) return <Centre icon={<X />} big="Hidden by the host" sub="Have a word with a volunteer." />;
  const send = () => {
    const t = text.trim().slice(0, max);
    if (!t) return;
    if (isRude(t)) { setErr('Keep it clean. Try again.'); return; }
    setErr('');
    live.submit(ctx.code, step.id, id, t, me?.teamId).then(() => setSaved(true)).catch(() => setErr("Couldn't send. Try again."));
  };
  return (
    <main class="p-main">
      {left !== null && <div class="p-countdown">{fmtClock(left)} left</div>}
      <h1 class="p-title">{step.prompt}</h1>
      {step.perTeam && <p class="p-sub">One entry per team. Sending again replaces your team's entry.</p>}
      {step.hint && <div class="p-hints">{step.hint.map((h) => <span key={h}>{h}</span>)}</div>}
      <textarea class="p-input" maxLength={max} value={text} aria-label="Your entry"
        onInput={(e) => { setText((e.target as HTMLTextAreaElement).value); setSaved(false); }} />
      <div class="p-foot">{text.length} of {max}</div>
      <button class="p-btn" onClick={send}><Send />{existing ? 'Send again' : 'Send'}</button>
      {saved && <div class="p-err">Sent. It's on the big screen.</div>}
      {err && <div class="p-err">{err}</div>}
    </main>
  );
}

function ChatP({ step, ctx }: { step: ChatReactionStep; ctx: PCtx }) {
  const line = step.script[ctx.item];
  if (!line || !ctx.open) return <Eyes />;
  if ('vote' in line) {
    const choice = ctx.mine?.choice;
    return (
      <main class="p-main">
        <h1 class="p-title">{line.vote.question}</h1>
        <div class="p-opts">
          {line.vote.options.map((o, i) => (
            <button key={o} class={`p-opt ${choice === i ? 'on' : ''}`} onClick={() => ctx.send({ choice: i })}>{o}</button>
          ))}
        </div>
      </main>
    );
  }
  const on = !!ctx.mine?.flag;
  return (
    <main class="p-main">
      <p class="p-sub" style={{ textAlign: 'center' }}>Watch the chat. Spot a warning sign? Hit the flag.</p>
      <button class={`p-flag ${on ? 'on' : ''}`} onClick={() => ctx.send({ flag: !on })} aria-pressed={on}>
        <Flag fill="currentColor" />
        {on ? 'Flagged' : 'Red flag'}
      </button>
    </main>
  );
}

function QuizP({ step, ctx }: { step: QuizStep; ctx: PCtx }) {
  const q = step.questions[ctx.item];
  const choice: number | undefined = ctx.mine?.choice;
  useNow(ctx.open && choice === undefined, 500);
  if (!q) return <Eyes />;
  const left = (q.seconds ?? 20) - (live.serverNow() - ctx.openedAt) / 1000;
  if (!ctx.open) {
    if (ctx.sub === 2) return <RankP ctx={ctx} />;
    if (choice === undefined) return <Centre icon={<Hourglass />} big="No answer" sub="Be quicker next time." />;
    const right = choice === q.correct;
    const pts = quizAnswerPoints(step, ctx.item, ctx.mine, ctx.game.opened);
    return (
      <main class="p-main center">
        <div class={`p-result ${right ? 'good' : 'bad'}`}>
          <b>{right ? `Correct +${pts}` : 'Not this time'}</b>
          <span>{right ? 'BZ.' : `It was ${SHAPE_NAMES[q.correct].toLowerCase()}.`}</span>
        </div>
      </main>
    );
  }
  if (choice !== undefined) return <Locked text="Locked in" />;
  if (left <= 0) return <Centre icon={<Hourglass />} big="Time's up" />;
  return (
    <main class="p-main">
      <div class="p-countdown">{Math.ceil(left)}</div>
      <div class={`p-shapes ${q.options.length === 2 ? 'n2' : ''}`}>
        {q.options.map((_, i) => (
          <button key={i} class={`p-shape c${i}`} aria-label={SHAPE_NAMES[i]} onClick={() => ctx.send({ choice: i })}
            style={{ color: i === 2 ? '#0A2C5A' : '#FFFFFF' }}>
            <Shape i={i} />
          </button>
        ))}
      </div>
    </main>
  );
}

function RankP({ ctx }: { ctx: PCtx }) {
  const g = ctx.game;
  const players = g.players ?? {};
  const active = Object.entries(players).filter(([, p]) => !p.removed && p.nick);
  const teams = Object.entries(g.teams ?? {}).map(([id, t]) => ({ id, name: t.name, adjust: t.adjust ?? 0 }));
  const scores = useMemo(() => {
    const s: Record<string, number> = {};
    for (const [uid, p] of active) s[uid] = p.score ?? 0;
    return s;
  }, [players]);
  const me = players[ctx.uid];
  const myScore = me?.score ?? 0;
  const myRank = active.filter(([, p]) => (p.score ?? 0) > myScore).length + 1;
  let teamLine = '';
  if (teams.length && me?.teamId) {
    const ts = teamScores(teams, players, scores).sort((a, b) => b.score - a.score);
    const idx = ts.findIndex((t) => t.team.id === me.teamId);
    if (idx >= 0) teamLine = `${ts[idx].team.name} are ${ordinal(ts.findIndex((t) => t.score === ts[idx].score) + 1)}`;
  }
  return (
    <main class="p-main center">
      <div class="p-icon"><Trophy /></div>
      {teamLine && <div class="p-big">{teamLine}</div>}
      <div class="p-rank">You're <b>{ordinal(myRank)}</b> of {active.length} with {myScore} points</div>
    </main>
  );
}

// ---------- builder preview ----------

interface PreviewMsg { type: 'muster-preview'; session: Session; step: number; item: number; phase: 'open' | 'reveal'; sub: number; rev: number }

/** The phone view of one step, driven by the builder through postMessage. Nothing is sent anywhere. */
export function PhonePreview() {
  const [m, setM] = useState<PreviewMsg | null>(null);
  const [mine, setMine] = useState<Record<string, any> | undefined>(undefined);
  const [openedAt, setOpenedAt] = useState(Date.now());
  const last = useRef('');
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== 'muster-preview') return;
      const d = e.data as PreviewMsg;
      const k = `${d.step}:${d.item}:${d.phase}:${d.rev}`;
      if (k !== last.current) { last.current = k; setOpenedAt(live.serverNow()); if (d.phase === 'open') setMine(undefined); }
      setM(d);
    };
    addEventListener('message', on);
    parent.postMessage({ type: 'muster-preview-ready' }, location.origin);
    return () => removeEventListener('message', on);
  }, []);
  if (!m) return <Shell><Centre icon={<Hourglass />} big="Preview" /></Shell>;
  const step = m.session.steps[m.step];
  if (!step) return <Shell><Eyes /></Shell>;
  const team = m.session.settings?.teams ? { t1: { name: 'Nelson', adjust: 0 } } : undefined;
  const game = {
    sessionId: m.session.id,
    players: { me: { nick: 'You', teamId: team ? 't1' : undefined, score: 0 } },
    teams: team,
  } as unknown as live.GameData;
  const ctx: PCtx = {
    session: m.session, game, uid: 'me', code: '0000', step, item: m.item, open: m.phase === 'open', sub: m.sub,
    mine, openedAt,
    send: (a) => setMine((x) => ({ ...(x ?? {}), ...a, at: live.serverNow() })),
  };
  const k = `${step.id}-${m.item}-${m.rev}`;
  const secs = step.type !== 'quiz' && ctx.open ? answerSeconds(step, m.item) : 0;
  return (
    <Shell chip={`0000 · You${team ? ' · Nelson' : ''}`}>
      {secs > 0 ? <Timed key={k} secs={secs} ctx={ctx}>{() => body(step, ctx, k)}</Timed> : body(step, ctx, k)}
    </Shell>
  );
}
