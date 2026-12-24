import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { JudgeId } from '../models/contract';

/** `waiting`: the verdict lies under frost. `falling`: the hammer is on its way or has just struck. */
export type StrikePhase = 'waiting' | 'falling';

/** The view has to stand still this long before the first hammer. Whoever is still scrolling has not arrived. */
const settleMs = 250;
/** From one hammer to the next. */
const apartMs = 900;
/** One strike, from the first glimpse of the hammer to cold letters. The styles in strike.css keep within it. */
export const strikeMs = 1700;
/** Late fonts move the page. Wait for them, but not for ever. */
const fontsMs = 1000;
/** With these a visitor moves the view, so before the first hammer they are a way to get here. */
const scrollKeys = [' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
/** The tour bar covers this much of the bottom. What lies under it has not been seen. */
const coveredPx = 96;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function seen(list: HTMLElement | null): boolean {
  return [...(list?.querySelectorAll('[data-strike]') ?? [])].some((strike) => {
    const { top, bottom } = strike.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    return middle >= 0 && middle <= window.innerHeight - coveredPx;
  });
}

interface Options {
  list: RefObject<HTMLElement | null>;
  /** The judges who ruled, in the order of the page. */
  ruled: JudgeId[];
  running: boolean;
  skip: boolean;
  /** True while the page itself moves the view, so that this is not taken for the visitor's own scroll. */
  travelling: () => boolean;
}

/**
 * Lets one hammer fall for each ruling, once. The rulings of a finished trial wait until they are seen. In a running
 * trial those that are there already stay as they are, and each new one is struck when it arrives.
 */
export function useStrikes({ list, ruled, running, skip, travelling }: Options) {
  const [still] = useState(reducedMotion);
  const [open, setOpen] = useState(running || skip);
  const [struck, setStruck] = useState<Partial<Record<JudgeId, 'falling' | 'rest'>>>(
    () => (running || skip ? Object.fromEntries(ruled.map((id) => [id, 'rest'])) : {}),
  );
  const lastFall = useRef(-Infinity);

  const phaseOf = (id: JudgeId): StrikePhase | undefined => {
    const now = struck[id] ?? 'waiting';
    return still || now === 'rest' || !ruled.includes(id) ? undefined : now;
  };
  const active = ruled.filter(phaseOf).join(' ');
  const next = open ? ruled.find((id) => phaseOf(id) === 'waiting') : undefined;

  const rest = useCallback((ids: JudgeId[]) => {
    setStruck((now) => ({ ...now, ...Object.fromEntries(ids.map((id) => [id, 'rest'])) }));
  }, []);

  // Not seen yet: wait until a verdict is in view and the view stands still.
  useEffect(() => {
    if (open || !active) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ready = false;
    const look = () => {
      if (travelling()) arm();
      else if (!document.hidden && seen(list.current)) setOpen(true);
    };
    const arm = () => {
      clearTimeout(timer);
      if (ready) timer = setTimeout(look, settleMs);
    };
    let current = true;
    void Promise.race([document.fonts?.ready, wait(fontsMs)]).then(() => {
      ready = current;
      arm();
    });
    const moves = ['scroll', 'wheel', 'touchmove', 'resize'];
    for (const name of moves) window.addEventListener(name, arm, { passive: true });
    document.addEventListener('visibilitychange', arm);
    return () => {
      current = false;
      clearTimeout(timer);
      for (const name of moves) window.removeEventListener(name, arm);
      document.removeEventListener('visibilitychange', arm);
    };
  }, [open, active, list, travelling]);

  // One hammer after the other, also when several rulings arrive together.
  useEffect(() => {
    if (!next) return;
    const timer = setTimeout(() => {
      lastFall.current = performance.now();
      setStruck((now) => ({ ...now, [next]: 'falling' }));
    }, Math.max(0, lastFall.current + apartMs - performance.now()));
    return () => clearTimeout(timer);
  }, [next]);

  // Anything the visitor does ends it. Before it began, moving the view is how they get here, so only a click or another key counts.
  useEffect(() => {
    if (!active) return;
    const end = (event: Event) => {
      if (!open && (!seen(list.current) || (event instanceof KeyboardEvent && scrollKeys.includes(event.key)))) return;
      setOpen(true);
      rest(active.split(' ') as JudgeId[]);
    };
    const signs = ['keydown', 'click', ...(open ? ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'scroll'] : [])];
    for (const name of signs) window.addEventListener(name, end, { passive: true });
    return () => {
      for (const name of signs) window.removeEventListener(name, end);
    };
  }, [active, open, list, rest]);

  return { phaseOf, rest };
}
