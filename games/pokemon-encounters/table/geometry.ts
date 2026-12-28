/** Cabinet geometry. XY is ground, Z is height above the meadow. */
export type Point = [number, number, number];
export const tau = Math.PI * 2;
export const Material = {
  plain: 0,
  grass: 1,
  wood: 2,
  brass: 3,
  leaf: 4,
  stream: 5,
  far: 6,
  cloud: 7,
  stone: 8,
};
export class Mesh {
  data = new Float32Array(65536);
  size = 0;
  private vertex(p: Point, col: number, m: number) {
    let n = this.size;
    if (n + 5 > this.data.length) {
      const bigger = new Float32Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    this.data[n++] = p[0];
    this.data[n++] = p[1];
    this.data[n++] = p[2];
    this.data[n++] = col;
    this.data[n++] = m;
    this.size = n;
  }
  tri(a: Point, b: Point, c: Point, col: number, m = 0) {
    this.vertex(a, col, m);
    this.vertex(b, col, m);
    this.vertex(c, col, m);
  }
  quad(a: Point, b: Point, c: Point, d: Point, col: number, m = 0) {
    this.tri(a, b, c, col, m);
    this.tri(c, d, a, col, m);
  }
  private band(a: Point[], b: Point[], col: number, m: number) {
    for (let i = 0; i < a.length; i++) {
      const next = (i + 1) % a.length;
      this.quad(a[i]!, a[next]!, b[next]!, b[i]!, col, m);
    }
  }
  private lid(p: Point[], center: Point, col: number, m: number) {
    for (let i = 0; i < p.length; i++)
      this.tri(center, p[i]!, p[(i + 1) % p.length]!, col, m);
  }
  private ring(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    n: number,
  ) {
    const points: Point[] = [];
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      points.push([x + w * Math.cos(a), y + d * Math.sin(a), z]);
    }
    return points;
  }
  round(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    col: number,
    m = 0,
    n = 9,
    k = 5,
  ) {
    let row = this.ring(x, y, z - h, w * 0.001, d * 0.001, n);
    for (let i = 1; i <= k; i++) {
      const a = (i / k - 0.5) * Math.PI;
      const next = this.ring(
        x,
        y,
        z + h * Math.sin(a),
        w * Math.cos(a),
        d * Math.cos(a),
        n,
      );
      this.band(row, next, col, m);
      row = next;
    }
  }
  ellipsoid(
    project: (x: number, y: number, z: number) => Point,
    color: number,
    n: number,
  ) {
    let prev: Point[] = [];
    for (let j = 0; j <= n / 2; j++) {
      const a = tau * (j / n - 0.25),
        r = Math.cos(a);
      const row: Point[] = [];
      for (let i = 0; i < n; i++) {
        const b = (tau * i) / n;
        row.push(project(r * Math.cos(b), Math.sin(a), r * Math.sin(b)));
      }
      if (j) this.band(prev, row, color, Material.plain);
      prev = row;
    }
  }
  drum(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    col: number,
    m = 0,
    top = 1,
    n = 10,
    depth = 1,
  ) {
    const row = this.ring(x, y, z, r, r * depth, n);
    const next = this.ring(x, y, z + h, r * top, r * depth * top, n);
    this.band(row, next, col, m);
    this.lid(next, [x, y, z + h], col, m);
  }
  block(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    col: number,
    m = 0,
    r = 0,
  ) {
    const outline = (z: number) => {
      const ring: Point[] = [];
      for (let i = 0; i < 4; i++) {
        const a = x + (i === 0 || i === 3 ? 1 : -1) * (w * 0.5 - r);
        const b = y + (i < 2 ? 1 : -1) * (d * 0.5 - r);
        if (!r) {
          ring.push([a, b, z]);
          continue;
        }
        for (let j = 0; j <= 6; j++) {
          const t = ((i + j / 6) * tau) / 4;
          ring.push([a + r * Math.cos(t), b + r * Math.sin(t), z]);
        }
      }
      return ring;
    };
    const top = outline(z + h);
    this.band(outline(z), top, col, m);
    this.lid(top, [x, y, z + h], col, m);
  }
  /** A beam between arbitrary points, used for trellises and windmill spars. */
  bar(
    start: Point,
    end: Point,
    r: number,
    col: number,
    m = 0,
    sides = 5,
    endRatio = 1,
  ) {
    const [x, y, z] = end.map((v, i) => v - start[i]!) as Point;
    const d = Math.hypot(x, y, z) || 1,
      l = Math.hypot(x, y);
    const a: Point = l ? [y / l, -x / l, 0] : [1, 0, 0];
    const b: Point = [
      (-z * a[1]) / d,
      (z * a[0]) / d,
      (x * a[1] - y * a[0]) / d,
    ];
    function points(p: Point, s: number) {
      const ring: Point[] = [];
      for (let i = 0; i < sides; i++) {
        const c = Math.cos((tau * i) / sides),
          t = Math.sin((tau * i) / sides);
        ring.push(p.map((v, j) => v + s * (c * a[j]! + t * b[j]!)) as Point);
      }
      return ring;
    }
    const rim = points(end, endRatio * r);
    this.band(points(start, r), rim, col, m);
    this.lid(rim, end, col, m);
  }
}
