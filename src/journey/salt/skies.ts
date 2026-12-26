/** The skies of the salt country, one for each hour: hard and clear, no cloud that would rain, only long threads of blown salt very high up. Below the horizon they go on upside down, for whatever is flat enough to mirror them. */
// @ts-nocheck
import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { rgb } from '../materials/living';
import { softNoise } from '../materials/noise';
import { BEAT } from './clays';
const { cameraPosition, dot, exp, float, floor, fract, length, mix, positionWorld, sin, smoothstep, time, vec2, vec3 } =
  TSL as any;

export interface Hour {
  /** at the horizon, a hand above it, high up */ low: string;
  mid: string;
  top: string;
  /** what it goes to on the left, and how much */ side?: [string, number];
  /** threads of salt: colour, how much */ threads?: [string, number];
  /** a pale round light behind it all: right, up, how big, colour, how strong */ sun?: [
    number,
    number,
    number,
    string,
    number,
  ];
  stars?: number;
  /** how much brighter it is at the horizon (0.55) */ glow?: number;
  /** how high `mid` lies (0.09) */ at?: number;
}
const paint = (o: Hour, x, y) => {
  const at = o.at ?? 0.09;
  let c = mix(rgb(o.low), rgb(o.mid), smoothstep(0, at, y));
  c = mix(c, rgb(o.top), smoothstep(at * 0.7, 0.3, y));
  if (o.side)
    c = mix(
      c,
      rgb(o.side[0]),
      smoothstep(0.25, -0.5, x)
        .mul(smoothstep(0.34, 0.02, y))
        .mul(o.side[1]),
    );
  if (o.threads) {
    // long and thin, all combed one way, and curling a little where they end
    const q = vec3(x.mul(2.1).add(time.mul(0.004)), y.mul(9).sub(x.mul(1.5)), 3),
      w = softNoise(q.mul(vec3(0.8, 0.5, 1))).toVar(),
      n = softNoise(q.add(vec3(0, w.mul(1.2), 0)))
        .mul(0.6)
        .add(softNoise(q.mul(vec3(1.6, 4.3, 1)).add(vec3(0, w.mul(3), 5))).mul(0.4));
    c = mix(c, rgb(o.threads[0]), smoothstep(0.06, 0.55, n.add(w.mul(0.25))).mul(smoothstep(0.015, 0.09, y)).mul(o.threads[1])); // prettier-ignore
  }
  // the film darkens what is not lit: near the horizon the sky is a lamp itself
  c = c.mul(
    exp(y.mul(-11))
      .mul(o.glow ?? 0.55)
      .add(1.06),
  );
  if (o.sun) {
    const [a, b, r, col, power] = o.sun,
      q = length(vec2(x.sub(a), y.sub(b)));
    c = c.add(
      rgb(col)
        .mul(
          exp(q.mul(-5))
            .mul(0.55)
            .add(smoothstep(r, r * 0.86, q).mul(1.4)),
        )
        .mul(power),
    );
  }
  if (o.stars) {
    const g = vec2(x, y).mul(64),
      cell = floor(g),
      luck = (k) => fract(sin(dot(cell, vec2(12.99, 78.23)).add(k)).mul(43758.5)),
      off = vec2(luck(1), luck(2)).mul(0.7).add(0.15),
      // they are far too bright, and twinkle on twos
      twinkle = fract(
        sin(
          luck(3)
            .mul(91)
            .add(floor(BEAT.div(3))),
        ).mul(437.5),
      )
        .mul(0.5)
        .add(0.6),
      r = length(fract(g).sub(off));
    c = c.add(vec3(0.95, 1, 0.98).mul(smoothstep(luck(4).mul(0.035).add(0.022), 0, r)).mul(luck(5).greaterThan(0.8).select(1, 0)).mul(twinkle).mul(smoothstep(0.03, 0.12, y)).mul(o.stars)); // prettier-ignore
  }
  return c;
};
/** to, k: the sky of a second hour, and how far it is there by now. */
export function saltSky(o: Hour, to?: Hour, k?) {
  const m = new MeshBasicNodeMaterial(),
    d = positionWorld.sub(cameraPosition),
    x = d.x.div(d.z.negate()).toVar(),
    y0 = d.y.div(d.z.negate()),
    y = y0.abs().toVar();
  let c = paint(o, x, y);
  if (to) {
    c = mix(c, paint(to, x, y), k);
    // between the two it is neither: a red rim, wider and wider, where the light is going to be
    const near = exp(y.mul(-13)).mul(exp(x.sub(0.16).abs().mul(-2.6)));
    c = c.add(rgb('#ff6a3c').mul(near).mul(k.mul(k.oneMinus()).mul(3.4)));
  }
  // (what is mirrored is a little darker)
  c = c.mul(mix(float(0.9), float(1), smoothstep(-0.002, 0.002, y0)));
  const grain = fract(sin(dot(vec2(x, y).mul(911), vec2(12.99, 78.23))).mul(43758.5)).sub(0.5);
  m.colorNode = c.mul(grain.mul(0.012).add(1));
  m.fog = false;
  m.depthWrite = false;
  const mesh = new Mesh(new PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 50; // after everything solid: only what nothing covers is painted
  mesh.scale.set(260, 170, 1);
  return mesh;
}
