// Generic form controls driven by fields.ts.
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-preact';
import type { Field } from './fields';
import { APPS } from '../validate.js';
import { assetUrl } from '../session';

type Obj = Record<string, any>;
const put = (o: Obj, k: string, v: any) => {
  const n = { ...o };
  if (v === undefined) delete n[k]; else n[k] = v;
  return n;
};
const move = <T,>(a: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= a.length) return a;
  const n = [...a];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
};

/** One labelled field. `wrap` uses a <label> (single input); complex fields use a div. */
export function Row({ label, help, children, wrap = true }: { label: string; help?: string; children: ComponentChildren; wrap?: boolean }) {
  const inner = (
    <>
      <span class="b-lbl">{label}</span>
      {children}
      {help && <span class="b-help">{help}</span>}
    </>
  );
  return wrap ? <label class="b-row">{inner}</label> : <div class="b-row">{inner}</div>;
}

function ListTools({ i, n, onMove, onDup, onDel }: { i: number; n: number; onMove: (d: number) => void; onDup?: () => void; onDel: () => void }) {
  return (
    <span class="b-tools">
      <button type="button" title="Move up" disabled={i === 0} onClick={() => onMove(-1)}><ArrowUp size={16} /></button>
      <button type="button" title="Move down" disabled={i === n - 1} onClick={() => onMove(1)}><ArrowDown size={16} /></button>
      {onDup && <button type="button" title="Duplicate" onClick={onDup}><Copy size={16} /></button>}
      <button type="button" title="Delete" onClick={onDel}><Trash2 size={16} /></button>
    </span>
  );
}

function Strings({ value, onChange, item }: { value: string[]; onChange: (v: string[]) => void; item: string }) {
  const v = value ?? [];
  return (
    <div class="b-strings">
      {v.map((s, i) => (
        <div class="b-line" key={i}>
          <input value={s} onInput={(e) => onChange(v.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)))} />
          <ListTools i={i} n={v.length} onMove={(d) => onChange(move(v, i, d))} onDel={() => onChange(v.filter((_, j) => j !== i))} />
        </div>
      ))}
      <button type="button" class="b-add" onClick={() => onChange([...v, ''])}><Plus size={16} />Add {item}</button>
    </div>
  );
}

/** A mock phone message. Parts are joined with a space when saved. */
function MessageEditor({ value, onChange, tags }: { value: Obj; onChange: (v: Obj) => void; tags?: string[] }) {
  const m = value ?? {};
  const parts: Obj[] = (m.segments ?? []).filter((s: Obj) => s.text?.trim());
  const setParts = (p: Obj[]) => onChange({ ...m, segments: p.flatMap((s, i) => (i < p.length - 1 ? [s, { text: ' ' }] : [s])) });
  const txt = (k: string, label: string, optional = true) => (
    <Row label={label}>
      <input value={m[k] ?? ''} onInput={(e) => { const x = (e.target as HTMLInputElement).value; onChange(put(m, k, x || (optional ? undefined : ''))); }} />
    </Row>
  );
  return (
    <div class="b-msg">
      <div class="b-grid2">
        <Row label="App style">
          <select value={m.app} onChange={(e) => onChange({ ...m, app: (e.target as HTMLSelectElement).value })}>
            {APPS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </Row>
        {txt('time', 'Time')}
        {txt('sender', 'Sender', false)}
        {txt('senderDetail', 'Under the sender (number, address)')}
      </div>
      {m.app === 'email' && txt('subject', 'Email subject')}
      {tags && (
        <Row wrap={false} label="Sender is a warning sign" help="Players can tap the sender name.">
          <select value={m.senderTag ?? ''} onChange={(e) => onChange(put(m, 'senderTag', (e.target as HTMLSelectElement).value || undefined))}>
            <option value="">No, it's fine</option>
            {tags.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Row>
      )}
      <div class="b-lbl">Message parts {tags ? '(each part is one tap target)' : ''}</div>
      {parts.map((p, i) => (
        <div class="b-part" key={i}>
          <textarea rows={2} value={p.text} onInput={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, text: (e.target as HTMLTextAreaElement).value } : x)))} />
          <div class="b-part-side">
            {tags && (
              <select value={p.tag ?? ''} onChange={(e) => setParts(parts.map((x, j) => (j === i ? put(x, 'tag', (e.target as HTMLSelectElement).value || undefined) : x)))}>
                <option value="">Decoy (fine)</option>
                {tags.map((t) => <option key={t}>{t}</option>)}
              </select>
            )}
            <ListTools i={i} n={parts.length} onMove={(d) => setParts(move(parts, i, d))} onDel={() => setParts(parts.filter((_, j) => j !== i))} />
          </div>
        </div>
      ))}
      <button type="button" class="b-add" onClick={() => setParts([...parts, { text: '' }])}><Plus size={16} />Add part</button>
    </div>
  );
}

let radioGroup = 0;
function QuizOptions({ value, onChange }: { value: Obj; onChange: (v: Obj) => void }) {
  const opts: string[] = value.options ?? [];
  const name = useMemo(() => `correct-${++radioGroup}`, []);
  return (
    <div class="b-strings">
      {opts.map((o, i) => (
        <div class="b-line" key={i}>
          <input type="radio" name={name} checked={value.correct === i} title="Correct answer" onChange={() => onChange({ ...value, correct: i })} />
          <input value={o} onInput={(e) => onChange({ ...value, options: opts.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)) })} />
        </div>
      ))}
      <div class="b-line">
        <button type="button" class="b-add" onClick={() => onChange({ ...value, options: ['True', 'False'], correct: Math.min(value.correct ?? 0, 1) })}>True or False</button>
        <button type="button" class="b-add" onClick={() => onChange({ ...value, options: [...opts, '', '', '', ''].slice(0, 4) })}>4 options</button>
      </div>
      <span class="b-help">Tick the correct answer. Keep it even: 2 or 4 options.</span>
    </div>
  );
}

function Script({ value, onChange }: { value: Obj[]; onChange: (v: Obj[]) => void }) {
  const v = value ?? [];
  const set = (i: number, x: Obj) => onChange(v.map((y, j) => (j === i ? x : y)));
  return (
    <div class="b-list">
      {v.map((l, i) => {
        const kind = l.vote ? 'vote' : l.from;
        return (
          <div class="b-item" key={i}>
            <div class="b-item-head">
              <select value={kind} onChange={(e) => {
                const k = (e.target as HTMLSelectElement).value;
                set(i, k === 'vote' ? { vote: { question: 'What should you do?', options: ['Option A', 'Option B'], best: 0, why: '' } } : { from: k, text: l.text ?? '' });
              }}>
                <option value="them">Them</option><option value="you">You</option><option value="vote">Room vote</option>
              </select>
              <ListTools i={i} n={v.length} onMove={(d) => onChange(move(v, i, d))} onDup={() => onChange([...v.slice(0, i + 1), structuredClone(l), ...v.slice(i + 1)])} onDel={() => onChange(v.filter((_, j) => j !== i))} />
            </div>
            {l.vote ? (
              <Fields value={l.vote} onChange={(x) => set(i, { vote: x })} fields={[
                { k: 'question', label: 'Question', kind: 'text' },
                { k: 'options', label: 'Options', kind: 'strings', item: 'option' },
                { k: 'best', label: 'Best option (1 = first)', kind: 'number' },
                { k: 'why', label: 'Why', kind: 'textarea' },
                { k: 'seconds', label: 'Seconds to vote', kind: 'number', optional: true, help: 'With phones. Default 20. 0 for no limit.' },
              ]} />
            ) : (
              <Fields value={l} onChange={(x) => set(i, x)} fields={[
                { k: 'text', label: 'Text', kind: 'textarea' },
                { k: 'flag', label: 'Red flag reason (leave empty if fine)', kind: 'text', optional: true },
              ]} />
            )}
          </div>
        );
      })}
      <button type="button" class="b-add" onClick={() => onChange([...v, { from: 'them', text: '' }])}><Plus size={16} />Add line</button>
    </div>
  );
}

export function Fields({ fields, value, onChange, step }: { fields: Field[]; value: Obj; onChange: (v: Obj) => void; step?: Obj }) {
  const o = value ?? {};
  return (
    <>
      {fields.map((f) => {
        const v = o[f.k];
        const set = (x: any) => onChange(put(o, f.k, x));
        switch (f.kind) {
          case 'text': case 'icon':
            return <Row key={f.k} label={f.label} help={f.help}><input value={v ?? ''} onInput={(e) => { const x = (e.target as HTMLInputElement).value; set(x || ('optional' in f && f.optional ? undefined : '')); }} /></Row>;
          case 'textarea':
            return <Row key={f.k} label={f.label} help={f.help}><textarea rows={3} value={v ?? ''} onInput={(e) => { const x = (e.target as HTMLTextAreaElement).value; set(x || (f.optional ? undefined : '')); }} /></Row>;
          case 'number':
            // 'best' in votes is stored from 0 but shown from 1
            if (f.k === 'best') return <Row key={f.k} label={f.label}><input type="number" min={1} value={(v ?? 0) + 1} onInput={(e) => set(Math.max(0, Number((e.target as HTMLInputElement).value) - 1))} /></Row>;
            return <Row key={f.k} label={f.label} help={f.help}><input type="number" value={v ?? ''} onInput={(e) => { const x = (e.target as HTMLInputElement).value; set(x === '' ? undefined : Number(x)); }} /></Row>;
          case 'bool':
            return <label key={f.k} class="b-check"><input type="checkbox" checked={!!v} onChange={(e) => set((e.target as HTMLInputElement).checked || undefined)} />{f.label}</label>;
          case 'select':
            return (
              <Row key={f.k} label={f.label} help={f.help}>
                <select value={v ?? ''} onChange={(e) => set((e.target as HTMLSelectElement).value || undefined)}>
                  {f.optional && <option value="">None</option>}
                  {f.options.map((x) => <option key={x}>{x}</option>)}
                </select>
              </Row>
            );
          case 'strings':
            return <Row wrap={false} key={f.k} label={f.label} help={f.help}><Strings value={v} onChange={set} item={f.item ?? 'line'} /></Row>;
          case 'group':
            if (f.optional && !v) return <label key={f.k} class="b-check"><input type="checkbox" checked={false} onChange={() => set({})} />{f.label}</label>;
            return (
              <fieldset key={f.k} class="b-group">
                <legend>{f.optional ? <label class="b-check"><input type="checkbox" checked onChange={() => set(undefined)} />{f.label}</label> : f.label}</legend>
                <Fields fields={f.fields} value={v} onChange={set} step={step} />
              </fieldset>
            );
          case 'list': {
            const a: Obj[] = v ?? [];
            return (
              <div key={f.k} class="b-row">
                <span class="b-lbl">{f.label} ({a.length})</span>
                {f.help && <span class="b-help">{f.help}</span>}
                <div class="b-list">
                  {a.map((it, i) => (
                    <div class="b-item" key={i}>
                      <div class="b-item-head">
                        <b>{f.item[0].toUpperCase() + f.item.slice(1)} {i + 1}</b>
                        <ListTools i={i} n={a.length} onMove={(d) => set(move(a, i, d))} onDup={() => set([...a.slice(0, i + 1), structuredClone(it), ...a.slice(i + 1)])} onDel={() => set(a.filter((_, j) => j !== i))} />
                      </div>
                      <Fields fields={f.fields} value={it} onChange={(x) => set(a.map((y, j) => (j === i ? x : y)))} step={step} />
                    </div>
                  ))}
                  <button type="button" class="b-add" onClick={() => set([...a, f.blank()])}><Plus size={16} />Add {f.item}</button>
                </div>
              </div>
            );
          }
          case 'message':
            return <Row wrap={false} key={f.k} label={f.label} help={f.help}><MessageEditor value={v} onChange={set} tags={f.tags ? (step?.tags ?? []) : undefined} /></Row>;
          case 'options':
            return <Row wrap={false} key={f.k} label={f.label}><QuizOptions value={o} onChange={onChange} /></Row>;
          case 'explanations': {
            const tags: string[] = step?.tags ?? [];
            return (
              <Row wrap={false} key={f.k} label={f.label} help={f.help}>
                <div class="b-strings">
                  {tags.map((t) => (
                    <Row key={t} label={t}><textarea rows={2} value={v?.[t] ?? ''} onInput={(e) => set({ ...(v ?? {}), [t]: (e.target as HTMLTextAreaElement).value })} /></Row>
                  ))}
                </div>
              </Row>
            );
          }
          case 'image':
            return <Row wrap={false} key={f.k} label={f.label} help={f.help}><ImagePick value={v} onChange={(x) => set(x ?? ('optional' in f && f.optional ? undefined : { src: '', alt: '' }))} /></Row>;
          case 'target':
            return <Row wrap={false} key={f.k} label={f.label} help={f.help}><TargetPick image={o.image} value={v} onChange={set} /></Row>;
          case 'script':
            return <Row wrap={false} key={f.k} label={f.label} help={f.help}><Script value={v} onChange={set} /></Row>;
        }
      })}
    </>
  );
}

/** Shrinks a picked image to at most 1024px and returns a JPEG data URL. */
function shrink(file: File): Promise<string> {
  return new Promise((ok, bad) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => bad(new Error('Could not read that picture'));
    img.src = URL.createObjectURL(file);
  });
}

function ImagePick({ value, onChange }: { value?: { src: string; alt: string }; onChange: (v: { src: string; alt: string } | undefined) => void }) {
  const v = value ?? { src: '', alt: '' };
  const isData = v.src.startsWith('data:');
  return (
    <div class="b-image">
      {v.src && <img class="b-thumb" src={assetUrl(v.src)} alt="" />}
      <div class="b-image-fields">
        <label class="b-btn ghost b-file">
          <Plus size={16} />{v.src ? 'Change picture' : 'Upload picture'}
          <input type="file" accept="image/*" onChange={async (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) onChange({ ...v, src: await shrink(file) });
          }} />
        </label>
        <input placeholder="Or a file path, for example images/map.jpg" value={isData ? '' : v.src} onInput={(e) => onChange({ ...v, src: (e.target as HTMLInputElement).value })} aria-label="Picture path" />
        <input placeholder="Describe the picture (for screen readers)" value={v.alt} onInput={(e) => onChange({ ...v, alt: (e.target as HTMLInputElement).value })} aria-label="Picture description" />
        {isData && <span class="b-help">Uploaded pictures are saved inside the session. For a built session, put the file in public/images instead.</span>}
        {v.src && <button type="button" class="b-btn ghost" onClick={() => onChange(undefined)}><Trash2 size={16} />Remove picture</button>}
      </div>
    </div>
  );
}

function TargetPick({ image, value, onChange }: { image?: { src: string }; value?: { x: number; y: number; r: number }; onChange: (v: any) => void }) {
  if (!image?.src) return <span class="b-help">Add a picture first.</span>;
  const r = value?.r ?? 8;
  return (
    <div class="b-target">
      <div class="b-target-img" onClick={(e) => {
        const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
        onChange({ x: Math.round(((e.clientX - b.left) / b.width) * 1000) / 10, y: Math.round(((e.clientY - b.top) / b.height) * 1000) / 10, r });
      }}>
        <img src={assetUrl(image.src)} alt="" draggable={false} />
        {value && <span class="b-target-ring" style={{ left: `${value.x}%`, top: `${value.y}%`, width: `${r * 2}%` }} />}
      </div>
      {value && (
        <div class="b-line">
          <label class="b-row">
            <span class="b-lbl">Size of the right area (% of picture width)</span>
            <input type="number" min={1} max={50} value={r} onInput={(e) => onChange({ ...value, r: Number((e.target as HTMLInputElement).value) || 8 })} />
          </label>
          <button type="button" class="b-btn ghost" onClick={() => onChange(undefined)}><Trash2 size={16} />Clear spot</button>
        </div>
      )}
    </div>
  );
}
