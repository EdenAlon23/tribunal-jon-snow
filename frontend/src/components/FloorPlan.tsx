import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { AgentId } from '../models/contract';
import { tourPath, type HaltSlug } from '../utils/halts';
import { alongRails, fall, roundedPath, type Rail } from '../utils/road';
import type { AgentState } from '../utils/trialState';

interface Box { x1: number; y1: number; x2: number; y2: number }
type Gap = { side: 'top' | 'bottom' | 'left' | 'right'; at: number };

/** Walls of a room as one path, open where a door is. */
function walls({ x1, y1, x2, y2 }: Box, doors: Gap[], half = 17): string {
  const line = (side: Gap['side'], from: number, to: number, draw: (a: number, b: number) => string) => {
    let at = from;
    let d = '';
    for (const door of doors.filter((g) => g.side === side).sort((a, b) => a.at - b.at)) {
      d += draw(at, door.at - half);
      at = door.at + half;
    }
    return d + draw(at, to);
  };
  const across = (y: number) => (a: number, b: number) => `M${a} ${y}H${b}`;
  const down = (x: number) => (a: number, b: number) => `M${x} ${a}V${b}`;
  return line('top', x1, x2, across(y1)) + line('bottom', x1, x2, across(y2)) + line('left', y1, y2, down(x1)) + line('right', y1, y2, down(x2));
}

const record: Box = { x1: 96, y1: 104, x2: 504, y2: 196 };
const advocateRooms: { id: AgentId; slug: HaltSlug; name: string; box: Box; side: 'defense' | 'prosecution' }[] = [
  { id: 'jon-snow', slug: 'four-rooms', name: 'Jon Snow', side: 'defense', box: { x1: 24, y1: 246, x2: 260, y2: 334 } },
  { id: 'daenerys-targaryen', slug: 'daenerys-targaryen', name: 'Daenerys Targaryen', side: 'prosecution', box: { x1: 340, y1: 246, x2: 576, y2: 334 } },
  { id: 'tyrion-lannister', slug: 'tyrion-lannister', name: 'Tyrion Lannister', side: 'defense', box: { x1: 24, y1: 350, x2: 260, y2: 438 } },
  { id: 'grey-worm', slug: 'grey-worm', name: 'Grey Worm', side: 'prosecution', box: { x1: 340, y1: 350, x2: 576, y2: 438 } },
];
const chambers: { id: AgentId; name: string; lines: string[]; box: Box; centre: number }[] = [
  { id: 'judge-a-duty-and-right', name: 'Judge A', lines: ['Duty', 'and right'], box: { x1: 58, y1: 612, x2: 220, y2: 746 }, centre: 139 },
  { id: 'judge-b-harm-and-liberty', name: 'Judge B', lines: ['Harm', 'and liberty'], box: { x1: 234, y1: 612, x2: 396, y2: 746 }, centre: 315 },
  { id: 'judge-c-power-and-responsibility', name: 'Judge C', lines: ['Power and', 'responsibility'], box: { x1: 410, y1: 612, x2: 572, y2: 746 }, centre: 491 },
];
const hall: Box = { x1: 58, y1: 808, x2: 572, y2: 922 };
const ledger: Box = { x1: 284, y1: 956, x2: 524, y2: 1018 };

const rails: Rail[] = [
  { x: 300, top: 6, bottom: 74 },
  { x: 128, top: 104, bottom: 196 },
  { x: 300, top: 246, bottom: 492 },
  { x: 32, top: 536, bottom: 760 },
];
const road = roundedPath([...alongRails(rails).slice(0, -1), { x: 32, y: 896 }, { x: 315, y: 896 }, { x: 315, y: 988 }], 16);

const strandOffset: Partial<Record<AgentId, number>> = { 'jon-snow': -11, 'tyrion-lannister': -18, 'daenerys-targaryen': 11, 'grey-worm': 18 };
const strands = advocateRooms.map(({ id, side, box }, k) => {
  const x = 300 + (strandOffset[id] ?? 0);
  const y = (box.y1 + box.y2) / 2;
  const doorX = side === 'defense' ? box.x2 - 12 : box.x1 + 12;
  const d = roundedPath([{ x: doorX, y }, { x, y }, { x, y: 530 }], 10)
    + chambers.map((c) => fall({ x, y: 530 }, { x: c.centre + (k - 1.5) * 7, y: 624 })).join('');
  return { id, side, d };
});

const stateText: Record<AgentState, [advocate: string, judge: string]> = {
  waiting: ['Waiting', 'Waiting'],
  working: ['Writing', 'Reading'],
  done: ['Finished', 'Has ruled'],
  failed: ['No argument', 'No verdict'],
};

/** The whole courthouse on one sheet: the way into the tour, or, with `states`, a picture of a trial at one moment. */
export function FloorPlan({ states, known = true }: { states?: Record<AgentId, AgentState>; known?: boolean }) {
  const stone = useId();
  const wall = (d: string, key?: string, thick = false) => (
    <g key={key} className={thick ? 'thick' : undefined}>
      <path className="plan-line" d={d} /><path className="plan-line inner" d={d} /><path className="plan-line stone" style={{ stroke: `url(#${stone})` }} d={d} />
    </g>
  );
  const area = (slug: HaltSlug, box: Box, children: ReactNode, open = false) => {
    const inside = (
      <>
        <rect className={open ? 'plan-floor open' : 'plan-floor'} x={box.x1} y={box.y1} width={box.x2 - box.x1} height={box.y2 - box.y1} />
        {children}
      </>
    );
    return states ? <g key={slug}>{inside}</g> : <Link key={slug + box.x1} to={tourPath(slug)}>{inside}</Link>;
  };
  const says = (id: AgentId, judge: boolean) => {
    if (!states) return null;
    return known || states[id] === 'done' || states[id] === 'failed' ? stateText[states[id]][judge ? 1 : 0] : 'Unknown';
  };
  const working = (id: AgentId) => (states?.[id] === 'working' ? ' working' : '');

  return (
    <svg
      className="floor-plan" viewBox="0 0 600 1040"
      role={states ? 'img' : 'group'}
      aria-label={states ? 'Floor plan of the courthouse. The list beside it says the same in words.' : 'Floor plan of the courthouse'}
    >
      <defs>
        <pattern id={stone} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path className="plan-hatch" d="M0 0V5" /></pattern>
      </defs>
      {wall('M5 52H232M368 52H595M5 52V1033H595V922M595 876V52', undefined, true)}
      <path className="plan-rubble" d="M588 884l9 5-6 8zM577 900l6-3 3 7-6 3zM592 908l5 3-5 6-4-4zM568 884l4 2-2 5-4-3z" />
      {[250, 350].map((x) => <circle key={x} className="plan-tower" cx={x} cy="52" r="20" />)}
      {[250, 350].map((x) => wall(`M${x - 20} 52a20 20 0 1 0 40 0a20 20 0 1 0 -40 0z`, `tower ${x}`))}

      {area('the-gate', { x1: 372, y1: 60, x2: 520, y2: 96 }, <text className="plan-name" x="384" y="88">The gate</text>, true)}
      {area('the-record', record, (
        <>
          <text className="plan-name" x="164" y="144">The record</text>{' '}
          <text className="plan-note" x="164" y="172">Agreed, open, not evidence</text>
        </>
      ))}
      {advocateRooms.map(({ id, slug, name, box, side }) => area(slug, box, (
        <g className={working(id)}>
          <text className="plan-name" x={box.x1 + 18} y={box.y1 + 38}>{name}</text>{' '}
          <text className="plan-note" x={box.x1 + 18} y={box.y1 + 66}>{says(id, false) ?? (side === 'defense' ? 'Defense' : 'Prosecution')}</text>
        </g>
      )))}
      {area('the-passage', { x1: 40, y1: 456, x2: 190, y2: 500 }, <text className="plan-name" x="38" y="488">The passage</text>, true)}
      {chambers.map(({ id, name, lines, box }) => area('three-chambers', box, (
        <g className={working(id)}>
          <text className="plan-name" x={box.x1 + 20} y={box.y1 + 56}>{name}</text>{' '}
          {(states ? [says(id, true) ?? ''] : lines).map((line, i) => (
            <text key={line} className="plan-note" x={box.x1 + 20} y={box.y1 + 84 + i * 23}>{line}{' '}</text>
          ))}
        </g>
      )))}
      {area('the-hall', hall, (
        <>
          <text className="plan-name" x="78" y="872">The hall</text>{' '}
          <text className="plan-note" x="184" y="871">Three verdicts, never combined</text>
        </>
      ))}
      {area('the-ledger', ledger, <text className="plan-name" x="344" y="996">The ledger</text>)}

      <g className="plan-walls">
        {wall(walls(record, [{ side: 'top', at: 128 }, { side: 'bottom', at: 128 }]))}
        {advocateRooms.map(({ id, box, side }) => wall(walls(box, [{ side: side === 'defense' ? 'right' : 'left', at: (box.y1 + box.y2) / 2 }]), id))}
        {chambers.map(({ id, box, centre }) => wall(walls(box, [{ side: 'top', at: centre }, { side: 'bottom', at: centre }]), id, true))}
        {wall(walls(hall, [...chambers.map((c) => ({ side: 'top' as const, at: c.centre })), { side: 'left', at: 896 }, { side: 'bottom', at: 315 }]))}
        {wall(walls(ledger, [{ side: 'top', at: 315 }]))}
      </g>
      {strands.map(({ id, side, d }) => <path key={id} className={`strand ${side}`} d={d} />)}
      {chambers.map(({ id, centre }) => <path key={id} className="plan-ruling" d={`M${centre} 734V826`} />)}
      <path className="plan-road-edge" d={road} />
      <path className="plan-road" d={road} />
      <circle className="plan-end" cx="315" cy="988" r="7" />
    </svg>
  );
}
