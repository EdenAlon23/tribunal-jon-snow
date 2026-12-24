import { useEffect, useId, type CSSProperties } from 'react';

/** `waiting`: the verdict lies under frost. `falling`: the hammer is on its way or has just struck. */
export type StrikePhase = 'waiting' | 'falling';

/** One strike, from the first glimpse of the hammer to cold letters. The styles in strike.css keep within it. */
const strikeMs = 1700;

type Corner = [number, number];

/** Where the hammer lands, in the units of the ice: 340 wide, 100 high, stretched over the place of the verdict. */
const blow: Corner = [150, 0];

/* The sheet of ice, broken along the lines that will run from the blow. Neighbours share their corners, so it looks whole. */
const near: Corner[] = [[100, -3], [90, 30], [126, 52], [170, 56], [207, 37], [216, -4]];
const west: Corner = [46, 38];
const east: Corner = [255, 60];
const [n0, n1, n2, n3, n4, n5] = near as [Corner, Corner, Corner, Corner, Corner, Corner];
const pieces: Corner[][] = [
  [blow, n0, n1], [blow, n1, n2], [blow, n2, n3], [blow, n3, n4], [blow, n4, n5],
  [n0, [48, -6], west, n1],
  [[48, -6], [-3, -3], [-4, 52], west],
  [west, [-4, 52], [-2, 102], [9, 103], [13, 119], [18, 103], [31, 104], [35, 112], [39, 103], [60, 102]],
  [n1, west, [60, 102], [74, 104], [79, 126], [85, 104], [110, 105], n2],
  [n2, [110, 105], [121, 104], [125, 114], [130, 104], [171, 102], n3],
  [n3, [171, 102], [186, 104], [191, 121], [197, 104], [229, 105], east, n4],
  [n4, east, [278, -5], n5],
  [east, [229, 105], [243, 104], [248, 113], [252, 104], [287, 103], [342, 52]],
  [[287, 103], [301, 104], [306, 129], [312, 104], [342, 103], [342, 52]],
  [[278, -5], east, [342, 52], [343, -4]],
];

/** Deep ice in the middle, white rime towards the edges. */
const pale = [247, 250, 251];
const deep = [139, 164, 180];
const tone = (depth: number) => `rgb(${pale.map((c, i) => Math.round(c + ((deep[i] ?? c) - c) * depth)).join(' ')})`;

const shards = pieces.map((corners, i) => {
  const middle = [0, 1].map((axis) => corners.reduce((sum, c) => sum + (c[axis] ?? 0), 0) / corners.length) as Corner;
  // Each piece has a peak and one face to every side, lit from the upper left.
  const peak: Corner = [middle[0] + ((i * 7) % 11) - 5, middle[1] + ((i * 5) % 9) - 4];
  const faces = corners.map((from, k) => {
    const to = corners[(k + 1) % corners.length] as Corner;
    const angle = Math.atan2((from[1] + to[1]) / 2 - peak[1], (from[0] + to[0]) / 2 - peak[0]);
    const shade = (1 + Math.cos(angle - Math.PI / 4)) / 2;
    const [x, y] = [(from[0] + to[0] + peak[0]) / 3, (from[1] + to[1] + peak[1]) / 3];
    const inside = Math.min(1, Math.min(x, 340 - x) / 80) * Math.min(1, Math.max(0, Math.min(y + 4, 104 - y)) / 42);
    return { d: `M${peak.join()}L${from.join()}L${to.join()}z`, fill: tone(0.08 + inside * 0.5 + shade * 0.24 + ((i + k) % 3) * 0.05) };
  });
  const reach = Math.hypot(middle[0] - blow[0], middle[1] - blow[1]);
  const out = 34 / Math.max(reach, 30);
  const fly = {
    '--x': `${((middle[0] - blow[0]) * out).toFixed(1)}px`,
    '--y': `${(-14 + ((i * 13) % 17)).toFixed(1)}px`,
    '--turn': `${(((i * 47) % 80) - 40).toFixed(0)}deg`,
    '--late': `${Math.round(reach * 0.55)}ms`,
  } as CSSProperties;
  return { faces, fly, outline: `M${corners.map((c) => c.join()).join('L')}z` };
});

/** Feathers of rime, the way frost grows on a window. */
const feather = (x: number, y: number, length: number, turn: number) => {
  let d = `M0 0H${length}`;
  for (let at = length * 0.18; at < length * 0.92; at += length * 0.13) {
    const barb = (length - at) * 0.42;
    d += `M${at.toFixed(1)} 0l${(barb * 0.8).toFixed(1)} ${(-barb * 0.7).toFixed(1)}M${at.toFixed(1)} 0l${(barb * 0.8).toFixed(1)} ${(barb * 0.7).toFixed(1)}`;
  }
  return <path key={`${x} ${y}`} d={d} transform={`translate(${x} ${y}) rotate(${turn})`} />;
};
const rime = [
  feather(-2, 102, 96, -33), feather(-2, 101, 60, -70), feather(3, -3, 88, 27), feather(-3, 58, 52, 3), feather(342, 103, 104, -149), feather(341, 102, 58, -112),
  feather(339, -4, 84, 152), feather(343, 46, 46, 177), feather(82, 104, 50, -58), feather(128, 104, 56, -82), feather(182, 103, 46, -104), feather(226, 104, 60, -122),
  feather(70, -4, 40, 62), feather(112, -3, 34, 98), feather(196, -3, 38, 74), feather(250, -4, 46, 112),
];

const cracks = 'M150 0L132 16L126 52L117 74L110 105M150 0L118 14L90 30L46 38L22 47L-4 52M150 0L166 26L170 56L178 78L171 102M150 0L184 16L207 37L255 60L300 58L342 52M126 52L94 70L60 102M255 60L240 82L229 105';

/* Thrown up around the blow: [sideways, up, size, late]. */
const embers = [[-74, -58, 2.6, 0], [-46, -92, 2, 40], [-23, -66, 3, 10], [-9, -112, 1.8, 70], [14, -80, 2.7, 0], [33, -106, 2, 50], [58, -62, 2.4, 20], [84, -84, 1.7, 30], [-96, -30, 1.8, 20], [100, -34, 2, 0]] as const;
const ash = [[-88, -20, 5, 0], [-62, -40, 7, 20], [-38, -30, 5, 0], [-28, -54, 8, 40], [-6, -44, 6, 10], [22, -58, 7, 30], [42, -34, 6, 0], [66, -46, 8, 20], [92, -24, 5, 10], [-50, -72, 4, 50], [50, -76, 4, 50]] as const;
const sparks = [-168, -152, -131, -108, -74, -52, -30, -13];

const chip = (size: number) => `M${-size} ${size * 0.1}L${-size * 0.3} ${-size * 0.8}L${size} ${-size * 0.35}L${size * 0.45} ${size * 0.75}z`;

const thrown = ([x, y, , late]: readonly [number, number, number, number]) => ({ '--x': `${x}px`, '--y': `${y}px`, '--late': `${late}ms` }) as CSSProperties;

function Hammer() {
  const id = useId();
  const paint = (name: string) => `url(#${id}${name})`;
  return (
    <svg className="strike-hammer" viewBox="0 0 300 132">
      <defs>
        <linearGradient id={`${id}wood`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#2a1c15" /><stop offset=".16" stopColor="#5d4130" /><stop offset=".34" stopColor="#7a5841" />
          <stop offset=".6" stopColor="#4a3226" /><stop offset="1" stopColor="#1d1410" />
        </linearGradient>
        <linearGradient id={`${id}iron`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#23282d" /><stop offset=".18" stopColor="#6b767d" /><stop offset=".32" stopColor="#b4bfc5" />
          <stop offset=".46" stopColor="#5b666d" /><stop offset="1" stopColor="#15191c" />
        </linearGradient>
        <linearGradient id={`${id}shaft`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7d5b44" /><stop offset=".35" stopColor="#4f3628" /><stop offset="1" stopColor="#1c130f" />
        </linearGradient>
        <linearGradient id={`${id}ring`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7c878e" /><stop offset=".25" stopColor="#aab5bb" /><stop offset=".55" stopColor="#4a5359" /><stop offset="1" stopColor="#15191c" />
        </linearGradient>
      </defs>
      {/* The shaft, bound in leather where a hand would hold it */}
      <path fill={paint('shaft')} d="M84 57C130 56 170 59 200 57L286 55V77L200 75C170 73 130 76 84 75z" />
      <path fill="none" stroke="#1c130f" strokeWidth=".9" opacity=".6" d="M104 62C130 61 150 64 192 62M112 69C140 68 160 71 188 69" />
      <path fill="#2a211d" d="M202 55.5C230 53 258 53 282 54.5V77.5C258 79 230 79 202 76.5z" />
      <path fill="none" stroke="#6d5a4d" strokeWidth="1.6" d="M209 55L217 77M219 54.5L227 77.5M229 54L237 78M239 54L247 78M249 54L257 78M259 54L267 78M269 54.5L277 77.5" />
      <path fill={paint('ring')} d="M196 53H204V79H196zM280 52H287V80H280zM287 55C296 54 299 60 299 66S296 78 287 77z" />
      {/* The head: an oak block between two iron faces, held by three bands */}
      <path fill={paint('wood')} d="M12 18C6 46 6 86 12 114H84C90 86 90 46 84 18z" />
      <path fill="none" stroke="#1d1410" strokeWidth="1.1" opacity=".55" d="M22 30C19 50 20 60 21 62M31 34C29 44 33 50 30 62M44 32C46 42 42 52 45 62M58 30C60 42 56 50 59 62M71 34C73 44 70 54 73 62M20 78C19 88 22 94 21 102M35 76C33 86 37 94 34 104M50 78C52 88 47 94 50 103M66 77C68 86 64 96 67 103" />
      <path fill={paint('iron')} d="M8 0H88L92 5V17L87 22H9L4 17V5zM9 110H87L92 115V127L88 132H8L4 127V115z" />
      <path fill={paint('iron')} d="M6.5 56H89.5V76H6.5zM8.5 32H87.5V40H8.5zM8.5 92H87.5V100H8.5z" />
      <path fill="none" stroke="#e2e8eb" strokeWidth="1.2" opacity=".55" d="M10 1.2H86M10 111.5H86M8 57H88M10 33H86M10 93H86" />
      <path fill="none" stroke="#0f1214" strokeWidth="1.4" opacity=".7" d="M9 22H87M7 76H89M9 40H87M9 100H87M8 131H88" />
      {[[18, 11], [48, 11], [78, 11], [18, 121], [48, 121], [78, 121], [18, 66], [78, 66]].map(([x = 0, y = 0]) => (
        <g key={`${x} ${y}`}><circle cx={x} cy={y + 0.8} r="3.8" fill="#14181b" /><circle cx={x} cy={y} r="3.1" fill="#7d888f" /><circle cx={x - 0.9} cy={y - 1} r="1.2" fill="#dfe6ea" /></g>
      ))}
      <path fill="#23282d" d="M41 58L55 58L59 66L55 74H41L37 66z" /><path fill="none" stroke="#98a3aa" strokeWidth="1.2" d="M41 74L37 66L41 58H55" />
    </svg>
  );
}

/**
 * What lies over a verdict until the hammer has struck, and the strike. It knows only the phase:
 * neither the verdict nor the judge can reach it, so every strike is the same.
 */
export function Strike({ phase, onEnd }: { phase: StrikePhase; onEnd: () => void }) {
  useEffect(() => {
    if (phase !== 'falling') return;
    const timer = setTimeout(onEnd, strikeMs);
    return () => clearTimeout(timer);
  }, [phase, onEnd]);

  return (
    <span className="strike" data-strike={phase} aria-hidden="true">
      <span className="strike-stage">
        <i className="strike-heat" />
        <svg className="strike-frost" viewBox="0 0 340 100" preserveAspectRatio="none">
          {shards.map(({ faces, fly, outline }) => (
            <g key={outline} className="shard" style={fly}>
              {faces.map(({ d, fill }) => <path key={d} d={d} fill={fill} stroke={fill} strokeWidth=".6" />)}
            </g>
          ))}
          <g className="rime">{rime}</g>
          <path className="cracks" pathLength="1" d={cracks} />
        </svg>
        <i className="strike-bars" />
        <svg className="strike-debris" viewBox="-110 -120 220 160">
          {sparks.map((turn) => <path key={turn} className="spark" d="M14 0H40" style={{ '--turn': `${turn}deg` } as CSSProperties} />)}
          {ash.map((fleck) => <path key={fleck.join()} className="fleck" style={thrown(fleck)} d={chip(fleck[2] / 1.7)} />)}
          {embers.map((ember) => <g key={ember.join()} className="ember" style={thrown(ember)}><circle r={ember[2] * 2.4} /><path d={chip(ember[2] * 1.3)} /><path d={chip(ember[2] * 0.6)} /></g>)}
        </svg>
        <Hammer />
      </span>
    </span>
  );
}
