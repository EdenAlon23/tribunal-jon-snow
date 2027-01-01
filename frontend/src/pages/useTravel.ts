import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { findHalt, halts, neighbours, tourPath, type Halt, type HaltSlug } from '../utils/halts';
import { rememberHalt } from './lastHalt';

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Numbers the moves this page makes. It starts at the clock, so a move kept in the history from before a reload is older. */
let moves = Date.now();
const element = (slug: HaltSlug) => document.getElementById(slug);

/**
 * Joins the address, the scroll position and the keyboard. The visitor may scroll freely and the address follows,
 * or change the address by a link, a key or the browser's back button, and the view travels there.
 * `travelling` says whether the view is on such a way now. It ends on arrival, or when the visitor takes over.
 */
export function useTravel(slug: HaltSlug) {
  // The router hands out a new function after every move. A travel in progress must not stop for that.
  const latestNavigate = useNavigate();
  const navigate = useRef(latestNavigate);
  useEffect(() => {
    navigate.current = latestNavigate;
  }, [latestNavigate]);
  const here = useRef<HaltSlug | null>(null);
  const frame = useRef(0);
  const { key, state } = useLocation();
  const move = (state as { move?: number } | null)?.move ?? 0;
  const lastMove = useRef(moves);

  const stopTravel = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }, []);

  const travelling = useCallback(() => frame.current !== 0, []);

  const travel = useCallback((to: HaltSlug, { cut, focus }: { cut: boolean; focus: boolean }) => {
    const target = element(to);
    if (!target) return;
    stopTravel();
    here.current = to;
    const goal = () => to === 'the-gate' ? 0 : -24 + target.getBoundingClientRect().top + window.scrollY;
    const arrive = () => {
      frame.current = 0;
      window.scrollTo({ top: goal(), behavior: 'instant' });
      if (focus) target.querySelector<HTMLElement>('[data-arrive]')?.focus({ preventScroll: true });
    };
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (cut || still) return arrive();
    const from = window.scrollY;
    const duration = Math.min(2400, 900 + Math.abs(goal() - from) * 0.35);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / duration);
      if (t === 1) return arrive();
      window.scrollTo({ top: from + (goal() - from) * ease(t), behavior: 'instant' });
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [stopTravel]);

  const goTo = useCallback((halt: Halt) => {
    travel(halt.slug, { cut: false, focus: true });
    void navigate.current(tourPath(halt.slug), { preventScrollReset: true, state: { move: ++moves } });
  }, [travel]);

  // The address changed by itself: first arrival, or the browser's back and forward buttons.
  useEffect(() => {
    rememberHalt(slug);
    // The router reports our own moves late. By then the visitor may be two stops further, so never travel for them.
    if (move > lastMove.current) {
      lastMove.current = move;
      return;
    }
    if (here.current === slug) return;
    const first = here.current === null;
    travel(slug, { cut: first, focus: true });
    if (!first) return;
    // Late fonts move the rooms. Stay in the one that was asked for, unless the visitor already walked on.
    const at = window.scrollY;
    void document.fonts?.ready.then(() => {
      if (here.current === slug && Math.abs(window.scrollY - at) < 2) travel(slug, { cut: true, focus: false });
    });
  }, [slug, key, move, travel]);

  useEffect(() => {
    const spy = () => {
      if (frame.current || here.current === null) return;
      const line = window.innerHeight * 0.35;
      const passed = halts.filter((h) => (element(h.slug)?.getBoundingClientRect().top ?? Infinity) <= line);
      const now = passed.at(-1) ?? halts[0];
      if (now.slug === here.current) return;
      here.current = now.slug;
      void navigate.current(tourPath(now.slug), { replace: true, preventScrollReset: true, state: { move: ++moves } });
    };
    const key = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if ((event.target as HTMLElement).closest('input, select, textarea')) return;
      const at = findHalt(here.current ?? undefined);
      if (!at) return;
      const { previous, next } = neighbours(at.slug);
      const to = event.key === 'ArrowRight' ? next : event.key === 'ArrowLeft' ? previous : undefined;
      if (!to) return;
      event.preventDefault();
      goTo(to);
    };
    window.addEventListener('scroll', spy, { passive: true });
    window.addEventListener('keydown', key);
    window.addEventListener('wheel', stopTravel, { passive: true });
    window.addEventListener('touchstart', stopTravel, { passive: true });
    return () => {
      window.removeEventListener('scroll', spy);
      window.removeEventListener('keydown', key);
      window.removeEventListener('wheel', stopTravel);
      window.removeEventListener('touchstart', stopTravel);
      stopTravel();
    };
  }, [goTo, stopTravel]);

  return { goTo, travelling };
}
