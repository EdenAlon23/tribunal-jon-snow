import { useCallback, useEffect, useRef, useState } from 'react';
import hammer from '../art/hammer.webp';
import type { Strikes } from '../components/Verdicts';
import type { JudgeId, RulingSlot } from '../models/contract';

/** The view has to stand still this long before a hammer. Whoever is still scrolling has not arrived. */
const settleMs = 250;
/** From one hammer to the next. */
const apartMs = 900;
/** Late fonts move the page, and a strike without its picture is none. The first hammer waits for both, but not for ever. */
const waitMs = 1000;

/** With these a visitor moves the view, so while nothing falls they are a way to get to a verdict. */
const scrollKeys = [' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];

/** The bar of the tour covers the bottom of the window. What lies under it is not seen. */
const lowerEdge = () => document.querySelector('.guide-bar')?.getBoundingClientRect().top ?? window.innerHeight;

function verdictInView(id: JudgeId): boolean {
  const box = document.querySelector(`[data-verdict-of="${id}"] .verdict`)?.getBoundingClientRect();
  const middle = box && (box.top + box.bottom) / 2;
  return middle !== undefined && middle >= 0 && middle <= lowerEdge();
}

function inView(selector: string): boolean {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box !== undefined && box.bottom > 0 && box.top < lowerEdge();
}

/**
 * Lets one hammer fall for each ruling, once, when the place of its verdict is seen. Until then the verdict, and the
 * judge's own words that would give it away, are kept from the eye. What is there when a running trial is opened, or
 * when the address leads further down the page (`skip`), stays as it is.
 */
export function useStrikes(slots: RulingSlot[], { running, skip = false }: { running: boolean; skip?: boolean }): Strikes {
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ruled = slots.filter((slot) => slot.ruling).map((slot) => slot.agentId);
  const [struck, setStruck] = useState<Partial<Record<JudgeId, 'falling' | 'rest'>>>(
    () => (running || skip ? Object.fromEntries(ruled.map((id) => [id, 'rest'])) : {}),
  );
  const lastFall = useRef(-Infinity);
  /** Whether the visitor was the last to move the view. The tour moves it too, and passes verdicts on its way. */
  const byHand = useRef(false);
  const picture = useRef<HTMLImageElement | null>(null);

  const phaseOf: Strikes['phaseOf'] = (id) => {
    const now = struck[id] ?? 'waiting';
    return still || now === 'rest' || !ruled.includes(id) ? undefined : now;
  };
  const show = useCallback((ids: JudgeId[]) => {
    if (ids.length > 0) setStruck((now) => ({ ...now, ...Object.fromEntries(ids.map((id) => [id, 'rest'])) }));
  }, []);

  // As text, so that the effects run again only when something changed.
  const waiting = ruled.filter((id) => phaseOf(id) === 'waiting').join(' ');
  const falling = ruled.filter((id) => phaseOf(id) === 'falling').join(' ');

  // Strikes the first waiting verdict in view, and looks again and again until none waits.
  useEffect(() => {
    if (!waiting) return;
    const ids = waiting.split(' ') as JudgeId[];
    const since = performance.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!picture.current) {
      picture.current = new Image();
      picture.current.src = hammer; // the same file that strike.css shows, so it is fetched once
    }
    // `complete` is true for a picture that failed, too. Then nothing is worth waiting for.
    const pending = () => lastFall.current === -Infinity && performance.now() - since < waitMs
      && (document.fonts?.status === 'loading' || picture.current?.complete === false);
    // Nobody may face an empty place: words that are looked at while their verdict is out of view are simply shown.
    const showReadOnes = (words: string) => show(ids.filter((id) => !verdictInView(id) && inView(`[${words}="${id}"]`)));
    const look = () => {
      arm();
      if (document.hidden || pending()) return;
      showReadOnes('data-principle-of');
      showReadOnes('data-reasons-of');
      showReadOnes('data-line-of');
      const next = ids.find(verdictInView);
      if (!next) return;
      lastFall.current = performance.now();
      setStruck((now) => ({ ...now, [next]: 'falling' }));
    };
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(look, Math.max(settleMs, lastFall.current + apartMs - performance.now()));
    };
    // The reasons fill a screen, so they cannot wait for the view to stand still. The principles in the tour can.
    // The closing of the hall names the judge before the gap, so its lines are shown at once to whoever scrolls there.
    const moved = (event: Event) => {
      if (event.type !== 'scroll') byHand.current = true;
      showReadOnes('data-reasons-of');
      if (byHand.current) showReadOnes('data-line-of');
      arm();
    };
    arm();
    const moves = ['scroll', 'wheel', 'touchmove'];
    const sent = () => { byHand.current = false; };
    const sends = ['click', 'keydown', 'popstate']; // what makes the tour travel
    for (const name of sends) window.addEventListener(name, sent);
    for (const name of moves) window.addEventListener(name, moved, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const name of moves) window.removeEventListener(name, moved);
      for (const name of sends) window.removeEventListener(name, sent);
    };
  }, [waiting, show]);

  // What the visitor does shows every verdict in view. This goes by the hand and not by the scroll event, because the
  // page moves its own view too. While nothing falls, moving the view is how a visitor gets here, so it does not count.
  useEffect(() => {
    const ids = `${waiting} ${falling}`.trim();
    if (!ids) return;
    const act = (event: Event) => {
      if (!falling && event instanceof KeyboardEvent && scrollKeys.includes(event.key)) return;
      show((ids.split(' ') as JudgeId[]).filter(verdictInView));
    };
    const signs = ['keydown', 'click', ...(falling ? ['pointerdown', 'touchstart', 'touchmove', 'wheel'] : [])];
    for (const name of signs) window.addEventListener(name, act, { passive: true });
    return () => {
      for (const name of signs) window.removeEventListener(name, act);
    };
  }, [waiting, falling, show]);

  return { phaseOf, show };
}
