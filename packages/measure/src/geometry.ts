export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Ramanujan's (first) approximation of an ellipse perimeter with semi-axes a, b. */
export function ramanujanPerimeter(a: number, b: number): number {
  if (a < 0 || b < 0) throw new RangeError('semi-axes must be non-negative');
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

export function polylineLength(points: readonly Point[]): number {
  let total = 0;
  let prev: Point | undefined;
  for (const p of points) {
    if (prev) total += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return total;
}
