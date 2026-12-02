import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { icons as allIcons } from 'lucide-preact';
import { ArrowDown, ArrowUp, Braces, ChevronLeft, ChevronRight, Copy, Download, FolderOpen, Plus, Trash2, TriangleAlert, Check, Play, Presentation, X } from 'lucide-preact';
import { listDrafts, putDraft, removeDraft, DRAFT, type Draft } from '../drafts';
import type { Session, Step } from '../types';
import { sessions, positions } from '../session';
import { validateSession, estimateMinutes } from '../validate.js';
import { StepView, type Ctx } from '../host/Steps';
import { addIcons } from '../host/Icon';
import { SharedLib } from '../ui/SharedLib';
import { FIELDS, TYPE_LABEL, INTERACTIVE, SCORABLE, blankStep } from './fields';
import { Fields, Row } from './Form';
import LOGO from '../assets/logo-white.png';

const DRAFT_KEY = 'muster-builder-v1';
const DEMO_TEAMS = ['Nelson', 'Drake', 'Anson', 'Hawke'].map((name, i) => ({ id: `t${i + 1}`, name, adjust: 0 }));

const newSession = (): Session => ({
  format: 'muster-session/1',
  id: 'new-session',
  title: 'New session',
  description: '',
  author: 'PO (SCC) Lovatt',
  audience: 'Cadets 10-18',
  durationMinutes: 45,
  settings: { teams: true, strap: { label: 'WORRIED?', text: "Tell any volunteer about anything. You won't be in trouble." } },
  steps: [
    { ...blankStep('cover', 'cover'), title: 'New session', tagline: 'TS Cleopatra' } as Step,
    { ...blankStep('join', 'join'), title: 'Join in' } as Step,
  ],
});

function loadDraft(): Session | null {
  try { const s = localStorage.getItem(DRAFT_KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}

const SESSION_FIELDS = [
  { k: 'title', label: 'Title', kind: 'text' as const },
  { k: 'id', label: 'File name (kebab-case, no .json)', kind: 'text' as const },
  { k: 'description', label: 'Description', kind: 'textarea' as const, optional: true },
  { k: 'author', label: 'Author', kind: 'text' as const, optional: true },
  { k: 'audience', label: 'Audience', kind: 'text' as const, optional: true },
  { k: 'durationMinutes', label: 'Target length (minutes)', kind: 'number' as const, optional: true },
  { k: 'settings', label: 'Settings', kind: 'group' as const, fields: [
    { k: 'teams', label: 'Play in teams', kind: 'bool' as const },
    { k: 'strap', label: 'Message strap on every slide', kind: 'group' as const, optional: true, fields: [
      { k: 'label', label: 'Label (CAPS)', kind: 'text' as const },
      { k: 'text', label: 'Text', kind: 'text' as const },
    ] },
  ] },
];

export function BuilderApp() {
  const [session, setSession] = useState<Session>(() => loadDraft() ?? newSession());
  const [sel, setSel] = useState(-1); // -1 = session details
  const [posIdx, setPosIdx] = useState(0);
  const [raw, setRaw] = useState<string | null>(null);
  const [rawErr, setRawErr] = useState('');
  const [addType, setAddType] = useState<Step['type']>('content');
  const [flash, setFlash] = useState('');
  const [rev, setRev] = useState(0);
  const fileIn = useRef<HTMLInputElement>(null);
  const [lib, setLib] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(listDrafts);
  const savedId = useRef(session.id);
  const phone = useRef<HTMLIFrameElement>(null);
  const [phoneReady, setPhoneReady] = useState(0);
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.origin === location.origin && e.data?.type === 'muster-preview-ready') setPhoneReady((n) => n + 1); };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, []);

  // Full Lucide set for the preview (builder only).
  const iconsReady = useMemo(() => {
    const map: Record<string, any> = {};
    for (const [k, v] of Object.entries(allIcons)) map[k.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Za-z])([0-9])/g, '$1-$2').toLowerCase()] = v;
    addIcons(map);
    return true;
  }, []);

  // Keep the working copy, and file it in the drafts library under its id (the host lists drafts too).
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(session)); } catch { /* private mode */ }
    if (session.id) { putDraft(session, savedId.current); savedId.current = session.id; }
    setDrafts(listDrafts());
  }, [session]);
  useEffect(() => { setPosIdx(0); setRaw(null); setRawErr(''); }, [sel]);

  const edit = (s: Session) => { setSession(s); setRev((r) => r + 1); };
  const step = sel >= 0 ? session.steps[sel] : null;
  const setStep = (st: Step) => edit({ ...session, steps: session.steps.map((x, i) => (i === sel ? st : x)) });

  const errors = useMemo(() => validateSession(session), [session]);
  const minutes = useMemo(() => session.steps.reduce((t, st) => t + estimateMinutes(st), 0), [session]);
  const say = (m: string) => { setFlash(m); setTimeout(() => setFlash(''), 2500); };

  const uniqueId = (base: string) => {
    const ids = new Set(session.steps.map((s) => s.id));
    let n = 1, id = base;
    while (ids.has(id)) id = `${base}-${++n}`;
    return id;
  };
  const addStep = () => {
    // 'wall' is a submit step set up as an open text wall: everyone posts, no voting
    const wall = (addType as string) === 'wall';
    const st = wall
      ? { ...blankStep('submit', uniqueId('wall')), title: 'Open text wall', prompt: 'Share your thoughts', perTeam: false, votePoints: 0, seconds: 120, maxLength: 140, notes: 'OPEN TEXT WALL\n' } as Step
      : blankStep(addType, uniqueId(addType));
    const at = sel < 0 ? session.steps.length : sel + 1;
    edit({ ...session, steps: [...session.steps.slice(0, at), st, ...session.steps.slice(at)] });
    setSel(at);
  };
  const moveStep = (d: number) => {
    const j = sel + d;
    if (sel < 0 || j < 0 || j >= session.steps.length) return;
    const a = [...session.steps];
    [a[sel], a[j]] = [a[j], a[sel]];
    edit({ ...session, steps: a });
    setSel(j);
  };
  const dupStep = () => {
    if (!step) return;
    const c = { ...structuredClone(step), id: uniqueId(step.id) };
    edit({ ...session, steps: [...session.steps.slice(0, sel + 1), c, ...session.steps.slice(sel + 1)] });
    setSel(sel + 1);
  };
  const delStep = () => {
    if (!step || !confirmDelete(step)) return;
    edit({ ...session, steps: session.steps.filter((_, i) => i !== sel) });
    setSel(Math.min(sel, session.steps.length - 2));
  };
  const confirmDelete = (st: Step) => window.confirm(`Delete "${st.title}"?`);

  const json = () => JSON.stringify(session, null, 2) + '\n';
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
    a.download = `${session.id || 'session'}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(json()); say('Copied'); } catch { say('Copy failed. Use Download instead.'); }
  };
  const openSession = (s: Session) => { savedId.current = s.id; edit(structuredClone(s)); setSel(-1); setLib(false); };
  const openBuilt = (s: Session) => {
    if (drafts[s.id] && !window.confirm(`You already have a draft of "${s.title}". Replace it with the built version?`)) return;
    openSession(s);
  };
  const startNew = () => {
    const s = newSession();
    let id = s.id, n = 1;
    while (drafts[id]) id = `${s.id}-${++n}`;
    openSession({ ...s, id });
  };
  const delDraft = (id: string) => {
    if (!window.confirm('Delete this draft from this browser? This cannot be undone.')) return;
    removeDraft(id);
    setDrafts(listDrafts());
    if (id === session.id) { const left = Object.values(listDrafts()); if (left.length) openSession(left[0].session); else startNew(); }
  };
  const runUrl = (sid: string) => `../host/?session=${encodeURIComponent(sid)}`;
  const onFile = async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (s.format !== 'muster-session/1' || !Array.isArray(s.steps)) throw new Error('not a Muster session');
      openSession(s); say(`Opened ${f.name}`);
    } catch (err: any) { say(`Could not open: ${err.message}`); }
    (e.target as HTMLInputElement).value = '';
  };

  // Preview
  const pos = step ? positions(step, DEMO_TEAMS.length) : [];
  const p = pos[Math.min(posIdx, pos.length - 1)] ?? { item: 0, phase: 'open', sub: 0 };
  const now = Date.now();
  const ctx: Ctx | null = step ? {
    step, pos: p, online: false, code: '0000', joinUrl: 'https://sidlovatt.github.io/muster/?code=0000',
    players: {}, teams: session.settings?.teams ? DEMO_TEAMS : [],
    teamScores: session.settings?.teams ? DEMO_TEAMS.map((team) => ({ team, score: 0, players: 0 })) : [],
    scores: {}, responses: {}, submissions: {}, openedAt: now, now,
    adjust: () => {}, hide: () => {}, vote: () => {}, qaSet: () => {}, removePlayer: () => {},
  } : null;

  useEffect(() => {
    if (!step) return;
    phone.current?.contentWindow?.postMessage({ type: 'muster-preview', session, step: sel, item: p.item, phase: p.phase, sub: p.sub, rev }, location.origin);
  });

  const stepErrors = (i: number) => errors.filter((e) => e.startsWith(`step ${i + 1} (`));
  const strap = session.settings?.strap;

  return (
    <div class="b-app">
      <header class="b-top">
        <img src={LOGO} alt="Sea Cadets" class="b-logo" />
        <h1>Muster builder</h1>
        <button class="b-btn ghost" onClick={() => { setDrafts(listDrafts()); setLib(true); }}><FolderOpen size={18} />Sessions</button>
        <input type="file" accept=".json,application/json" ref={fileIn} onChange={onFile} hidden />
        <span class="grow" />
        {flash && <span class="b-flash">{flash}</span>}
        <a class="b-btn ghost" href="../host/"><Presentation size={18} />Open Muster</a>
        <a class="b-btn ghost" href={runUrl(DRAFT + session.id)} target="_blank" rel="noopener"><Play size={18} />Run on big screen</a>
        <button class="b-btn ghost" onClick={copy}><Copy size={18} />Copy JSON</button>
        <button class="b-btn" onClick={download}><Download size={18} />Download {session.id}.json</button>
      </header>

      <aside class="b-side">
        <button class={`b-step ${sel === -1 ? 'on' : ''}`} onClick={() => setSel(-1)}>
          <span class="n">S</span><span class="t"><b>{session.title || 'Session'}</b><small>Session details</small></span>
        </button>
        {session.steps.map((st, i) => (
          <button key={st.id + i} class={`b-step ${sel === i ? 'on' : ''}`} onClick={() => setSel(i)}>
            <span class="n">{i + 1}</span>
            <span class="t"><b>{st.title || 'Untitled'}</b><small>{TYPE_LABEL[st.type] ?? st.type}{INTERACTIVE.includes(st.type) ? ', phones' : ''}</small></span>
            {stepErrors(i).length > 0 && <TriangleAlert size={16} class="warn" aria-label="Has problems" />}
          </button>
        ))}
        <div class="b-addstep">
          <select value={addType} onChange={(e) => setAddType((e.target as HTMLSelectElement).value as Step['type'])} aria-label="Step type">
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            <option value="wall">Open text wall</option>
          </select>
          <button class="b-btn" onClick={addStep}><Plus size={18} />Add step</button>
        </div>
        <div class={`b-time ${session.durationMinutes && minutes > session.durationMinutes * 1.1 ? 'over' : ''}`}>
          About {Math.round(minutes)} minutes{session.durationMinutes ? ` (target ${session.durationMinutes})` : ''}
        </div>
      </aside>

      <main class="b-form">
        {step ? (
          <>
            <div class="b-form-head">
              <h2>{sel + 1}. {TYPE_LABEL[step.type]}</h2>
              <span class="b-tools">
                <button title="Move up" onClick={() => moveStep(-1)} disabled={sel === 0}><ArrowUp size={18} /></button>
                <button title="Move down" onClick={() => moveStep(1)} disabled={sel === session.steps.length - 1}><ArrowDown size={18} /></button>
                <button title="Duplicate" onClick={dupStep}><Copy size={18} /></button>
                <button title="Edit as JSON" onClick={() => setRaw(raw === null ? JSON.stringify(step, null, 2) : null)}><Braces size={18} /></button>
                <button title="Delete" onClick={delStep}><Trash2 size={18} /></button>
              </span>
            </div>
            {stepErrors(sel).length > 0 && <ul class="b-errs">{stepErrors(sel).map((e) => <li key={e}>{e.replace(/^step \d+ \([^)]*\)(: )?/, '')}</li>)}</ul>}
            {raw !== null ? (
              <div class="b-row">
                <span class="b-lbl">Step as JSON</span>
                <textarea class="b-raw" value={raw} onInput={(e) => setRaw((e.target as HTMLTextAreaElement).value)} />
                {rawErr && <span class="b-err">{rawErr}</span>}
                <div class="b-line">
                  <button class="b-btn" onClick={() => { try { setStep(JSON.parse(raw)); setRaw(null); setRawErr(''); } catch (e: any) { setRawErr(e.message); } }}><Check size={18} />Apply</button>
                  <button class="b-btn ghost" onClick={() => { setRaw(null); setRawErr(''); }}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div class="b-card">
                  <Fields step={step} value={step} onChange={(x) => setStep(x as Step)} fields={[
                    { k: 'title', label: 'Title', kind: 'text' },
                    { k: 'subtitle', label: 'Subtitle', kind: 'text', optional: true },
                    { k: 'id', label: 'Step id (kebab-case)', kind: 'text' },
                    ...(SCORABLE.includes(step.type)
                      ? [{ k: 'scored', label: 'Scored (adds to player and team scores)', kind: 'bool' as const }] : []),
                  ]} />
                </div>
                {FIELDS[step.type]?.length > 0 && (
                  <div class="b-card"><Fields step={step} value={step} onChange={(x) => setStep(x as Step)} fields={FIELDS[step.type]} /></div>
                )}
                <div class="b-card">
                  <Row label="Presenter notes" help='First line is the step name in CAPS. Then what to do and "Say:" lines.'>
                    <textarea rows={8} value={step.notes} onInput={(e) => setStep({ ...step, notes: (e.target as HTMLTextAreaElement).value })} />
                  </Row>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div class="b-form-head"><h2>Session details</h2></div>
            <div class="b-card"><Fields value={session} onChange={(x) => edit(x as Session)} fields={SESSION_FIELDS} /></div>
            <div class="b-card b-howto">
              <h3>Getting it into Muster</h3>
              <p>Your work saves in this browser as a draft as you go. Drafts show in Muster's session list on this computer, marked Draft. Run on big screen opens it there, and it works with phones too.</p>
              <p>To make it permanent on every computer, download the .json file, put it in the <b>sessions</b> folder of the Muster repo and push to main. Or give the file to Claude and say "add this session to Muster".</p>
            </div>
            <div class="b-card">
              <h3>{errors.length ? `${errors.length} problem${errors.length === 1 ? '' : 's'} to fix` : 'No problems found'}</h3>
              {errors.length > 0 && (
                <ul class="b-errs">
                  {errors.map((e) => {
                    const m = e.match(/^step (\d+) /);
                    return <li key={e}>{m ? <a href="#" onClick={(ev) => { ev.preventDefault(); setSel(Number(m[1]) - 1); }}>{e}</a> : e}</li>;
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </main>

      <section class="b-preview">
        {ctx && step ? (
          <>
            <div class="b-pv-head">
              <span>Preview, no phones</span>
              <span class="b-tools">
                <button title="Previous click" disabled={posIdx === 0} onClick={() => setPosIdx(posIdx - 1)}><ChevronLeft size={18} /></button>
                <span>Click {Math.min(posIdx, pos.length - 1) + 1} of {pos.length}</span>
                <button title="Next click" disabled={posIdx >= pos.length - 1} onClick={() => setPosIdx(posIdx + 1)}><ChevronRight size={18} /></button>
              </span>
            </div>
            <div class="b-stage-wrap">
              <div class="stage">
                <StepView ctx={ctx} key={`${rev}-${posIdx}-${iconsReady}`} />
                <img class="logo" src={LOGO} alt="" />
                {strap && <div class="strap"><b>{strap.label}</b><span>{strap.text}</span></div>}
              </div>
            </div>
            <div class="b-pv-row">
              <div class="b-phone-wrap">
                <div class="b-pv-label">Phone</div>
                <div class="b-phone"><iframe ref={phone} src="../?preview" title="Phone preview" /></div>
              </div>
              <div class="b-pv-side">
                <pre class="b-notes">{step.notes}</pre>
                {INTERACTIVE.includes(step.type) && <p class="b-help">You can tap the phone to try it. Counts, heat maps and scores only fill in during a real game: Run on big screen, then Start with phones.</p>}
              </div>
            </div>
          </>
        ) : (
          <div class="b-empty">
            <h3>{session.title}</h3>
            <p>{session.steps.length} steps, about {Math.round(minutes)} minutes.</p>
            <p>Pick a step on the left to edit it and see it here.</p>
          </div>
        )}
      </section>
      {lib && (
        <div class="b-lib" onClick={() => setLib(false)}>
          <div class="b-lib-card" onClick={(e) => e.stopPropagation()}>
            <div class="b-form-head"><h2>Sessions</h2><span class="b-tools"><button title="Close" onClick={() => setLib(false)}><X size={18} /></button></span></div>
            <div class="b-line">
              <button class="b-btn" onClick={startNew}><Plus size={18} />New session</button>
              <button class="b-btn ghost" onClick={() => fileIn.current?.click()}><FolderOpen size={18} />Open a .json file</button>
            </div>
            <h3>Your drafts (saved in this browser)</h3>
            {Object.values(drafts).length === 0 && <p>None yet.</p>}
            {Object.values(drafts).sort((a, b) => b.savedAt - a.savedAt).map((d) => (
              <div class={`b-lib-row ${d.session.id === session.id ? 'on' : ''}`} key={d.session.id}>
                <div class="t"><b>{d.session.title || d.session.id}</b><small>{d.session.steps?.length ?? 0} steps, saved {new Date(d.savedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}{d.session.id === session.id ? ', open now' : ''}</small></div>
                <button class="b-btn" onClick={() => openSession(d.session)}>Edit</button>
                <a class="b-btn ghost" href={runUrl(DRAFT + d.session.id)} target="_blank" rel="noopener"><Play size={16} />Run</a>
                <span class="b-tools"><button title="Delete draft" onClick={() => delDraft(d.session.id)}><Trash2 size={16} /></button></span>
              </div>
            ))}
            <h3>Shared with your unit (online)</h3>
            <SharedLib current={session} openLabel="Edit" onOpen={(x) => openSession(x)} />
            <h3>Built into Muster</h3>
            {sessions.map((s) => (
              <div class="b-lib-row" key={s.id}>
                <div class="t"><b>{s.title}</b><small>{s.steps.length} steps, sessions/{s.id}.json</small></div>
                <button class="b-btn" onClick={() => openBuilt(s)}>Edit a copy</button>
                <a class="b-btn ghost" href={runUrl(s.id)} target="_blank" rel="noopener"><Play size={16} />Run</a>
                <span class="b-tools" />
              </div>
            ))}
            <p class="b-help">Drafts run on the big screen of this computer, with or without phones. Phones get the draft from the game. To use a session on another computer, share it with your unit. To build it into Muster for good, download it and add it to the sessions folder.</p>
          </div>
        </div>
      )}
    </div>
  );
}
