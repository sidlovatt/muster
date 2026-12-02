// Quiz answer shapes: triangle, diamond, circle, square. Colour is never the only cue.
export const SHAPE_NAMES = ['Triangle', 'Diamond', 'Circle', 'Square'];

export function Shape({ i, class: cls }: { i: number; class?: string }) {
  const fill = 'currentColor';
  return (
    <svg class={cls ?? 'shape'} viewBox="0 0 100 100" aria-hidden="true">
      {i === 0 && <polygon points="50,8 94,90 6,90" fill={fill} />}
      {i === 1 && <polygon points="50,4 96,50 50,96 4,50" fill={fill} />}
      {i === 2 && <circle cx="50" cy="50" r="44" fill={fill} />}
      {i === 3 && <rect x="10" y="10" width="80" height="80" rx="6" fill={fill} />}
    </svg>
  );
}
