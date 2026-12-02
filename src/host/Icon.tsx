import icons from 'virtual:session-icons';

/** Lucide icon by kebab-case name, as used in session files. Only icons used by sessions are bundled. */
export function Icon({ name, size }: { name: string; size?: number }) {
  const C = (icons as Record<string, any>)[name] ?? (icons as Record<string, any>).circle;
  return <C size={size} strokeWidth={2} aria-hidden="true" />;
}

export function IconCircle({ name, small }: { name: string; small?: boolean }) {
  return <div class={`icon-circle ${small ? 'sm' : ''}`}><Icon name={name} /></div>;
}
