import icons from 'virtual:session-icons';

// Extra icons can be added at runtime (the builder loads the full Lucide set this way).
const extra: Record<string, any> = {};
export const addIcons = (m: Record<string, any>) => Object.assign(extra, m);

/** Lucide icon by kebab-case name, as used in session files. Only icons used by sessions are bundled. */
export function Icon({ name, size }: { name: string; size?: number }) {
  const C = extra[name] ?? (icons as Record<string, any>)[name] ?? (icons as Record<string, any>).circle;
  return <C size={size} strokeWidth={2} aria-hidden="true" />;
}

export function IconCircle({ name, small }: { name: string; small?: boolean }) {
  return <div class={`icon-circle ${small ? 'sm' : ''}`}><Icon name={name} /></div>;
}
