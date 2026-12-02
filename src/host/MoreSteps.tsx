// Big-screen views for the newer step types: order, scale, pin, type-answer, guess, qa, grid.
import { useState } from 'preact/hooks';
import { Check, EyeOff, ThumbsUp, CircleCheck } from 'lucide-preact';
import type { OrderStep, ScaleStep, PinStep, TypeAnswerStep, GuessStep, QAStep, GridStep, StepImage } from '../types';
import { assetUrl, orderShuffle, typedRight, pinHit, qaItems, type QAItem } from '../session';
import { activePlayers, answersFor, type Ctx } from './Steps';

const reveal = (ctx: Ctx) => ctx.pos.phase === 'reveal';
const Count = ({ ctx, n, word }: { ctx: Ctx; n: number; word: string }) =>
  ctx.online ? <div class="live-count"><b>{n}</b> {word} of {activePlayers(ctx).length}</div> : null;

/** Picture beside the step's content. */
export function WithPic({ image, children }: { image?: StepImage; children: any }) {
  if (!image?.src) return children;
  return (
    <div class="with-pic">
      <div class="pic-body">{children}</div>
      <img class="pic" src={assetUrl(image.src)} alt={image.alt} />
    </div>
  );
}

export function OrderView({ step, ctx }: { step: OrderStep; ctx: Ctx }) {
  const answers = answersFor(ctx, 0);
  const done = answers.filter(([, a]) => a?.done).length;
  const shown = reveal(ctx) ? step.items.map((_, i) => i) : orderShuffle(step);
  const right = (i: number) => answers.filter(([, a]) => Array.isArray(a?.order) && a.order[i] === i).length;
  return (
    <WithPic image={step.image}>
      <div class="vote-q">{step.prompt}</div>
      <div class="order-list">
        {shown.map((idx, pos) => (
          <div class={`order-row ${reveal(ctx) ? 'right' : ''}`} key={idx}>
            <span class="badge">{reveal(ctx) ? pos + 1 : String.fromCharCode(65 + pos)}</span>
            <span class="t">{step.items[idx]}</span>
            {reveal(ctx) && ctx.online && answers.length > 0 && <span class="n">{Math.round((right(idx) / answers.length) * 100)}% got this</span>}
          </div>
        ))}
      </div>
      {!reveal(ctx) && (ctx.online ? <Count ctx={ctx} n={done} word="locked in" /> : <div class="offline-hint">Put them in order. Hands up with your answer.</div>)}
    </WithPic>
  );
}

export function ScaleView({ step, ctx }: { step: ScaleStep; ctx: Ctx }) {
  const min = step.min ?? 1, max = step.max ?? 10;
  const vals = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const answers = answersFor(ctx, 0).filter(([, a]) => typeof a?.n === 'number');
  const counts = vals.map((v) => answers.filter(([, a]) => a.n === v).length);
  const top = Math.max(1, ...counts);
  const avg = answers.length ? answers.reduce((t, [, a]) => t + a.n, 0) / answers.length : 0;
  return (
    <>
      <div class="vote-q">{step.question}</div>
      <div class="scale">
        {vals.map((v, i) => (
          <div class="scale-col" key={v}>
            <div class="scale-bar-wrap"><div class="scale-bar" style={{ height: ctx.online ? `${(counts[i] / top) * 100}%` : '0%' }}>{ctx.online && counts[i] > 0 && <span>{counts[i]}</span>}</div></div>
            <div class="scale-v">{v}</div>
          </div>
        ))}
      </div>
      <div class="scale-labels"><span>{step.minLabel ?? ''}</span><span>{step.maxLabel ?? ''}</span></div>
      {ctx.online ? (
        <div class="live-count">{reveal(ctx) && answers.length ? <>Average <b>{avg.toFixed(1)}</b></> : <><b>{answers.length}</b> answered</>}</div>
      ) : <div class="offline-hint">Hands up, or show it on your fingers.</div>}
    </>
  );
}

export function PinView({ step, ctx }: { step: PinStep; ctx: Ctx }) {
  const answers = answersFor(ctx, 0).filter(([, a]) => typeof a?.x === 'number');
  const show = reveal(ctx);
  const hits = answers.filter(([, a]) => pinHit(step, a)).length;
  // Size the box to the picture's shape so pins line up with it
  const [ratio, setRatio] = useState(1.6);
  return (
    <div class="split">
      <div class="pin-wrap">
        <div class="pin-img" style={{ width: `min(100%, calc(33 * var(--u) * ${ratio}))` }}>
          <img src={assetUrl(step.image.src)} alt={step.image.alt} onLoad={(e) => { const i = e.currentTarget as HTMLImageElement; if (i.naturalWidth && i.naturalHeight) setRatio(i.naturalWidth / i.naturalHeight); }} />
          {show && answers.map(([uid, a]) => <span key={uid} class="pin-dot" style={{ left: `${a.x}%`, top: `${a.y}%` }} />)}
          {show && step.target && <span class="pin-target" style={{ left: `${step.target.x}%`, top: `${step.target.y}%`, width: `${step.target.r * 2}%` }} />}
        </div>
      </div>
      <div class="side">
        <div class="reveal-line">{step.prompt}</div>
        {!show && (ctx.online ? <Count ctx={ctx} n={answers.length} word="pinned" /> : <div class="offline-hint">Point to it on the screen. Hands up first.</div>)}
        {show && step.target && ctx.online && answers.length > 0 && <div class="live-count"><b>{hits}</b> of {answers.length} found it</div>}
        {show && step.why && <div class="why"><div class="lbl">Why?</div><p>{step.why}</p></div>}
      </div>
    </div>
  );
}

export function TypeAnswerView({ step, ctx }: { step: TypeAnswerStep; ctx: Ctx }) {
  const answers = answersFor(ctx, 0).filter(([, a]) => typeof a?.text === 'string');
  const right = answers.filter(([, a]) => typedRight(step, a.text)).length;
  const wrong = new Map<string, number>();
  for (const [, a] of answers) if (!typedRight(step, a.text)) { const k = a.text.trim().toLowerCase(); wrong.set(k, (wrong.get(k) ?? 0) + 1); }
  const common = [...wrong.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <WithPic image={step.image}>
      <div class="q-card"><h2>{step.question}</h2></div>
      {!reveal(ctx) ? (
        ctx.online ? <Count ctx={ctx} n={answers.length} word="answered" /> : <div class="offline-hint">Write it down, then hands up.</div>
      ) : (
        <>
          <div class="answer-box"><span class="tick"><Check /></span>{step.answers[0]}</div>
          {ctx.online && answers.length > 0 && <div class="live-count"><b>{right}</b> of {answers.length} got it</div>}
          {ctx.online && common.length > 0 && <div class="hint-row">{common.map(([t, n]) => <span key={t}>{t} ({n})</span>)}</div>}
          {step.why && <div class="why"><div class="lbl">Why?</div><p>{step.why}</p></div>}
        </>
      )}
    </WithPic>
  );
}

export function GuessView({ step, ctx }: { step: GuessStep; ctx: Ctx }) {
  const answers = answersFor(ctx, 0).filter(([, a]) => typeof a?.n === 'number');
  const fmt = (n: number) => `${n.toLocaleString('en-GB')}${step.unit ? ` ${step.unit}` : ''}`;
  const closest = [...answers].sort((a, b) => Math.abs(a[1].n - step.answer) - Math.abs(b[1].n - step.answer)).slice(0, 3);
  return (
    <>
      <div class="q-card"><h2>{step.question}</h2></div>
      {!reveal(ctx) ? (
        ctx.online ? <Count ctx={ctx} n={answers.length} word="guessed" /> : <div class="offline-hint">Shout out your guesses. Closest wins.</div>
      ) : (
        <>
          <div class="answer-box"><span class="tick"><Check /></span>{fmt(step.answer)}</div>
          {ctx.online && closest.length > 0 && (
            <div class="lb-col">
              <h3>Closest</h3>
              {closest.map(([uid, a], i) => <div class="lb-row" key={uid}><span class="badge">{i + 1}</span><span class="nm">{ctx.players[uid]?.nick ?? ''}</span><span class="pts">{fmt(a.n)}</span></div>)}
            </div>
          )}
          {step.why && <div class="why"><div class="lbl">Why?</div><p>{step.why}</p></div>}
        </>
      )}
    </>
  );
}

export function QAView({ step, ctx }: { step: QAStep; ctx: Ctx }) {
  const byUid = Object.fromEntries(answersFor(ctx, 0));
  const mod = ctx.qaMod ?? {};
  const items = qaItems(byUid).filter((q) => !mod[q.key]?.hidden);
  const open = items.filter((q) => !mod[q.key]?.answered);
  const done = items.filter((q) => mod[q.key]?.answered);
  const card = (q: QAItem) => (
    <div class={`qa-card ${mod[q.key]?.answered ? 'answered' : ''}`} key={q.key}>
      <div class="qa-votes"><ThumbsUp />{q.votes}</div>
      <div class="qa-text">{q.text}{step.showNames && <small>{ctx.players[q.uid]?.nick ?? ''}</small>}</div>
      <div class="qa-tools">
        <button onClick={(e) => { e.stopPropagation(); ctx.qaSet(q.key, { answered: !mod[q.key]?.answered }); }} title="Mark answered"><CircleCheck /></button>
        <button onClick={(e) => { e.stopPropagation(); ctx.qaSet(q.key, { hidden: true }); }} title="Hide"><EyeOff /></button>
      </div>
    </div>
  );
  return (
    <>
      <div class="row" style={{ alignItems: 'center', gap: 'calc(1.4 * var(--u))' }}>
        <div class="vote-q grow">{step.prompt}</div>
        {ctx.online && <div class="live-count"><b>{items.length}</b> questions</div>}
      </div>
      {ctx.online ? (
        <div class="qa-list">{open.map(card)}{done.map(card)}</div>
      ) : <div class="offline-hint">Hands up with your questions.</div>}
    </>
  );
}

export function GridView({ step, ctx }: { step: GridStep; ctx: Ctx }) {
  const answers = answersFor(ctx, 0);
  const done = answers.filter(([, a]) => a?.done).length;
  const avg = step.items.map((_, i) => {
    const pts = answers.map(([, a]) => a?.pos?.[i]).filter((p) => p && typeof p.x === 'number');
    return pts.length ? { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, y: pts.reduce((t, p) => t + p.y, 0) / pts.length } : null;
  });
  const show = reveal(ctx) && ctx.online;
  return (
    <div class="split">
      <div class="grid2-wrap">
        <div class="grid2-y"><span>{step.y.high}</span><span>{step.y.low}</span></div>
        <div class="grid2">
          <i /><i /><i /><i />
          {show && avg.map((p, i) => p && <span key={i} class="grid2-dot" style={{ left: `${p.x}%`, top: `${100 - p.y}%` }}><b>{i + 1}</b></span>)}
        </div>
        <div class="grid2-x"><span>{step.x.low}</span><span>{step.x.high}</span></div>
      </div>
      <div class="side">
        <div class="reveal-line">{step.prompt}</div>
        <div class="grid2-items">{step.items.map((t, i) => <div key={i}><span class="badge">{i + 1}</span>{t}</div>)}</div>
        {!reveal(ctx) && (ctx.online ? <Count ctx={ctx} n={done} word="done" /> : <div class="offline-hint">Talk it through: where does each one go?</div>)}
      </div>
    </div>
  );
}
