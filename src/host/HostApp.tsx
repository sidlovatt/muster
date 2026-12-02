import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Minus, Plus, Play, WifiOff, Wifi, Users, Maximize, NotebookPen, RotateCcw, Square, Smartphone } from 'lucide-preact';
import QRCode from 'qrcode';
import type { Session, Team, Player, Submission } from '../types';
import { isInteractive } from '../types';
import {
  sessions, positions, answerSeconds, computeScores, teamScores, DEFAULT_TEAM_NAMES, MANUAL_POINT, type Opened,
} from '../session';
import * as live from '../live';
import { listDrafts, putDraft, resolveSession, DRAFT } from '../drafts';
import { SharedLib } from '../ui/SharedLib';
import { useNow } from '../ui/useNow';
import { StepView, type Ctx } from './Steps';

import LOGO from '../assets/logo-white.png';
const SAVE_KEY = 'muster-host-v1';

interface Saved { sessionId: string; online: boolean; code: string; step: number; posIndex: number; teams: Team[]; at: number; key?: string }

const load = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Saved | null;
    if (s && Date.now() - s.at < 6 * 3600 * 1000 && resolveSession(s.sessionId)) return s;
  } catch { /* storage blocked */ }
  return null;
};
const save = (s: Saved | null) => {
  try { s ? localStorage.setItem(SAVE_KEY, JSON.stringify(s)) : localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
};

export function HostApp() {
  const [run, setRun] = useState<Saved | null>(null);
  if (!run) return <Start onStart={setRun} />;
  return <Presenter init={run} onExit={() => { save(null); setRun(null); }} />;
}

// =============== start screen ===============

function Start({ onStart }: { onStart: (s: Saved) => void }) {
  const [draftRev, setDraftRev] = useState(0);
  const drafts = useMemo(() => Object.values(listDrafts()).sort((a, b) => b.savedAt - a.savedAt), [draftRev]);
  const [shared, setShared] = useState(false);
  const [sid, setSid] = useState(() => {
    const want = new URLSearchParams(location.search).get('session');
    return want && resolveSession(want) ? want : sessions[0]?.id ?? '';
  });
  const session = resolveSession(sid);
  const [teamCount, setTeamCount] = useState(4);
  const [names, setNames] = useState<string[]>(DEFAULT_TEAM_NAMES);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const resume = useMemo(load, []);
  const useTeams = !!session?.settings?.teams;

  const teams = (): Team[] =>
    useTeams ? names.slice(0, teamCount).map((n, i) => ({ id: `t${i + 1}`, name: n.trim() || `Team ${i + 1}`, adjust: 0 })) : [];

  const startOffline = () => onStart({ sessionId: sid, online: false, code: '', step: 0, posIndex: 0, teams: teams(), at: Date.now() });

  const startLive = async () => {
    setBusy(true);
    setMsg('Connecting...');
    try {
      await live.connect();
      live.cleanupExpired();
      const t = teams();
      const code = await live.createGame(sid, t, sid.startsWith(DRAFT) ? JSON.stringify(session) : undefined);
      onStart({ sessionId: sid, online: true, code, step: 0, posIndex: 0, teams: t, at: Date.now(), key: live.newRemoteKey() });
    } catch (e: any) {
      console.warn('Live start failed', e);
      setBusy(false);
      setMsg(e?.message === 'not-configured'
        ? 'Phones are not set up yet (no Firebase config). Run without phones for now.'
        : "Can't reach the internet service for phones. Run without phones: everything still works on the big screen.");
    }
  };

  const doResume = async () => {
    if (!resume) return;
    if (resume.online) {
      setBusy(true);
      setMsg('Reconnecting...');
      try { await live.connect(); } catch {
        setMsg("Can't reconnect phones. Carrying on without them.");
        onStart({ ...resume, online: false });
        return;
      }
    }
    onStart(resume);
  };

  return (
    <div class="start">
      <div class="start-inner">
        <img class="brand" src={LOGO} alt="Sea Cadets" />
        <h1>Muster</h1>
        <p class="lead">Pick a session, set up teams, then start.</p>

        {resume && (
          <div class="card">
            <h2>Carry on where you left off?</h2>
            <p>{resolveSession(resume.sessionId)?.title}, step {resume.step + 1}{resume.online ? `, game ${resume.code}` : ', no phones'}.</p>
            <div class="row" style={{ marginTop: 12 }}>
              <button class="btn dark" disabled={busy} onClick={doResume}><RotateCcw />Resume</button>
              <button class="btn light" style={{ outline: '2px solid #0A2C5A' }} disabled={busy} onClick={() => { if (resume.online) live.connect().then(() => live.hostWrite.end(resume.code)).catch(() => {}); save(null); location.reload(); }}>Start fresh</button>
            </div>
          </div>
        )}

        {[...sessions.map((s) => ({ key: s.id, s, draft: false })), ...drafts.map((d) => ({ key: DRAFT + d.session.id, s: d.session, draft: true }))].map(({ key, s, draft }) => (
          <button key={key} class={`sess ${key === sid ? 'on' : ''}`} onClick={() => setSid(key)}>
            <div>
              <h2 style={{ margin: 0, color: '#0A2C5A', fontSize: 22 }}>{s.title}{draft && <span class="draft-tag">Draft</span>}</h2>
              <p style={{ margin: '4px 0 0', fontSize: 16 }}>{s.description}</p>
              <div class="meta">{s.steps?.length ?? 0} steps{s.durationMinutes ? `, ${s.durationMinutes} minutes` : ''}{draft ? '. Made in the builder, saved on this computer' : ''}</div>
            </div>
          </button>
        ))}

        {!shared ? (
          <button class="build-link as-btn" onClick={() => setShared(true)}>Get a session your unit has shared</button>
        ) : (
          <div class="card">
            <h2>Shared with your unit</h2>
            <SharedLib openLabel="Use" onOpen={(x) => { putDraft(x); setDraftRev((r) => r + 1); setSid(DRAFT + x.id); setShared(false); }} />
          </div>
        )}

        {useTeams && (
          <div class="card">
            <h2>Teams</h2>
            <div class="row">
              <p>How many teams?</p>
              <div class="stepper">
                <button aria-label="Fewer teams" onClick={() => setTeamCount(Math.max(2, teamCount - 1))}><Minus /></button>
                <b>{teamCount}</b>
                <button aria-label="More teams" onClick={() => setTeamCount(Math.min(6, teamCount + 1))}><Plus /></button>
              </div>
            </div>
            <div class="team-edit">
              {names.slice(0, teamCount).map((n, i) => (
                <label key={i}>
                  <span class="badge">{i + 1}</span>
                  <input class="field" value={n} maxLength={16} onInput={(e) => {
                    const next = [...names]; next[i] = (e.target as HTMLInputElement).value; setNames(next);
                  }} />
                </label>
              ))}
            </div>
          </div>
        )}

        <div class="row">
          <button class="btn primary" disabled={busy || !session} onClick={startLive}><Users />Start with phones</button>
          <button class="btn dark" disabled={busy || !session} onClick={startOffline}><WifiOff />Run without phones</button>
        </div>
        {msg && <div class="msg">{msg}</div>}
        <a class="build-link" href="../builder/">Build or edit a session</a>

        <div class="card">
          <h2>Controls</h2>
          <div class="keys">
            <div><kbd>Right</kbd> <kbd>Space</kbd> <kbd>Page Down</kbd> next</div>
            <div><kbd>Left</kbd> <kbd>Page Up</kbd> back</div>
            <div>Swipe left or right on the touchscreen</div>
            <div>Tap the left or right edge of the slide</div>
            <div><kbd>N</kbd> presenter notes</div>
            <div><kbd>F</kbd> fullscreen</div>
            <div><kbd>1</kbd> to <kbd>6</kbd> add points to a team</div>
            <div><kbd>Shift</kbd> + <kbd>1</kbd> to <kbd>6</kbd> take points away</div>
            <div><kbd>Esc</kbd> menu, end the session</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============== presenter ===============

function Presenter({ init, onExit }: { init: Saved; onExit: () => void }) {
  const session = resolveSession(init.sessionId) as Session;
  const [online, setOnline] = useState(init.online);
  const code = init.code;
  const [step, setStep] = useState(init.step);
  const [posIndex, setPosIndex] = useState(init.posIndex);
  const [teams, setTeams] = useState<Team[]>(init.teams);
  const [notes, setNotes] = useState(false);
  const [menu, setMenu] = useState(false);
  const [connected, setConnected] = useState(true);
  const [game, setGame] = useState<live.GameData | null>(null);
  const [openedAt, setOpenedAt] = useState(Date.now());
  const [remote, setRemote] = useState(false);

  const s = session.steps[step];
  const pos = positions(s, teams.length);
  const p = pos[Math.min(posIndex, pos.length - 1)];

  // live data
  useEffect(() => {
    if (!online) return;
    const off1 = live.watchGame(code, setGame);
    const off2 = live.onConnected(setConnected);
    return () => { off1(); off2(); };
  }, [online, code]);

  // Presenter remote: a second device sends next and back.
  const navRef = useRef({ next: () => {}, back: () => {} });
  useEffect(() => {
    if (!online || !init.key) return;
    live.hostWrite.remoteKey(code, init.key);
    const seen: Record<string, number> = {};
    let first = true;
    const off = live.watchRemote(code, (all) => {
      for (const [k, c] of Object.entries(all)) {
        const was = seen[k];
        seen[k] = c.n;
        if (first || was === c.n) continue;
        if (c.cmd === 'next') navRef.current.next(); else if (c.cmd === 'back') navRef.current.back();
      }
      first = false;
    });
    return off;
  }, [online, code]);

  // host is the source of truth: publish every move, even if the write queues offline
  useEffect(() => {
    setOpenedAt(Date.now());
    save({ sessionId: init.sessionId, online, code, step, posIndex, teams, at: Date.now(), key: init.key });
    if (!online) return;
    live.hostWrite.state(code, { step, stepId: s.id, item: p.item, itemKey: String(p.item), phase: p.phase, sub: p.sub });
    if (isInteractive(s.type) && p.phase === 'open' && p.sub === 0) live.hostWrite.opened(code, s.id, p.item);
  }, [step, posIndex]);

  useEffect(() => { save({ sessionId: init.sessionId, online, code, step, posIndex, teams, at: Date.now(), key: init.key }); }, [teams]);

  const players: Record<string, Player> = game?.players ?? {};
  const opened: Opened | undefined = game?.opened;
  const scores = useMemo(() => computeScores(session, game?.responses, opened), [game?.responses, opened]);
  const tScores = teamScores(teams, players, scores);

  // write player scores so phones can show their rank
  const lastScores = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!online) return;
    const changed: Record<string, number> = {};
    for (const uid of Object.keys(players)) {
      const v = scores[uid] ?? 0;
      if (players[uid].score !== v && lastScores.current[uid] !== v) changed[uid] = v;
    }
    if (Object.keys(changed).length) {
      Object.assign(lastScores.current, changed);
      live.hostWrite.scores(code, changed);
    }
  }, [scores, players]);

  const next = () => {
    if (posIndex < pos.length - 1) setPosIndex(posIndex + 1);
    else if (step < session.steps.length - 1) { setStep(step + 1); setPosIndex(0); }
  };
  const back = () => {
    if (posIndex > 0) setPosIndex(posIndex - 1);
    else if (step > 0) {
      const prev = session.steps[step - 1];
      setStep(step - 1);
      setPosIndex(positions(prev, teams.length).length - 1);
    }
  };
  navRef.current = { next, back };
  const adjust = (teamId: string, delta: number) => {
    setTeams((ts) => ts.map((t) => {
      if (t.id !== teamId) return t;
      const adj = (t.adjust ?? 0) + delta;
      if (online) live.hostWrite.adjust(code, teamId, adj);
      return { ...t, adjust: adj };
    }));
  };

  // Volunteer votes on team entries. Kept locally so fast taps never read stale data.
  const votesRef = useRef<Record<string, Record<string, live.Vote>>>({});
  const [, setVoteRev] = useState(0);
  const votesFor = (stepId: string) => votesRef.current[stepId] ?? game?.votes?.[stepId] ?? {};

  // Auto-advance: once every player has answered, reveal after a short pause.
  const allAnswered = (() => {
    if (!online || p.phase !== 'open') return false;
    const active = Object.entries(players).filter(([, x]) => !x.removed && x.nick).map(([uid]) => uid);
    if (!active.length) return false;
    const r = game?.responses?.[s.id]?.[String(p.item)] ?? {};
    const answered = (uid: string) => {
      const a = r[uid];
      if (!a) return false;
      if (s.type === 'find-it' || s.type === 'order' || s.type === 'grid') return !!a.done;
      if (s.type === 'type-answer') return typeof a.text === 'string';
      if (s.type === 'scale' || s.type === 'guess') return typeof a.n === 'number';
      if (s.type === 'pin') return typeof a.x === 'number';
      return typeof a.choice !== 'undefined';
    };
    const auto = ['quiz', 'swipe-sort', 'poll', 'find-it', 'order', 'scale', 'pin', 'type-answer', 'guess', 'grid'].includes(s.type)
      || (s.type === 'chat-reaction' && 'vote' in s.script[p.item]);
    return auto && active.every(answered);
  })();
  const autoKey = `${step}:${posIndex}`;
  const autoDone = useRef('');
  useEffect(() => {
    if (!allAnswered || autoDone.current === autoKey) return;
    const t = setTimeout(() => {
      autoDone.current = autoKey;
      next();
    }, 1500);
    return () => clearTimeout(t);
  }, [allAnswered, autoKey]);

  const boardShown = s.type === 'scoreboard' && s.mode === 'live' || (s.type === 'quiz' && p.sub === 2 && !online);

  // keyboard
  const keyRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  keyRef.current = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const k = e.key;
    if (menu) { if (k === 'Escape') setMenu(false); return; }
    if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); next(); return; }
    if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); back(); return; }
    if (k === 'n' || k === 'N') { setNotes((v) => !v); return; }
    if (k === 'f' || k === 'F') { toggleFs(); return; }
    if (k === 'Escape') { setMenu(true); return; }
    const m = /^Digit([1-6])$/.exec(e.code);
    if (m && boardShown) {
      const t = teams[Number(m[1]) - 1];
      if (t) { e.preventDefault(); adjust(t.id, e.shiftKey ? -MANUAL_POINT : MANUAL_POINT); }
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current?.(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // swipe
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e: TouchEvent) => {
    const st = touch.current; touch.current = null;
    if (!st) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : back)();
  };

  // Answer timer (phones only): when it runs out, reveal. Works alongside "everyone has answered".
  const secs = online && p.phase === 'open' && isInteractive(s.type) ? answerSeconds(s, p.item) : 0;
  const now = useNow(['timer', 'quiz', 'submit'].includes(s.type) || secs > 0, 250);
  const timeLeft = secs > 0 ? secs - (now - openedAt) / 1000 : null;
  const timeUp = timeLeft !== null && timeLeft <= 0;
  useEffect(() => {
    if (!timeUp || autoDone.current === autoKey) return;
    const t = setTimeout(() => { autoDone.current = autoKey; next(); }, 600);
    return () => clearTimeout(t);
  }, [timeUp, autoKey]);
  const joinUrl = useMemo(() => {
    const u = new URL('../', location.href);
    u.search = `?code=${code}`;
    u.hash = '';
    return u.href;
  }, [code]);

  const ctx: Ctx = {
    step: s, pos: p, online, code, joinUrl, players, teams, teamScores: tScores, scores,
    responses: game?.responses?.[s.id] ?? {},
    submissions: (game?.submissions?.[s.id] ?? {}) as Record<string, Submission>,
    openedAt, now,
    adjust,
    hide: (id, hidden) => online && live.hostWrite.hide(code, s.id, id, hidden),
    removePlayer: (uid) => online && live.hostWrite.removePlayer(code, uid),
    qaMod: game?.qaMod?.[s.id],
    qaSet: (key, patch) => { if (online) live.hostWrite.qaMod(code, s.id, key, { ...(game?.qaMod?.[s.id]?.[key] ?? {}), ...patch }); },
    votes: votesFor(s.id),
    vote: (id, delta) => {
      if (!online || s.type !== 'submit') return;
      const v = votesFor(s.id);
      const cur = v[id];
      const n = (cur?.n ?? 0) + delta;
      if (n < 0) return;
      const sub = (game?.submissions?.[s.id] ?? {})[id] as Submission | undefined;
      const teamId = cur?.teamId ?? sub?.teamId ?? (s.perTeam ? id : sub ? players[sub.uid]?.teamId : undefined);
      if (!teamId || !teams.some((t) => t.id === teamId)) return;
      const next = n ? { n, teamId } : null;
      votesRef.current = { ...votesRef.current, [s.id]: { ...v, ...(next ? { [id]: next } : {}) } };
      if (!next) delete votesRef.current[s.id][id];
      setVoteRev((r) => r + 1);
      adjust(teamId, delta * (s.votePoints ?? 250));
      live.hostWrite.vote(code, s.id, id, next);
    },
  };

  const strap = session.settings?.strap;
  const playerCount = Object.values(players).filter((x) => !x.removed && x.nick).length;
  const nextStep = session.steps[step + 1];

  return (
    <div class="viewport" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div class="stage" data-step={s.id} data-type={s.type} data-item={p.item} data-phase={p.phase} data-sub={p.sub}>
        <StepView ctx={ctx} key={s.id} />
        {timeLeft !== null && s.type !== 'quiz' && (
          <div class={`answer-timer ${timeLeft <= 5 ? 'low' : ''}`} aria-label="Seconds left">{Math.max(0, Math.ceil(timeLeft))}</div>
        )}
        <img class="logo" src={LOGO} alt="" />
        {strap && <div class="strap"><b>{strap.label}</b><span>{strap.text}</span></div>}
        <div class="hud">
          {online ? (
            <button class={`chip ${connected ? '' : 'warn'}`} style={{ border: 0 }} onClick={() => setMenu(true)}>
              {connected ? <Wifi /> : <WifiOff />}{code} · {playerCount}
            </button>
          ) : (
            <button class="chip" style={{ border: 0 }} onClick={() => setMenu(true)}><WifiOff />No phones</button>
          )}
        </div>
        <button class="navzone l" aria-label="Back" onClick={back} />
        <button class="navzone r" aria-label="Next" onClick={next} />
        <div class="progress"><div style={{ width: `${((step + 1) / session.steps.length) * 100}%` }} /></div>
      </div>

      {notes && (
        <div class="notes" onClick={(e) => e.stopPropagation()}>
          <div class="nt">
            <span>STEP {step + 1} OF {session.steps.length} · CLICK {posIndex + 1} OF {pos.length}</span>
            <span>{nextStep ? `NEXT: ${nextStep.title}` : 'LAST STEP'}</span>
          </div>
          {s.notes}
        </div>
      )}

      {menu && (
        <div class="menu" onClick={() => setMenu(false)}>
          <div class="card" onClick={(e) => e.stopPropagation()}>
            <h3>{session.title}</h3>
            <p>
              Step {step + 1} of {session.steps.length}.{' '}
              {online ? `Game ${code}, ${playerCount} players${connected ? '' : '. Connection lost, carrying on. Phones catch up when it returns.'}` : 'Running without phones.'}
            </p>
            <div class="row">
              <button class="btn dark" onClick={() => { setNotes((v) => !v); setMenu(false); }}><NotebookPen />Notes</button>
              <button class="btn dark" onClick={() => { toggleFs(); setMenu(false); }}><Maximize />Fullscreen</button>
              {online && init.key && <button class="btn dark" onClick={() => setRemote(!remote)}><Smartphone />Presenter remote</button>}
              {online && <button class="btn dark" onClick={() => { setOnline(false); setMenu(false); }}><WifiOff />Carry on without phones</button>}
            </div>
            {remote && online && init.key && <RemoteQR code={code} k={init.key} />}
            <div class="row">
              <button class="btn primary" onClick={() => setMenu(false)}><Play />Back to the session</button>
              <button class="btn light" style={{ outline: '2px solid #0A2C5A' }} onClick={() => { if (online) live.hostWrite.end(code); onExit(); }}><Square />End session</button>
            </div>
            {online && <p style={{ fontSize: 14 }}>Ending deletes this game and everything players sent.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function RemoteQR({ code, k }: { code: string; k: string }) {
  const url = useMemo(() => {
    const u = new URL(location.href);
    u.search = `?presenter=${code}.${k}`;
    u.hash = '';
    return u.href;
  }, [code, k]);
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0A2C5A', light: '#FFFFFF' } }).then(setSvg).catch(() => setSvg(''));
  }, [url]);
  return (
    <div class="remote-qr">
      <div class="qr" dangerouslySetInnerHTML={{ __html: svg }} />
      <div>
        <p><b>Scan with your own phone</b> to see the notes and move the slides from anywhere in the room.</p>
        <p style={{ fontSize: 14 }}>Only share this with staff. Anyone with it can move the slides.</p>
        <input class="field" readOnly value={url} onFocus={(e) => (e.target as HTMLInputElement).select()} aria-label="Presenter remote link" />
      </div>
    </div>
  );
}

function toggleFs() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } catch { /* not supported */ }
}
