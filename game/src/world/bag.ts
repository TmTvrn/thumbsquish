/**
 * src/world/bag.ts: what a big soft body does with itself: a loose skin round a fixed amount of heavy clay, like a beanbag chair. It sags, gives where it is leaned on, heaves over itself and slops on after it has stopped. (Director's.)
 * It is a slice through the middle: a ring of points held by the skin (cannot stretch, folds easily), the filling (cannot be pressed together, eats movement) and the ground (grips). It follows the rules and never changes them. hero/bulk.js lays his skin on it.
 */
// @ts-nocheck
import { clamp } from '../types';
const N = 40,
  STEP = 1 / 120;
export interface Around {
  /** height of the ground at x, or -99 */ ground: (x: number) => number;
  left: number;
  right: number;
  /** he: middle and how big, or null */ he: [number, number, number] | null;
  /** something flat on top of it, or nothing */ top?: number;
  /** its middle stays where the rules have him */ worn?: boolean;
  /** turning on purpose: this fast, radians a second */ turn?: number;
}
export function bag(R: number) {
  const X = new Float32Array(N),
    Y = new Float32Array(N),
    U = new Float32Array(N),
    V = new Float32Array(N),
    A = new Float32Array(N),
    B = new Float32Array(N);
  let L = ((2 * Math.PI * R) / N) * 1.014,
    AREA = Math.PI * R * R * 0.985,
    left = 0;
  const S = {
    n: N,
    X,
    Y,
    cx: 0,
    cy: 0,
    low: 0,
    L,
    /** how far round it has turned, all in all */ angle: 0,
    /** more clay, or less: it swells and shrinks softly. low: pressed flat to this much of its height, it goes out to every side, and a slice of it gets smaller */ size(
      r,
      low = 1,
    ) {
      R = r;
      L = S.L = ((2 * Math.PI * r) / N) * 1.014 * (1 + 0.12 * (1 / low - 1));
      AREA = Math.PI * r * r * 0.985 * Math.sqrt(low);
    },
  };
  const middle = () => {
    let x = 0,
      y = 0,
      l = 1e9;
    for (let i = 0; i < N; i++) {
      x += X[i];
      y += Y[i];
      if (Y[i] < l) l = Y[i];
    }
    S.cx = x / N;
    S.cy = y / N;
    S.low = l;
  };
  const put = (x, y) => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      X[i] = x + Math.cos(a) * R;
      Y[i] = y + R + Math.sin(a) * R;
      U[i] = V[i] = 0;
    }
    middle();
  };
  function step(mx, my, mvx, mvy, on, w: Around) {
    const dt = STEP;
    let u = 0,
      v = 0,
      spin = 0,
      inert = 0;
    middle();
    for (let i = 0; i < N; i++) {
      u += U[i];
      v += V[i];
    }
    u /= N;
    v /= N;
    for (let i = 0; i < N; i++) {
      const dx = X[i] - S.cx,
        dy = Y[i] - S.cy;
      spin += dx * (V[i] - v) - dy * (U[i] - u);
      inert += dx * dx + dy * dy;
    }
    spin /= inert;
    {
      let c = 0,
        s = 0;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2,
          dx = X[i] - S.cx,
          dy = Y[i] - S.cy;
        c += dx * Math.cos(a) + dy * Math.sin(a);
        s += dy * Math.cos(a) - dx * Math.sin(a);
      }
      const a = Math.atan2(s, c);
      S.angle = a + Math.PI * 2 * Math.round((S.angle - a) / (Math.PI * 2));
    }
    const twist = w.turn === undefined ? 0 : (w.turn - spin) * 0.3;
    const pull = clamp(150 * (mx - S.cx) + 17 * (mvx - u), -90, 90),
      lift = on ? 0 : clamp(120 * (my + R * 0.9 - S.cy) + 16 * (mvy - v), -80, 80),
      calm = 1 - Math.exp(-4.2 * dt);
    for (let i = 0; i < N; i++) {
      // the filling rubs against itself: whatever is not moving or turning as a whole dies away
      const dx = X[i] - S.cx,
        dy = Y[i] - S.cy;
      U[i] += (u - spin * dy - U[i]) * calm + pull * dt - twist * dy;
      V[i] += twist * dx + (v + spin * dx - V[i]) * calm + (lift - 24) * dt;
      if (w.worn) {
        X[i] += (mx - S.cx) * 0.12;
        if (!on) Y[i] += (my + R * 0.95 - S.cy) * 0.14;
      }
      A[i] = X[i];
      B[i] = Y[i];
      X[i] += clamp(U[i], -14, 14) * dt;
      Y[i] += clamp(V[i], -14, 14) * dt;
    }
    for (let k = 0; k < 9; k++) {
      let area = 0,
        g2 = 0;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N,
          h = (i + N - 1) % N,
          gx = Y[j] - Y[h],
          gy = X[h] - X[j];
        area += X[i] * Y[j] - X[j] * Y[i];
        g2 += gx * gx + gy * gy;
      }
      area /= 2;
      const s = ((AREA - area) / (g2 / 2 + 1e-6)) * 0.8;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N,
          h = (i + N - 1) % N;
        A2[i] = (Y[j] - Y[h]) * 0.5 * s * 2;
        B2[i] = (X[h] - X[j]) * 0.5 * s * 2;
      }
      for (let i = 0; i < N; i++) {
        X[i] += A2[i];
        Y[i] += B2[i];
      }
      for (let q = 0; q < 2; q++)
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N,
            dx = X[j] - X[i],
            dy = Y[j] - Y[i],
            d = Math.hypot(dx, dy) || 1e-6,
            c = ((d - L) / d) * (d > L ? 0.5 : 0.045);
          X[i] += dx * c;
          Y[i] += dy * c;
          X[j] -= dx * c;
          Y[j] -= dy * c;
        } // the skin
      for (let i = 0; i < N; i++) {
        const j = (i + 2) % N,
          m = (i + 1) % N,
          ex = (X[i] + X[j]) / 2 - X[m],
          ey = (Y[i] + Y[j]) / 2 - Y[m],
          c = 0.07;
        X[m] += ex * c;
        Y[m] += ey * c;
        X[i] -= ex * c * 0.5;
        Y[i] -= ey * c * 0.5;
        X[j] -= ex * c * 0.5;
        Y[j] -= ey * c * 0.5;
      } // no sharp corners
      for (let i = 0; i < N; i++) {
        if (w.he) {
          const dx = X[i] - w.he[0],
            dy = (Y[i] - w.he[1]) * 0.8,
            d = Math.hypot(dx, dy);
          if (d < w.he[2]) {
            const c = (w.he[2] - d) / (d || 1e-6);
            X[i] += dx * c;
            Y[i] += dy * c;
          }
        }
        if (w.top !== undefined && Y[i] > w.top) Y[i] = Math.max(w.top, Y[i] - 0.05);
        if (X[i] < w.left) X[i] = w.left;
        if (X[i] > w.right) X[i] = w.right;
        const g = w.ground(X[i]);
        if (Y[i] < g) {
          Y[i] = Math.min(g, Y[i] + 0.12);
          X[i] += (A[i] - X[i]) * 0.55;
        }
      }
    }
    for (let i = 0; i < N; i++) {
      U[i] = (X[i] - A[i]) / dt;
      V[i] = (Y[i] - B[i]) / dt;
      if (!Number.isFinite(X[i] + Y[i])) return put(mx, my);
    }
  }
  const A2 = new Float32Array(N),
    B2 = new Float32Array(N);
  return Object.assign(S, {
    put /** Moves on by dt, from where the rules had it to where they have it now. */,
    run(dt, was, now, w: Around) {
      left = Math.min(left + dt, 0.12);
      const n = Math.floor(left / STEP);
      left -= n * STEP;
      for (let k = 1; k <= n; k++) {
        const q = k / n;
        step(was.x + (now.x - was.x) * q, was.y + (now.y - was.y) * q, now.vx, now.vy, !!now.on, w);
      }
      middle();
      if (Math.hypot(S.cx - now.x, S.cy - now.y - R) > 1.3) put(now.x, now.y);
    },
    /** The skin at an angle 0..2pi (of the clay, not of the picture): x, y, and how folded it is there, 0..1. */
    at(a, out) {
      const f = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * N,
        i = Math.floor(f) % N,
        t = f - Math.floor(f),
        h = (i + N - 1) % N,
        j = (i + 1) % N,
        k = (i + 2) % N,
        c = (P) =>
          0.5 *
          (2 * P[i] +
            (P[j] - P[h]) * t +
            (2 * P[h] - 5 * P[i] + 4 * P[j] - P[k]) * t * t +
            (3 * P[i] - P[h] - 3 * P[j] + P[k]) * t * t * t);
      out[0] = c(X);
      out[1] = c(Y);
      const fold = (a, b) => clamp(1 - Math.hypot(X[b] - X[a], Y[b] - Y[a]) / L - 0.08, 0, 0.5) * 2;
      out[2] = fold(i, j) * 0.5 + (fold(h, i) * (1 - t) + fold(j, k) * t) * 0.5;
      return out;
    },
  });
}
