import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Side } from '../models/contract';
import { alongRails, fall, lengthAtHeight, roundedPath, type Point, type Rail } from '../utils/road';

interface Drawing {
  width: number;
  height: number;
  road: string;
  strands: { key: string; side: Side; d: string }[];
  rulings: string[];
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = 6;

/**
 * Draws the road and the four arguments over the laid-out plan. The page's own layout decides where the rooms are:
 * `data-rail` marks a stretch of the way, `data-door` an advocate's door, `data-judge-door` and `data-exit` a judge's.
 */
export function TourRoad({ plan }: { plan: RefObject<HTMLElement | null> }) {
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const walked = useRef<SVGPathElement>(null);
  const walker = useRef<SVGGElement>(null);

  useEffect(() => {
    const root = plan.current;
    if (!root) return;
    const update = () => setDrawing(measure(root));
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, [plan]);

  useEffect(() => {
    const path = walked.current;
    const root = plan.current;
    if (!path || !root || !drawing) return;
    const total = path.getTotalLength();
    const heights = Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => path.getPointAtLength(i * step).y);
    const target = () => {
      const eye = window.innerHeight * 0.5 - root.getBoundingClientRect().top;
      // The last screen cannot scroll its end up to the middle, so there the road counts as walked.
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      return atEnd ? total : Math.min(total, lengthAtHeight(heights, step, eye));
    };
    const show = (length: number) => {
      path.style.strokeDasharray = `${length} ${total + 1}`;
      const at = path.getPointAtLength(length);
      walker.current?.setAttribute('transform', `translate(${at.x} ${at.y})`);
    };

    let at = target();
    let frame = 0;
    show(at);
    const walk = () => {
      const to = target();
      at = reducedMotion() || Math.abs(to - at) < 1 ? to : at + (to - at) * 0.14;
      show(at);
      frame = at === to ? 0 : requestAnimationFrame(walk);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(walk);
    };
    window.addEventListener('scroll', wake, { passive: true });
    return () => {
      window.removeEventListener('scroll', wake);
      cancelAnimationFrame(frame);
    };
  }, [drawing, plan]);

  if (!drawing) return null;
  return (
    <svg className="tour-road" width={drawing.width} height={drawing.height} aria-hidden="true">
      {drawing.strands.map(({ key, side, d }) => <path key={key} className={`strand ${side}`} d={d} />)}
      {drawing.rulings.map((d) => <path key={d} className="ruling-line" d={d} />)}
      <path className="road-edge" d={drawing.road} />
      <path className="road-bed" d={drawing.road} />
      <path ref={walked} className="road-walked" d={drawing.road} />
      <g ref={walker}><circle className="walker" r="9" /></g>
    </svg>
  );
}

function measure(root: HTMLElement): Drawing {
  const origin = root.getBoundingClientRect();
  const boxOf = (element: Element) => {
    const r = element.getBoundingClientRect();
    return { x: r.left + r.width / 2 - origin.left, y: r.top + r.height / 2 - origin.top, top: r.top - origin.top, bottom: r.bottom - origin.top };
  };
  const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  const rails: (Rail & { name: string })[] = all('[data-rail]').map((e) => {
    const { x, top, bottom } = boxOf(e);
    return { name: e.dataset.rail ?? '', x, top, bottom };
  });
  const railAt = (name: string) => rails.findIndex((r) => r.name === name);
  const narrow = getComputedStyle(root).getPropertyValue('--narrow').trim() === '1';
  const judgeDoors = all('[data-judge-door]').map(boxOf);
  const trunkEnd = railAt('three-chambers');
  const besideChambers = railAt('beside-chambers');

  const strands = all('[data-door]').map((e, order) => {
    const side = (e.dataset.side ?? 'defense') as Side;
    const door = boxOf(e);
    // Wide: each side keeps to its own side of the road. Narrow: all rooms lie left of the road, so all four do.
    const offset = narrow ? -13 - order * 6 : (side === 'defense' ? -1 : 1) * (order < 2 ? 15 : 23);
    const start = railAt(e.dataset.door ?? '');
    const inside: Point = { x: door.x + (narrow || side === 'defense' ? -16 : 16), y: door.y };
    const way = rails.slice(start, (narrow ? besideChambers : trunkEnd) + 1).map((r, i) => (i === 0 ? { ...r, top: door.y } : r));

    let d: string;
    if (narrow) {
      const turns = judgeDoors.map((j) => ({ x: j.x - 14, y: j.y + (1.5 - order) * 6 }));
      const last = turns.at(-1);
      const trunk = alongRails(way, offset).slice(0, -1);
      const x = (rails[besideChambers]?.x ?? 0) + offset;
      d = last ? roundedPath([inside, ...trunk, { x, y: last.y }, last], 9) : '';
      d += turns.slice(0, -1).map((t) => roundedPath([{ x, y: t.y - 16 }, { x, y: t.y }, t], 9)).join('');
    } else {
      const trunk = alongRails(way, offset);
      // They run straight on until the road has turned off, and only then fan out.
      const bottom = trunk.at(-1) as Point;
      const end = { x: bottom.x, y: bottom.y + 80 };
      d = roundedPath([inside, ...trunk.slice(0, -1), end], 20);
      d += judgeDoors.map((j) => fall(end, { x: j.x + (order - 1.5) * 10, y: j.y + 18 })).join('');
    }
    return { key: e.dataset.door ?? '', side, d };
  });

  const niches = all('[data-niche]').map(boxOf);
  const rulings = narrow ? [] : all('[data-exit]').map(boxOf).flatMap((from, i) => {
    const to = niches[i];
    return to ? [`M${from.x} ${from.y - 16}V${to.y + 16}`] : [];
  });

  return { width: origin.width, height: origin.height, road: roundedPath(alongRails(rails), narrow ? 16 : 28), strands, rulings };
}
