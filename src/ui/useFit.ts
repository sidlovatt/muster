import { useLayoutEffect, useRef } from 'preact/hooks';

/**
 * Shrinks the --fs custom property (in cqw) on an element until its content fits,
 * so text never overflows the big screen. `deps` re-run the fit.
 */
export function useFit<T extends HTMLElement>(max: number, min: number, deps: unknown[]) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let fs = max;
    el.style.setProperty('--fs', `${fs}cqw`);
    let guard = 0;
    while (guard++ < 40 && fs > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      fs = Math.max(min, fs * 0.92);
      el.style.setProperty('--fs', `${fs}cqw`);
    }
  }, deps);
  return ref;
}
