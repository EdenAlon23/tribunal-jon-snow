export interface Point { x: number; y: number }

/** A straight upright stretch of the way through one part of the plan. */
export interface Rail { x: number; top: number; bottom: number }

const round = (n: number) => Math.round(n * 10) / 10;

/**
 * Corner points of a line that follows the rails, set off sideways by `offset`.
 * Between two rails it crosses over at half height. Lines with different offsets cross over
 * at different heights, so lines that run together never touch.
 */
export function alongRails(rails: Rail[], offset = 0): Point[] {
  const points: Point[] = [];
  rails.forEach((rail, i) => {
    const before = rails[i - 1];
    if (!before) {
      points.push({ x: rail.x + offset, y: rail.top });
    } else if (Math.abs(rail.x - before.x) >= 1) {
      const y = (before.bottom + rail.top) / 2 - Math.sign(rail.x - before.x) * offset;
      points.push({ x: before.x + offset, y }, { x: rail.x + offset, y });
    }
    if (i === rails.length - 1) points.push({ x: rail.x + offset, y: rail.bottom });
  });
  return points;
}

/** An SVG path through the points, with rounded corners. */
export function roundedPath(points: Point[], radius: number): string {
  const [first, ...rest] = points;
  if (!first) return '';
  let d = `M${round(first.x)} ${round(first.y)}`;
  rest.forEach((corner, i) => {
    const from = points[i] as Point;
    const to = points[i + 2];
    if (!to) {
      d += `L${round(corner.x)} ${round(corner.y)}`;
      return;
    }
    const r = Math.min(radius, distance(from, corner) / 2, distance(corner, to) / 2);
    const a = towards(corner, from, r);
    const b = towards(corner, to, r);
    d += `L${round(a.x)} ${round(a.y)}Q${round(corner.x)} ${round(corner.y)} ${round(b.x)} ${round(b.y)}`;
  });
  return d;
}

/** A curve that leaves downwards and arrives downwards. */
export function fall(from: Point, to: Point): string {
  const mid = round((from.y + to.y) / 2);
  return `M${round(from.x)} ${round(from.y)}C${round(from.x)} ${mid} ${round(to.x)} ${mid} ${round(to.x)} ${round(to.y)}`;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function towards(from: Point, to: Point, length: number): Point {
  const d = distance(from, to) || 1;
  return { x: from.x + ((to.x - from.x) * length) / d, y: from.y + ((to.y - from.y) * length) / d };
}

/** How far along the road a walker has come when the road has been seen down to height `y`. `heights[i]` is the height at `i * step`. */
export function lengthAtHeight(heights: number[], step: number, y: number): number {
  let low = 0;
  let high = heights.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if ((heights[mid] as number) <= y) low = mid;
    else high = mid - 1;
  }
  return low * step;
}
