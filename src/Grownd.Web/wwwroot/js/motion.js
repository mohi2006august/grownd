// For scenes that follow the scroll: the home page and the team page.

// A smooth curve through points of [scroll, value], where scroll runs from 0 to 1. It never overshoots and its speed never jumps.
export function curve(...points) {
  const n = points.length, slope = points.slice(1).map(([x, v], i) => (v - points[i][1]) / (x - points[i][0]));
  const lean = points.map((_, i) => (i === 0 || i === n - 1 || slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])));
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0; while (x > points[i + 1][0]) i++;
    const [x0, v0] = points[i], [x1, v1] = points[i + 1], h = x1 - x0, t = (x - x0) / h, s = 1 - t;
    return v0 * s * s * (1 + 2 * t) + v1 * t * t * (3 - 2 * t) + h * t * s * (lean[i] * s - lean[i + 1] * t);
  };
}
// One curve for each column of a table whose first column is the scroll.
export const tracks = (rows) => rows[0].slice(1).map((_, i) => curve(...rows.map((row) => [row[0], row[i + 1]])));

// A mouse wheel moves the page in jumps. The scene follows it like a weight on a soft spring, so the camera glides instead.
export function glide() {
  let speed = 0;
  return { value: 0, target: 0, step(dt, ease) {
    const k = 2 / ease, x = k * dt, soft = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), gap = this.value - this.target, push = (speed + k * gap) * dt;
    speed = (speed - k * push) * soft; this.value = this.target + (gap + push) * soft;
    if (Math.abs(this.value - this.target) > 2e-5 || Math.abs(speed) > 1e-4) return true;
    this.value = this.target; speed = 0; return false;
  } };
}
