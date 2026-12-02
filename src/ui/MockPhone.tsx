import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { AppStyle, Message } from '../types';

export const APP_LABEL: Record<AppStyle, string> = {
  sms: 'Messages', whatsapp: 'WhatsApp', snapchat: 'Snapchat', instagram: 'Instagram', tiktok: 'TikTok',
  discord: 'Discord', roblox: 'Roblox', fortnite: 'Fortnite', email: 'Email', teamapp: 'Stack TeamApp',
};
const styleOf = (app: AppStyle) =>
  app === 'email' ? 'style-email' : app === 'roblox' || app === 'fortnite' || app === 'discord' ? 'style-game' : 'style-chat';

const initialOf = (s: string) => (s.replace(/[^A-Za-z0-9]/g, '')[0] ?? '?').toUpperCase();

export interface SegProps {
  /** keys 's' (sender) or segment index as string */
  taps?: Record<string, boolean>;
  onTap?: (key: string) => void;
  heat?: Record<string, number>;
  found?: Set<string>; // revealed tags
}

/** A generic phone showing one message. Web addresses are plain text, never links. */
export function MockPhone({ message, seg, extraClass, fit }: { message: Message; seg?: SegProps; extraClass?: string; fit?: boolean }) {
  const m = message;
  const style = styleOf(m.app);
  const tappable = (text: string) => !!seg?.onTap && text.trim().length > 0;
  const segClass = (key: string, tag: string | undefined, text: string) => {
    const c = ['seg'];
    if (tappable(text)) c.push('tap');
    if (seg?.taps?.[key]) c.push('on');
    if (tag && seg?.found?.has(tag)) c.push('found');
    return c.join(' ');
  };
  const heatN = (key: string) => {
    const n = seg?.heat?.[key];
    return n ? <span class="heat-n">{n}</span> : null;
  };
  const tap = (key: string, text: string) => (tappable(text) ? () => seg!.onTap!(key) : undefined);

  const body = m.segments.map((s, i) => {
    const key = String(i);
    if (!s.text.trim()) return <span key={key}>{s.text}</span>;
    return (
      <span key={key} class={segClass(key, s.tag, s.text)} onClick={tap(key, s.text)} role={seg?.onTap ? 'button' : undefined}>
        {s.text}{heatN(key)}
      </span>
    );
  });

  const senderFound = m.senderTag && seg?.found?.has(m.senderTag);
  const senderTapOn = seg?.taps?.['s'];
  const senderClick = seg?.onTap ? () => seg.onTap!('s') : undefined;

  // Shrink the text until the whole message fits the screen.
  const screen = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sc = screen.current, b = bodyRef.current;
    if (!fit || !sc || !b) return;
    let f = 1;
    sc.style.fontSize = '1em';
    while (f > 0.5 && b.scrollHeight > b.clientHeight + 1) {
      f *= 0.94;
      sc.style.fontSize = `${f}em`;
    }
  });

  return (
    <div class={`phone ${style} ${extraClass ?? ''}`}>
      <div class="phone-screen" ref={screen}>
        <div class="phone-head">
          <div class="av">{initialOf(m.sender)}</div>
          <div class="who">
            <div
              class={`name ${senderFound ? 'sender-seg found' : ''} ${senderTapOn ? 'seg on' : ''} ${senderClick ? 'seg tap' : ''}`}
              onClick={senderClick}
              role={senderClick ? 'button' : undefined}
            >
              {m.sender}{heatN('s')}
            </div>
            {m.senderDetail && <div class="detail">{m.senderDetail}</div>}
          </div>
          <div class="app">{APP_LABEL[m.app] ?? m.app}</div>
        </div>
        <div class="phone-body" ref={bodyRef}>
          {m.time && <div class="phone-time">{m.time}</div>}
          {style === 'style-email' ? (
            <>
              {m.subject && <div class="email-subject">{m.subject}</div>}
              <div class="email-body">{body}</div>
            </>
          ) : (
            <div class="bubble">
              {style === 'style-game' && <span class="gname">{m.sender}:</span>}
              {body}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Phone frame for a chat that plays out line by line. */
export function ChatPhone({ app, name, initial, children }: { app: AppStyle; name: string; initial: string; children: ComponentChildren }) {
  return (
    <div class={`phone chat-phone ${styleOf(app)}`}>
      <div class="phone-screen">
        <div class="phone-head">
          <div class="av">{initial}</div>
          <div class="who"><div class="name">{name}</div></div>
          <div class="app">{APP_LABEL[app] ?? app}</div>
        </div>
        <div class="phone-body">{children}</div>
      </div>
    </div>
  );
}
