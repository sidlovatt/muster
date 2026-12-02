// The unit's shared session library (online). Used by the builder and the host start screen.
import { useEffect, useState } from 'preact/hooks';
import { CloudUpload, Download, LogOut, Trash2 } from 'lucide-preact';
import type { Session } from '../types';
import * as live from '../live';

const PASS = 'muster-unit-key-v1';
const loadKey = () => { try { return localStorage.getItem(PASS) ?? ''; } catch { return ''; } };
const saveKey = (k: string) => { try { k ? localStorage.setItem(PASS, k) : localStorage.removeItem(PASS); } catch { /* blocked */ } };

export function SharedLib({ current, onOpen, openLabel }: { current?: Session; onOpen: (s: Session) => void; openLabel: string }) {
  const [key, setKey] = useState(loadKey);
  const [pass, setPass] = useState('');
  const [items, setItems] = useState<Record<string, live.Shared> | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState('');

  const fail = (e: unknown) => { console.warn(e); setMsg("Can't reach the shared library. Check the internet and try again."); };
  const refresh = async (k = key) => {
    if (!k) return;
    setBusy(true);
    try { setItems(await live.listLibrary(k)); setMsg(''); } catch (e) { fail(e); }
    setBusy(false);
  };
  useEffect(() => { refresh(); }, []);

  if (!live.hasFirebase) return <p class="slib-note">The shared library needs the internet service, which is not set up.</p>;

  if (!key) {
    return (
      <form class="slib" onSubmit={async (e) => {
        e.preventDefault();
        if (pass.trim().length < 8) { setMsg('Use at least 8 characters.'); return; }
        const k = await live.libraryKey(pass);
        saveKey(k); setKey(k); setPass('');
        refresh(k);
      }}>
        <label class="slib-pass">
          <span>Unit passcode</span>
          <input type="password" value={pass} autoComplete="off" onInput={(e) => setPass((e.target as HTMLInputElement).value)} />
        </label>
        <button class="slib-btn" type="submit">Open shared library</button>
        <p class="slib-note">Staff in your unit use the same passcode to share sessions between computers. Pick something hard to guess.</p>
        {msg && <p class="slib-msg">{msg}</p>}
      </form>
    );
  }

  const list = Object.entries(items ?? {}).sort((a, b) => b[1].savedAt - a[1].savedAt);
  return (
    <div class="slib">
      <div class="slib-line">
        {current && (
          <button class="slib-btn" disabled={busy} onClick={async () => {
            setBusy(true);
            try { await live.shareSession(key, current); await refresh(); setMsg(`Shared "${current.title}".`); } catch (e) { fail(e); setBusy(false); }
          }}><CloudUpload size={16} />Share this session</button>
        )}
        <button class="slib-btn ghost" onClick={() => { saveKey(''); setKey(''); setItems(null); setMsg(''); }}><LogOut size={16} />Forget passcode</button>
      </div>
      {items === null && !msg && <p class="slib-note">Loading...</p>}
      {items !== null && list.length === 0 && <p class="slib-note">Nothing shared yet.</p>}
      {list.map(([id, it]) => (
        <div class="slib-row" key={id}>
          <div class="t"><b>{it.title}</b><small>{it.steps} steps, shared {new Date(it.savedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</small></div>
          <button class="slib-btn" onClick={() => {
            try { onOpen(JSON.parse(it.json)); } catch { setMsg('That session could not be read.'); }
          }}><Download size={16} />{openLabel}</button>
          <button class={`slib-icon ${armed === id ? 'arm' : ''}`} title={armed === id ? 'Tap again to remove' : 'Remove from the shared library'} onClick={async () => {
            if (armed !== id) { setArmed(id); setTimeout(() => setArmed((a) => (a === id ? '' : a)), 3000); return; }
            setArmed('');
            try { await live.unshareSession(key, id); refresh(); } catch (e) { fail(e); }
          }}><Trash2 size={16} /></button>
        </div>
      ))}
      {msg && <p class="slib-msg">{msg}</p>}
    </div>
  );
}
