// Presenter remote: open on the leader's own phone (host/?presenter=CODE.KEY).
// Shows notes, the timer and who has answered, with Back and Next for the big screen.
import { useEffect, useState } from 'preact/hooks';
import { ChevronLeft, ChevronRight, WifiOff } from 'lucide-preact';
import type { Session } from '../types';
import { isInteractive } from '../types';
import { getSession, positions, answerSeconds } from '../session';
import * as live from '../live';
import { useNow } from '../ui/useNow';
import LOGO from '../assets/logo-white.png';

const parsed = new Map<string, Session>();
const fromJson = (json?: string) => {
  if (!json) return undefined;
  if (!parsed.has(json)) { try { parsed.set(json, JSON.parse(json)); } catch { return undefined; } }
  return parsed.get(json);
};

export function Remote({ param }: { param: string }) {
  const [code, key] = param.split('.');
  const [game, setGame] = useState<live.GameData | null | undefined>(undefined);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off = () => {};
    live.connect().then(() => { off = live.watchGame(code, setGame); }).catch(() => setErr("Can't connect. Check the phone's internet."));
    return () => off();
  }, [code]);

  const st = game?.state;
  const session = game ? getSession(game.sessionId ?? '') ?? fromJson(game.sessionJson) : undefined;
  const step = session && st ? session.steps[st.step] : undefined;
  const pos = step ? positions(step, Object.keys(game?.teams ?? {}).length) : [];
  const pi = step && st ? Math.max(0, pos.findIndex((p) => p.item === st.item && p.phase === st.phase && p.sub === st.sub)) : 0;
  const secs = step && st && st.phase === 'open' && isInteractive(step.type) ? answerSeconds(step, st.item) : 0;
  const now = useNow(secs > 0, 250);
  const left = secs > 0 && st ? Math.max(0, Math.ceil(secs - (live.serverNow() - st.openedAt) / 1000)) : null;
  void now;

  const players = Object.entries(game?.players ?? {}).filter(([, p]) => !p.removed && p.nick);
  const r = step && st ? game?.responses?.[step.id]?.[st.itemKey] ?? {} : {};
  const answered = players.filter(([uid]) => r[uid]).length;
  const subs = step ? Object.keys(game?.submissions?.[step.id] ?? {}).length : 0;

  const send = async (cmd: 'next' | 'back') => {
    setBusy(true);
    try { await live.sendRemote(code, key, { cmd, n: Date.now() }); setErr(''); }
    catch { setErr('The big screen did not accept that. The link may be from an old game.'); }
    setTimeout(() => setBusy(false), 250);
  };

  const shell = (body: any) => (
    <div class="p-app rm">
      <div class="p-head">
        <img src={LOGO} alt="Sea Cadets" />
        <span class="sp" />
        <span class="chip">Remote · {code}</span>
      </div>
      {body}
    </div>
  );

  if (err && !game) return shell(<main class="p-main center"><div class="p-err"><WifiOff /> {err}</div></main>);
  if (game === undefined) return shell(<main class="p-main center"><p class="p-big">Connecting...</p></main>);
  if (game === null || !session) return shell(<main class="p-main center"><p class="p-big">This game has ended.</p></main>);
  if (!st || !step) return shell(<main class="p-main center"><p class="p-big">Waiting for the big screen.</p></main>);

  const nextStep = session.steps[st.step + 1];
  return shell(
    <>
      <main class="p-main rm-main">
        <div class="rm-where">Step {st.step + 1} of {session.steps.length}, click {pi + 1} of {pos.length}</div>
        <h1 class="p-title">{step.title}</h1>
        <div class="rm-stats">
          <span><b>{players.length}</b> joined</span>
          {isInteractive(step.type) && step.type !== 'submit' && step.type !== 'qa' && <span><b>{answered}</b> answered</span>}
          {step.type === 'submit' && <span><b>{subs}</b> entries</span>}
          {left !== null && <span class={left <= 5 ? 'low' : ''}><b>{left}</b> seconds</span>}
        </div>
        <div class="p-card rm-notes">{step.notes}</div>
        <div class="rm-next">{nextStep ? <>Next step: <b>{nextStep.title}</b></> : 'This is the last step.'}</div>
        {err && <div class="p-err">{err}</div>}
      </main>
      <div class="rm-bar">
        <button class="p-btn light" disabled={busy} onClick={() => send('back')}><ChevronLeft />Back</button>
        <button class="p-btn" disabled={busy} onClick={() => send('next')}>Next<ChevronRight /></button>
      </div>
    </>
  );
}
