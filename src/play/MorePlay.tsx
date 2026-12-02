// Phone views for the newer step types: order, scale, pin, type-answer, guess, qa, grid.
import { useState } from 'preact/hooks';
import { ArrowDown, ArrowUp, Check, Send, ThumbsUp, Hourglass, MapPin } from 'lucide-preact';
import type { OrderStep, ScaleStep, PinStep, TypeAnswerStep, GuessStep, QAStep, GridStep } from '../types';
import { assetUrl, orderShuffle, orderPoints, typedRight, pinHit, guessPoints, isRude, qaItems } from '../session';
import { Centre, Eyes, Locked, type PCtx } from './PlayApp';

function Result({ good, big, sub }: { good: boolean; big: string; sub?: string }) {
  return (
    <main class="p-main center">
      <div class={`p-result ${good ? 'good' : 'bad'}`}><b>{big}</b>{sub && <span>{sub}</span>}</div>
    </main>
  );
}

export function OrderP({ step, ctx }: { step: OrderStep; ctx: PCtx }) {
  const [order, setOrder] = useState<number[]>(Array.isArray(ctx.mine?.order) ? ctx.mine.order : orderShuffle(step));
  if (!ctx.open) {
    if (!ctx.mine?.order) return <Eyes />;
    const n = orderPoints(step, ctx.mine.order) / 100;
    return <Result good={n === step.items.length} big={`${n} of ${step.items.length} in the right place`} sub={step.scored ? `+${n * 100}` : undefined} />;
  }
  if (ctx.mine?.done) return <Locked text="Locked in" />;
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const n = [...order];
    [n[i], n[j]] = [n[j], n[i]];
    setOrder(n);
    ctx.send({ order: n });
  };
  return (
    <main class="p-main">
      <h1 class="p-title">{step.prompt}</h1>
      <p class="p-sub">Use the arrows to put them in order, top first.</p>
      <div class="p-order">
        {order.map((idx, i) => (
          <div class="p-order-row" key={idx}>
            <span class="n">{i + 1}</span>
            <span class="t">{step.items[idx]}</span>
            <button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
            <button aria-label="Move down" disabled={i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
          </div>
        ))}
      </div>
      <button class="p-btn" onClick={() => ctx.send({ order, done: true })}><Check />Lock in</button>
    </main>
  );
}

export function ScaleP({ step, ctx }: { step: ScaleStep; ctx: PCtx }) {
  const mine = ctx.mine?.n;
  if (!ctx.open) return typeof mine === 'number' ? <Locked text={`You said ${mine}`} /> : <Eyes />;
  const min = step.min ?? 1, max = step.max ?? 10;
  const vals = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <main class="p-main">
      <h1 class="p-title">{step.question}</h1>
      <div class="p-scale">
        {vals.map((v) => <button key={v} class={mine === v ? 'on' : ''} onClick={() => ctx.send({ n: v })}>{v}</button>)}
      </div>
      <div class="p-scale-labels"><span>{step.minLabel ?? ''}</span><span>{step.maxLabel ?? ''}</span></div>
      {mine !== undefined && <p class="p-sub">Sent. Tap another number to change it.</p>}
    </main>
  );
}

export function PinP({ step, ctx }: { step: PinStep; ctx: PCtx }) {
  const mine = ctx.mine;
  if (!ctx.open) {
    if (!step.target || typeof mine?.x !== 'number') return <Eyes />;
    const hit = pinHit(step, mine);
    return <Result good={hit} big={hit ? 'Found it' : 'Not quite'} sub={hit && step.scored ? '+300' : 'Look at the big screen.'} />;
  }
  const tap = (e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
    const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    ctx.send({ x, y });
  };
  return (
    <main class="p-main">
      <h1 class="p-title">{step.prompt}</h1>
      <p class="p-sub">Tap the picture. Tap again to move your pin.</p>
      <div class="p-pin" onClick={tap}>
        <img src={assetUrl(step.image.src)} alt={step.image.alt} draggable={false} />
        {typeof mine?.x === 'number' && <span class="p-pin-mark" style={{ left: `${mine.x}%`, top: `${mine.y}%` }}><MapPin /></span>}
      </div>
    </main>
  );
}

export function TypeAnswerP({ step, ctx }: { step: TypeAnswerStep; ctx: PCtx }) {
  const [text, setText] = useState('');
  const sent: string | undefined = ctx.mine?.text;
  if (!ctx.open) {
    if (sent === undefined) return <Centre icon={<Hourglass />} big="No answer" sub="Eyes on the big screen." />;
    const ok = typedRight(step, sent);
    return <Result good={ok} big={ok ? (step.scored ? 'Correct +500' : 'Correct') : 'Not this time'} sub={ok ? 'BZ.' : `It was ${step.answers[0]}.`} />;
  }
  if (sent !== undefined) return <Locked text="Sent" />;
  const go = () => { const t = text.trim().slice(0, 60); if (t) ctx.send({ text: t }); };
  return (
    <main class="p-main">
      <h1 class="p-title">{step.question}</h1>
      <input class="p-input" value={text} maxLength={60} aria-label="Your answer" autoComplete="off" onInput={(e) => setText((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
      <button class="p-btn" onClick={go} disabled={!text.trim()}><Send />Send</button>
    </main>
  );
}

export function GuessP({ step, ctx }: { step: GuessStep; ctx: PCtx }) {
  const [text, setText] = useState('');
  const sent: number | undefined = ctx.mine?.n;
  if (!ctx.open) {
    if (sent === undefined) return <Eyes />;
    const pts = guessPoints(step, ctx.game.responses?.[step.id]?.['0'] ?? {})[ctx.uid] ?? 0;
    return <Result good={pts > 0} big={pts > 0 ? `One of the closest${step.scored ? ` +${pts}` : ''}` : `You said ${sent.toLocaleString('en-GB')}`} sub={`The answer is ${step.answer.toLocaleString('en-GB')}${step.unit ? ` ${step.unit}` : ''}.`} />;
  }
  if (sent !== undefined) return <Locked text={`Locked in: ${sent.toLocaleString('en-GB')}`} />;
  const n = Number(text.replace(/[,\s]/g, ''));
  const ok = text.trim() !== '' && Number.isFinite(n);
  return (
    <main class="p-main">
      <h1 class="p-title">{step.question}</h1>
      <input class="p-input" inputMode="decimal" value={text} aria-label="Your guess" autoComplete="off" onInput={(e) => setText((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && ok && ctx.send({ n })} />
      {step.unit && <p class="p-sub">In {step.unit}.</p>}
      <button class="p-btn" disabled={!ok} onClick={() => ctx.send({ n })}><Send />Lock in my guess</button>
    </main>
  );
}

export function QAP({ step, ctx }: { step: QAStep; ctx: PCtx }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  if (!ctx.open) return <Eyes />;
  const max = step.maxPerPlayer ?? 3;
  const qs: Record<string, string> = ctx.mine?.qs ?? {};
  const up: Record<string, boolean> = ctx.mine?.up ?? {};
  const mine = Object.keys(qs).length;
  const mod = ctx.game.qaMod?.[step.id] ?? {};
  const all = qaItems(ctx.game.responses?.[step.id]?.['0'] ?? {}).filter((q) => !mod[q.key]?.hidden && !mod[q.key]?.answered);
  const ask = () => {
    const t = text.trim().replace(/\s+/g, ' ').slice(0, 200);
    if (!t) return;
    if (isRude(t)) { setErr('Try different words.'); return; }
    ctx.send({ qs: { ...qs, [String(mine + 1)]: t }, up });
    setText(''); setErr('');
  };
  const vote = (key: string) => ctx.send({ qs, up: { ...up, [key]: !up[key] } });
  return (
    <main class="p-main">
      <h1 class="p-title">{step.prompt}</h1>
      {mine < max ? (
        <>
          <textarea class="p-input" rows={3} maxLength={200} value={text} aria-label="Your question" onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
          <button class="p-btn" disabled={!text.trim()} onClick={ask}><Send />Ask</button>
          {err && <div class="p-err">{err}</div>}
        </>
      ) : <p class="p-sub">You've asked {max}. Vote for the ones you want answered.</p>}
      <div class="p-qa">
        {all.map((q) => {
          const own = q.uid === ctx.uid;
          return (
            <div class="p-qa-row" key={q.key}>
              <span class="t">{q.text}{own && <small>Yours</small>}</span>
              <button class={up[q.key] ? 'on' : ''} disabled={own} onClick={() => vote(q.key)} aria-label="Upvote"><ThumbsUp />{q.votes}</button>
            </div>
          );
        })}
      </div>
    </main>
  );
}

export function GridP({ step, ctx }: { step: GridStep; ctx: PCtx }) {
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>(ctx.mine?.pos ?? {});
  const [i, setI] = useState(Math.min(Object.keys(ctx.mine?.pos ?? {}).length, step.items.length - 1));
  if (!ctx.open) return <Eyes />;
  if (ctx.mine?.done) return <Locked text="Locked in" />;
  const tap = (e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 100);
    const y = Math.round(100 - ((e.clientY - r.top) / r.height) * 100);
    const next = { ...pos, [String(i)]: { x, y } };
    setPos(next);
    ctx.send({ pos: next });
  };
  const last = i === step.items.length - 1;
  const placed = !!pos[String(i)];
  return (
    <main class="p-main">
      <p class="p-sub">{step.prompt}</p>
      <div class="p-grid-item">{i + 1} of {step.items.length}: <b>{step.items[i]}</b></div>
      <div class="p-grid-wrap">
        <span class="p-gy hi">{step.y.high}</span>
        <div class="p-grid" onClick={tap}>
          <i /><i /><i /><i />
          {Object.entries(pos).map(([k, p]) => <span key={k} class={`p-grid-dot ${k === String(i) ? 'cur' : ''}`} style={{ left: `${p.x}%`, top: `${100 - p.y}%` }}>{Number(k) + 1}</span>)}
        </div>
        <span class="p-gy lo">{step.y.low}</span>
        <div class="p-gx"><span>{step.x.low}</span><span>{step.x.high}</span></div>
      </div>
      <button class="p-btn" disabled={!placed} onClick={() => (last ? ctx.send({ pos, done: true }) : setI(i + 1))}>
        <Check />{last ? 'Lock in' : 'Next'}
      </button>
    </main>
  );
}
