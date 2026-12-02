// Big-screen views, one per step type.
import { useEffect, useMemo, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import { Check, Minus, Plus, Flag } from 'lucide-preact';
import type {
  Step, Player, Team, Submission, ContentStep, PhoneStep, FlipStep, TimerStep, ScoreboardStep,
  ChecklistStep, WordCloudStep, PollStep, FindItStep, SwipeSortStep, SubmitStep, ChatReactionStep,
  QuizStep, CoverStep, IconItem,
} from '../types';
import { MANUAL_POINT, type Pos, type TeamScore, isRude } from '../session';
import { MockPhone, ChatPhone } from '../ui/MockPhone';
import { Shape } from '../ui/Shapes';
import { fmtClock } from '../ui/useNow';
import { useFit } from '../ui/useFit';
import { Icon, IconCircle } from './Icon';
import { OrderView, ScaleView, PinView, TypeAnswerView, GuessView, QAView, GridView, WithPic } from './MoreSteps';

export interface Ctx {
  step: Step;
  pos: Pos;
  online: boolean;
  code: string;
  joinUrl: string;
  players: Record<string, Player>;
  teams: Team[];
  teamScores: TeamScore[];
  scores: Record<string, number>;
  responses: Record<string, Record<string, any>>; // item -> uid -> answer, for this step
  submissions: Record<string, Submission>; // for this step
  openedAt: number; // local ms when this position opened
  now: number;
  adjust: (teamId: string, delta: number) => void;
  hide: (id: string, hidden: boolean) => void;
  votes?: Record<string, { n: number; teamId: string }>; // submission id -> votes
  vote: (id: string, delta: 1 | -1) => void;
  qaMod?: Record<string, { hidden?: boolean; answered?: boolean }>;
  qaSet: (key: string, patch: { hidden?: boolean; answered?: boolean }) => void;
  removePlayer: (uid: string) => void;
}

export const activePlayers = (ctx: Ctx) => Object.entries(ctx.players).filter(([, p]) => !p.removed && p.nick);
export const answersFor = (ctx: Ctx, item = ctx.pos.item) => {
  const r = ctx.responses[String(item)] ?? {};
  return Object.entries(r).filter(([uid]) => !ctx.players[uid]?.removed);
};
const tagName = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const mask = (s: string) => (isRude(s) ? 'Hidden by the word filter' : s);

export function Title({ step }: { step: Step }) {
  return (
    <div class="title-block">
      <h1 class="title">{step.title}</h1>
      {step.subtitle && <p class="subtitle">{step.subtitle}</p>}
    </div>
  );
}

export function StepView({ ctx }: { ctx: Ctx }) {
  const s = ctx.step;
  if (s.type === 'cover') return <Cover step={s} ctx={ctx} />;
  return (
    <>
      <Title step={s} />
      <FitContent ctx={ctx} />
    </>
  );
}

function FitContent({ ctx }: { ctx: Ctx }) {
  const ref = useFit<HTMLDivElement>(1, 0.55, [ctx.step.id, ctx.pos.item, ctx.pos.sub, ctx.pos.phase, ctx.teams.length, ctx.online]);
  return <div class="content" ref={ref}><Body ctx={ctx} /></div>;
}

function Body({ ctx }: { ctx: Ctx }) {
  const s = ctx.step;
  switch (s.type) {
    case 'join': return <Join ctx={ctx} />;
    case 'content': return <Content step={s} />;
    case 'checklist': return <Content step={{ ...s, type: 'content', layout: 'rows' } as ContentStep} />;
    case 'phone': return <PhoneView step={s} ctx={ctx} />;
    case 'flip': return <FlipView step={s} ctx={ctx} />;
    case 'timer': return <TimerView step={s} ctx={ctx} />;
    case 'scoreboard': return <Scoreboard step={s} ctx={ctx} />;
    case 'word-cloud': return <WordCloud step={s} ctx={ctx} />;
    case 'poll': return <Poll step={s} ctx={ctx} />;
    case 'find-it': return <FindIt step={s} ctx={ctx} />;
    case 'swipe-sort': return <SwipeSort step={s} ctx={ctx} />;
    case 'submit': return <SubmitView step={s} ctx={ctx} />;
    case 'chat-reaction': return <ChatReaction step={s} ctx={ctx} />;
    case 'quiz': return <Quiz step={s} ctx={ctx} />;
    case 'order': return <OrderView step={s} ctx={ctx} />;
    case 'scale': return <ScaleView step={s} ctx={ctx} />;
    case 'pin': return <PinView step={s} ctx={ctx} />;
    case 'type-answer': return <TypeAnswerView step={s} ctx={ctx} />;
    case 'guess': return <GuessView step={s} ctx={ctx} />;
    case 'qa': return <QAView step={s} ctx={ctx} />;
    case 'grid': return <GridView step={s} ctx={ctx} />;
    default: return null;
  }
}

// ---------------- display-only ----------------

function Cover({ step, ctx }: { step: CoverStep; ctx: Ctx }) {
  return (
    <div class="cover">
      <h1>{step.title}</h1>
      {step.subtitle && <p>{step.subtitle}</p>}
      {step.tagline && <div class="pill">{step.tagline}</div>}
      {ctx.online && <div class="code-chip">Game code <b>{ctx.code}</b></div>}
    </div>
  );
}

function ItemCards({ items, layout }: { items: IconItem[]; layout: 'cards' | 'rows' | 'grid' }) {
  if (layout === 'cards') {
    return (
      <div class="cards grow">
        {items.map((it) => (
          <div class="card" key={it.heading}>
            <IconCircle name={it.icon} />
            <div>
              <h3>{it.heading}</h3>
              {it.body && <p>{it.body}</p>}
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div class={`${layout} grow`}>
      {items.map((it) => (
        <div class="card" key={it.heading}>
          <IconCircle name={it.icon} small />
          <div>
            <h3>{it.heading}</h3>
            {it.body && <p>{it.body}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Content({ step }: { step: ContentStep }) {
  const items = step.items ?? [];
  return (
    <WithPic image={step.image}>
      {step.layout === 'statement' && step.statement && <div class="statement">{step.statement}</div>}
      {items.length > 0 && <ItemCards items={items} layout={step.layout === 'statement' ? 'rows' : step.layout} />}
      {step.banner && (
        <div class="banner"><b>{step.banner.lead}</b>{step.banner.text ? ` ${step.banner.text}` : ''}</div>
      )}
    </WithPic>
  );
}

function Join({ ctx }: { ctx: Ctx }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    if (!ctx.online) return;
    QRCode.toString(ctx.joinUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0A2C5A', light: '#FFFFFF' } })
      .then(setSvg).catch(() => setSvg(''));
  }, [ctx.joinUrl, ctx.online]);
  const [armed, setArmed] = useState('');
  const players = activePlayers(ctx);
  const addr = ctx.joinUrl.replace(/^https?:\/\//, '').replace(/\?.*$/, '').replace(/\/$/, '');

  const nickBtn = (uid: string, p: Player) => (
    <button
      key={uid}
      class={`nick ${armed === uid ? 'arm' : ''}`}
      title="Tap twice to remove"
      onClick={(e) => {
        e.stopPropagation();
        if (armed === uid) { ctx.removePlayer(uid); setArmed(''); } else setArmed(uid);
      }}
    >
      {armed === uid ? `Remove ${p.nick}?` : p.nick}
    </button>
  );

  if (!ctx.online) {
    return (
      <>
        <div class="offline-hint">Offline mode: no phones tonight. Hands up for quizzes and polls, and keep score on the scoreboard.</div>
        {ctx.teams.length > 0 && (
          <div class="teams" style={{ flex: 'none' }}>
            {ctx.teams.map((t, i) => (
              <div class="team-col" key={t.id}><h3><span class="badge">{i + 1}</span><span>{t.name}</span></h3></div>
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <div class="join">
      <div class="qr">
        <div dangerouslySetInnerHTML={{ __html: svg }} style={{ width: '100%' }} />
        <div class="addr">{addr}</div>
      </div>
      <div class="join-right">
        <div class="code-big"><span>GAME CODE</span><strong>{ctx.code}</strong><em>{players.length} on board</em></div>
        {ctx.teams.length > 0 ? (
          <div class="teams">
            {ctx.teams.map((t, i) => (
              <div class="team-col" key={t.id}>
                <h3><span class="badge">{i + 1}</span><span>{t.name}</span></h3>
                {players.filter(([, p]) => p.teamId === t.id).map(([uid, p]) => nickBtn(uid, p))}
              </div>
            ))}
          </div>
        ) : (
          <div class="team-col grow"><div class="nicks-flow">{players.map(([uid, p]) => nickBtn(uid, p))}</div></div>
        )}
      </div>
    </div>
  );
}

function PhoneView({ step, ctx }: { step: PhoneStep; ctx: Ctx }) {
  return (
    <div class="split">
      <MockPhone fit message={step.message} />
      <div class="side">{ctx.pos.sub >= 1 && step.reveal && <div class="reveal-line">{step.reveal}</div>}</div>
    </div>
  );
}

/** Blank profile picture: grey head and shoulders, like an account with no photo. */
const Silhouette = () => (
  <svg class="silhouette" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="50" fill="#D5DCE4" />
    <circle cx="50" cy="38" r="18" fill="#8E9BAD" />
    <path d="M14 88c4-18 19-28 36-28s32 10 36 28a50 50 0 0 1-72 0z" fill="#8E9BAD" />
  </svg>
);

function FlipView({ step, ctx }: { step: FlipStep; ctx: Ctx }) {
  return (
    <div class="flip-wrap">
      <div class={`flip ${ctx.pos.sub >= 1 ? 'over' : ''}`}>
        <div class="face">
          {step.front.avatar ? (
            <div class="prof"><Silhouette /><h3>{step.front.heading}</h3></div>
          ) : <h3>{step.front.heading}</h3>}
          {step.front.lines.map((l) => <p key={l}>{l}</p>)}
        </div>
        <div class="face back">
          <h3>{step.back.heading}</h3>
          {step.back.lines.map((l) => <p key={l}>{l}</p>)}
        </div>
      </div>
    </div>
  );
}

function TimerView({ step, ctx }: { step: TimerStep; ctx: Ctx }) {
  const left = step.seconds - (ctx.now - ctx.openedAt) / 1000;
  return (
    <div class="timer-row">
      <div class="timer-big">{left > 0 ? fmtClock(left) : 'Time'}</div>
      {step.instructions && (
        <div class="rows grow" style={{ justifyContent: 'center' }}>
          {step.instructions.map((t) => <div class="card" key={t}><h3>{t}</h3></div>)}
        </div>
      )}
    </div>
  );
}

// ---------------- scoreboards ----------------

export function LiveBoard({ ctx }: { ctx: Ctx }) {
  const n = ctx.teamScores.length;
  if (!n) return <PlayerBoard ctx={ctx} />;
  return (
    <div class="board" style={{ '--n': n } as any}>
      {ctx.teamScores.map(({ team, score }, i) => (
        <div class="team-score" key={team.id}>
          <h3><span class="badge">{i + 1}</span><span>{team.name}</span></h3>
          <div class="num">{score}</div>
          <div class="pm">
            <button aria-label={`Take ${MANUAL_POINT} from ${team.name}`} onClick={(e) => { e.stopPropagation(); ctx.adjust(team.id, -MANUAL_POINT); }}><Minus /></button>
            <button class="plus" aria-label={`Give ${MANUAL_POINT} to ${team.name}`} onClick={(e) => { e.stopPropagation(); ctx.adjust(team.id, MANUAL_POINT); }}><Plus /></button>
          </div>
          <div class="key-hint">Key {i + 1} adds, Shift + {i + 1} takes</div>
        </div>
      ))}
    </div>
  );
}

function PlayerBoard({ ctx, top = 8 }: { ctx: Ctx; top?: number }) {
  const rows = activePlayers(ctx)
    .map(([uid, p]) => ({ uid, nick: p.nick, score: ctx.scores[uid] ?? 0 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, top);
  if (!rows.length) return <div class="offline-hint">No scores yet.</div>;
  return (
    <div class="lb-col">
      {rows.map((r, i) => (
        <div class="lb-row" key={r.uid}><span class="badge">{i + 1}</span><span class="nm">{r.nick}</span><span class="pts">{r.score}</span></div>
      ))}
    </div>
  );
}

function Scoreboard({ step, ctx }: { step: ScoreboardStep; ctx: Ctx }) {
  if (step.mode === 'live') return <LiveBoard ctx={ctx} />;
  const list = ctx.teamScores.length
    ? ctx.teamScores.map((t) => ({ id: t.team.id, name: t.team.name, score: t.score }))
    : activePlayers(ctx).map(([uid, p]) => ({ id: uid, name: p.nick, score: ctx.scores[uid] ?? 0 })).slice(0, 8);
  const sorted = [...list].sort((a, b) => b.score - a.score);
  const n = sorted.length;
  const shown = ctx.pos.sub; // revealed from last place up
  const posOf = (i: number) => sorted.findIndex((x) => x.score === sorted[i].score) + 1;
  if (!n) return <div class="offline-hint">No scores yet.</div>;
  return (
    <div class="final">
      {shown === 0 && <div class="final-hold">Who takes it?</div>}
      {sorted.map((r, i) => {
        const visible = i >= n - shown;
        return (
          <div class={`final-row ${i === 0 ? 'win' : ''}`} key={r.id} style={{ visibility: visible ? 'visible' : 'hidden', display: shown === 0 ? 'none' : undefined }}>
            <span class="pos">{posOf(i)}</span><span class="nm">{r.name}</span><span class="pts">{r.score}</span>
          </div>
        );
      })}
      {shown >= n && <div class="banner"><b>BZ, {sorted[0].name}.</b> Well played, everyone.</div>}
    </div>
  );
}

// ---------------- interactive ----------------

export function Bars({ options, counts, best, showCounts = true }: { options: string[]; counts: number[]; best?: number; showCounts?: boolean }) {
  const total = Math.max(1, counts.reduce((a, b) => a + b, 0));
  return (
    <div class="bars">
      {options.map((o, i) => (
        <div class={`bar ${best === i ? 'best' : ''}`} key={o}>
          <div class="fill" style={{ width: showCounts ? `${(counts[i] / total) * 100}%` : '0%' }} />
          <div class="lbl"><span class="letter">{String.fromCharCode(65 + i)}</span><span class="t">{o}</span>{showCounts && <span class="n">{counts[i]}</span>}</div>
        </div>
      ))}
    </div>
  );
}

const countChoices = (answers: [string, any][], n: number) => {
  const c = Array(n).fill(0);
  for (const [, a] of answers) if (typeof a?.choice === 'number' && a.choice < n) c[a.choice]++;
  return c;
};

function Poll({ step, ctx }: { step: PollStep; ctx: Ctx }) {
  const answers = answersFor(ctx, 0);
  return (
    <>
      <div class="vote-q">{step.question}</div>
      <Bars options={step.options} counts={countChoices(answers, step.options.length)} showCounts={ctx.online} />
      {ctx.online ? <div class="live-count"><b>{answers.length}</b> voted</div> : <div class="offline-hint">Hands up for each option.</div>}
    </>
  );
}

function WordCloud({ step, ctx }: { step: WordCloudStep; ctx: Ctx }) {
  const words = useMemo(() => {
    const m = new Map<string, { n: number; forms: Map<string, number> }>();
    for (const [, a] of answersFor(ctx, 0)) {
      const list: string[] = Array.isArray(a?.words) ? a.words : Object.values(a?.words ?? {});
      for (const w of list) {
        if (typeof w !== 'string' || isRude(w)) continue;
        const form = w.trim().replace(/\s+/g, ' ');
        const key = form.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!key) continue;
        const e = m.get(key) ?? { n: 0, forms: new Map() };
        e.n++;
        e.forms.set(form, (e.forms.get(form) ?? 0) + 1);
        m.set(key, e);
      }
    }
    const list = [...m.values()].map((e) => ({
      n: e.n, text: [...e.forms.entries()].sort((a, b) => b[1] - a[1])[0][0],
    })).sort((a, b) => b.n - a.n).slice(0, 40);
    // biggest in the middle
    const out: typeof list = [];
    list.forEach((w, i) => (i % 2 ? out.push(w) : out.unshift(w)));
    return out;
  }, [ctx.responses]);
  const max = Math.max(1, ...words.map((w) => w.n));
  const ref = useFit<HTMLDivElement>(1, 0.4, [words]);
  if (!ctx.online) return <div class="reveal-line">Call out your answers.</div>;
  return (
    <>
      <div class="cloud" ref={ref}>
        {words.length === 0 && <div class="empty">Answers appear here as they come in.</div>}
        {words.map((w) => {
          const r = w.n / max;
          return (
            <span key={w.text} class={r > 0.6 ? '' : r > 0.3 ? 'mid' : 'lo'} style={{ fontSize: `calc(var(--fs, 1cqw) * ${2.6 + r * 5.4})` }}>{w.text}</span>
          );
        })}
      </div>
      <div class="live-count"><b>{answersFor(ctx, 0).length}</b> answered</div>
    </>
  );
}

function FindIt({ step, ctx }: { step: FindItStep; ctx: Ctx }) {
  const answers = answersFor(ctx, 0);
  const heat: Record<string, number> = {};
  // Heat map only after the step closes, so nobody copies the room.
  if (ctx.pos.phase !== 'open') {
    for (const [, a] of answers) for (const [k, on] of Object.entries(a?.taps ?? {})) if (on) heat[k] = (heat[k] ?? 0) + 1;
  }
  const revealed = step.tags.slice(0, ctx.pos.sub);
  const latest = revealed[revealed.length - 1];
  const done = answers.filter(([, a]) => a?.done).length;
  return (
    <div class="split">
      <MockPhone fit message={step.message} seg={{ heat, found: new Set(revealed) }} />
      <div class="side">
        {ctx.pos.phase === 'open' ? (
          <>
            <div class="reveal-line">{ctx.online ? `Pick the ${step.tags.length} parts that look most suspicious.` : `Find ${step.tags.length} warning signs. Hands up.`}</div>
            {ctx.online && <div class="live-count"><b>{done}</b> done of {activePlayers(ctx).length}</div>}
            <div class="tag-list">{step.tags.map((t) => <span class="t" key={t}>{tagName(t)}</span>)}</div>
          </>
        ) : (
          <>
            <div class="tag-chip"><Check size={'1.2em' as any} />{tagName(latest)}</div>
            <div class="why"><div class="lbl">Why?</div><p>{step.explanations[latest]}</p></div>
            <div class="tag-list">{step.tags.map((t) => <span class={`t ${revealed.includes(t) ? 'done' : ''}`} key={t}>{tagName(t)}</span>)}</div>
          </>
        )}
      </div>
    </div>
  );
}

function SwipeSort({ step, ctx }: { step: SwipeSortStep; ctx: Ctx }) {
  const it = step.items[ctx.pos.item];
  const answers = answersFor(ctx);
  const l = answers.filter(([, a]) => a?.choice === 'left').length;
  const r = answers.filter(([, a]) => a?.choice === 'right').length;
  const side = it.answer === 'left' ? step.left : step.right;
  return (
    <div class="split">
      <MockPhone fit message={it.message} />
      <div class="side">
        <div class="item-count">Message {ctx.pos.item + 1} of {step.items.length}</div>
        <div class="sides">
          <span class="side-pill">{step.left.icon && <IconCircle name={step.left.icon} small />}{step.left.label}</span>
          <span class="side-pill">{step.right.icon && <IconCircle name={step.right.icon} small />}{step.right.label}</span>
        </div>
        {ctx.pos.phase === 'open' ? (
          ctx.online ? <div class="live-count"><b>{answers.length}</b> swiped</div> : <div class="offline-hint">Hands up: {step.left.label.toLowerCase()} or {step.right.label.toLowerCase()}?</div>
        ) : (
          <>
            {ctx.online && l + r > 0 && (
              <div class="swipe-split">
                <div class="l" style={{ flexGrow: Math.max(l, 0.0001) }}>{step.left.label} {l}</div>
                <div class="r" style={{ flexGrow: Math.max(r, 0.0001) }}>{r} {step.right.label}</div>
              </div>
            )}
            <div class="answer-box"><span class="tick">{side.icon ? <Icon name={side.icon} /> : <Check />}</span>{side.label}</div>
            <div class="why"><div class="lbl">Why?</div><p>{it.explanation}</p></div>
          </>
        )}
      </div>
    </div>
  );
}

function SubmitView({ step, ctx }: { step: SubmitStep; ctx: Ctx }) {
  const entries = Object.entries(ctx.submissions).sort((a, b) => (a[1].at ?? 0) - (b[1].at ?? 0));
  const left = step.seconds ? step.seconds - (ctx.now - ctx.openedAt) / 1000 : null;
  const [showTeams, setShowTeams] = useState(false);
  const votes = ctx.votes ?? {};
  const pts = step.votePoints ?? 250;
  const voting = pts > 0;
  const top = Math.max(0, ...entries.map(([id]) => votes[id]?.n ?? 0));
  const ref = useFit<HTMLDivElement>(1.7, 0.7, [entries.length, JSON.stringify(entries.map(([, e]) => e.text + e.hidden)), JSON.stringify(votes), showTeams]);
  const teamOf = (id: string, e: Submission) => ctx.teams.find((t) => t.id === (votes[id]?.teamId ?? e.teamId ?? (step.perTeam ? id : ctx.players[e.uid]?.teamId)))?.name ?? '';
  return (
    <>
      <div class="row" style={{ gap: '1.4cqw', alignItems: 'center' }}>
        {left !== null && <div class={`countdown-chip ${left <= 0 ? 'done' : ''}`}>{left > 0 ? fmtClock(left) : 'Time'}</div>}
        <div class="grow">
          <div class="vote-q">{step.prompt}</div>
          {step.hint && (entries.length === 0 || !ctx.online) && (
            <div class="hint-row" style={{ marginTop: '0.8cqw' }}>{step.hint.map((h) => <span key={h}>{h}</span>)}</div>
          )}
          {voting && ctx.online && entries.length > 0 && !showTeams && <div class="vote-help">Volunteers: tap your favourite. One tap, one vote.</div>}
        </div>
        {voting && ctx.online && entries.length > 0 && (
          <button class="show-teams" onClick={(ev) => { ev.stopPropagation(); setShowTeams(!showTeams); }}>{showTeams ? 'Hide teams' : 'Show teams'}</button>
        )}
        {ctx.online && <div class="live-count"><b>{entries.length}</b> in</div>}
      </div>
      {ctx.online ? (
        <div class="wall" ref={ref} style={{ fontSize: 'var(--fs)' }}>
          {entries.map(([id, e], i) => {
            const n = votes[id]?.n ?? 0;
            const lead = n > 0 && n === top;
            return (
              <div
                key={id}
                class={`entry ${e.hidden ? 'hidden' : ''} ${lead ? 'best' : ''}`}
                style={{ fontSize: 'var(--fs)' }}
                role={voting ? 'button' : undefined}
                onClick={(ev) => { ev.stopPropagation(); if (voting && !e.hidden) ctx.vote(id, 1); }}
                title={voting ? 'Tap to vote' : undefined}
              >
                <span class="who">
                  <span>{showTeams ? teamOf(id, e) || `Entry ${i + 1}` : step.perTeam ? `Entry ${i + 1}` : ''}</span>
                  <span class="entry-tools">
                    {n > 0 && <span class="votes">{n} {n === 1 ? 'vote' : 'votes'}{showTeams ? `, +${n * pts}` : ''}</span>}
                    {n > 0 && <button class="hide-btn" title="Take one vote off" onClick={(ev) => { ev.stopPropagation(); ctx.vote(id, -1); }}>Undo</button>}
                    <button class="hide-btn" onClick={(ev) => { ev.stopPropagation(); ctx.hide(id, !e.hidden); }}>{e.hidden ? 'Show' : 'Hide'}</button>
                  </span>
                </span>
                <span>{e.hidden ? 'Hidden.' : mask(e.text)}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div class="offline-hint">{step.perTeam ? 'Teams write theirs on paper, then read them out.' : 'Hands up and share.'}</div>
      )}
    </>
  );
}

function ChatReaction({ step, ctx }: { step: ChatReactionStep; ctx: Ctx }) {
  const cur = step.script[ctx.pos.item];
  const flagCount = (i: number) => answersFor(ctx, i).filter(([, a]) => a?.flag).length;
  const lines = step.script
    .map((l, i) => ({ l, i }))
    .filter(({ l, i }) => i <= ctx.pos.item && !('vote' in l)) as { l: { from: 'them' | 'you'; text: string; flag?: string }; i: number }[];
  const maxFlags = Math.max(1, ...lines.map(({ i }) => flagCount(i)));
  const players = Math.max(1, activePlayers(ctx).length);

  let side;
  if ('vote' in cur) {
    const v = cur.vote;
    const answers = answersFor(ctx);
    const reveal = ctx.pos.phase === 'reveal';
    side = (
      <>
        <div class="vote-q">{v.question}</div>
        <Bars options={v.options} counts={countChoices(answers, v.options.length)} best={reveal ? v.best : undefined} showCounts={ctx.online && reveal} />
        {!reveal && (ctx.online ? <div class="live-count"><b>{answers.length}</b> voted</div> : <div class="offline-hint">Hands up for each option.</div>)}
        {reveal && <div class="why"><div class="lbl">Best move</div><p>{v.why}</p></div>}
      </>
    );
  } else if (ctx.pos.phase === 'reveal' && cur.flag) {
    side = (
      <div class="flag-panel">
        <div class="icon-circle"><Flag /></div>
        <div><div class="lbl">Red flag</div><p>{cur.flag}</p></div>
      </div>
    );
  } else {
    side = ctx.online
      ? <div class="reveal-line">Spot a warning sign? Hit the red flag.</div>
      : <div class="reveal-line">Spot a warning sign? Hands up.</div>;
  }

  return (
    <div class="split">
      <ChatPhone app={step.app} name={step.contact.name} initial={step.contact.initial}>
        {lines.map(({ l, i }) => {
          const n = l.from === 'them' ? flagCount(i) : 0;
          return (
            <div class={`chat-line ${l.from}`} key={i}>
              <div class={`bubble ${l.from === 'you' ? 'you' : ''}`}>
                {l.from === 'them' && step.app !== 'whatsapp' && step.app !== 'sms' && <span class="gname">{step.contact.name}:</span>}
                {l.text}
              </div>
              {ctx.online && l.from === 'them' && (
                <div class={`spike ${n / players >= 0.5 ? 'hot' : ''}`}>
                  {n > 0 && <span>{n}</span>}
                  <i style={{ height: `${(n / maxFlags) * 4}em` }} />
                </div>
              )}
            </div>
          );
        })}
      </ChatPhone>
      <div class="side">{side}</div>
    </div>
  );
}

function Quiz({ step, ctx }: { step: QuizStep; ctx: Ctx }) {
  const q = step.questions[ctx.pos.item];
  const secs = q.seconds ?? 20;
  const answers = answersFor(ctx);
  const counts = countChoices(answers, q.options.length);
  const left = secs - (ctx.now - ctx.openedAt) / 1000;
  const reveal = ctx.pos.phase === 'reveal';

  if (ctx.pos.sub === 2) {
    if (!ctx.online) return <LiveBoard ctx={ctx} />;
    const top = activePlayers(ctx)
      .map(([uid, p]) => ({ uid, nick: p.nick, score: ctx.scores[uid] ?? 0 }))
      .sort((a, b) => b.score - a.score).slice(0, 5);
    const teams = [...ctx.teamScores].sort((a, b) => b.score - a.score);
    return (
      <div class="lb">
        <div class="lb-col">
          <h3>Top 5</h3>
          {top.map((r, i) => <div class="lb-row" key={r.uid}><span class="badge">{i + 1}</span><span class="nm">{r.nick}</span><span class="pts">{r.score}</span></div>)}
        </div>
        {teams.length > 0 && (
          <div class="lb-col">
            <h3>Teams</h3>
            {teams.map((t, i) => <div class="lb-row" key={t.team.id}><span class="badge">{i + 1}</span><span class="nm">{t.team.name}</span><span class="pts">{t.score}</span></div>)}
          </div>
        )}
      </div>
    );
  }

  return (
    <WithPic image={q.image}>
      <div class="q-meta">
        <span>Question {ctx.pos.item + 1} of {step.questions.length}</span>
        {ctx.online && <span>{answers.length} answered</span>}
      </div>
      <div class="q-card">
        <h2>{q.question}</h2>
        {!reveal && <div class={`countdown-chip ${left <= 0 ? 'done' : ''}`}>{left > 0 ? Math.ceil(left) : 'Time'}</div>}
      </div>
      <div class="opts" style={reveal ? { flex: 'none' } : undefined}>
        {q.options.map((o, i) => (
          <div key={o} class={`opt c${i} ${reveal && i !== q.correct ? 'dim' : ''} ${reveal && i === q.correct ? 'right' : ''}`}>
            <Shape i={i} />
            <span class="t">{o}</span>
            {reveal && ctx.online && <span class="n">{counts[i]}</span>}
          </div>
        ))}
      </div>
      {reveal && <div class="why"><div class="lbl">Why?</div><p>{q.why}</p></div>}
    </WithPic>
  );
}
