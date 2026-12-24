/**
 * What moves the one with the eye. A pose is a handful of numbers (`Pose`); `lay` bends the one skin of body.ts to it, lays the fins, the tongue and the stalk.
 * Nothing in here knows what it is at: that is acts.ts. Built facing right; draw.ts turns it.
 */
// @ts-nocheck
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  Quaternion,
  Skeleton,
  SphereGeometry,
  SkinnedMesh,
  Vector3,
} from 'three/webgpu';
import { clamp } from '../../core/math';
import { AT, BONES, SPREAD, sculpt } from './body';
import { FINS, fins } from './fins';
import { hide, spittle, tooth, wetRose } from './hide';
import { hooded } from './parts';
/** Where its fists stand when it just stands: so far from where they were built (body.ts). */
const HOME = [0, -SPREAD];

/** How far its face is turned to us. */
const FACING = 0.38;

export interface Pose {
  /** the whole of it: ahead, up, nose up (+) or down, and how high, long and wide it is squeezed */ x: number;
  y: number;
  lean: number;
  high: number;
  long: number;
  wide: number;
  /** its shoulders against its rump: turned up, lifted, pushed together lengthwise (1 as built) */ chest: number;
  rise: number;
  press: number;
  /** the mouth: 0 shut, 1 as wide as it goes; askew; the upper lip curled */ open: number;
  skew: number;
  curl: number;
  /** its fists: ahead of where they rest, above the ground, turned, flattened (0..1), out to the side */ fist: [
    number,
    number,
    number,
    number,
    number,
  ][];
  /** the little ones behind: turned (+ kicks back), lifted */ nub: [number, number][];
  tail: number;
  belly: number;
  /** its breath: 0 the fins lie flat, 1 full. trail: they are blown back */ puff: number;
  trail: number;
  /** the tongue: 0 in, 1 hanging to the ground */ loll: number;
  wag: number;
}
export const rest = (): Pose => ({
  x: 0,
  y: 0,
  lean: 0,
  high: 1,
  long: 1,
  wide: 1,
  chest: 0,
  rise: 0,
  press: 1,
  open: 0.55,
  skew: 0,
  curl: 0,
  fist: [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ],
  nub: [
    [0, 0],
    [0, 0],
  ],
  tail: 0,
  belly: 0,
  puff: 0.5,
  trail: 0,
  loll: 0,
  wag: 0,
});
/** What its eye does. x, y: where it is, ahead of its middle and above the ground. bend: how the stalk humps up (+) or hangs through. */
export interface EyePose {
  x: number;
  y: number;
  z: number;
  lid: number;
  low: number;
  pupil: number;
  brow: number;
  roll: number;
  bend: number;
  yaw: number;
  pitch: number;
  /** 0: the stalk leaves upwards, 1/3: straight at it */ lead: number;
  shiver: number;
  /** a wave that runs along the stalk from the body to the eye: how high, and where it is (an angle; it goes on by itself from drawing to drawing) */ wave: number;
  phase: number;
  /** how much larger than usual: 1 */ swell: number;
}

/** Draws nothing: whatever has it only throws a shadow. */
const unseen = new MeshBasicNodeMaterial();
unseen.colorWrite = unseen.depthWrite = false;
/** The shadow of something that is a net of rows and columns: the same points, but only a few of them. */
function shadowOf(of: BufferGeometry, index: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', of.attributes.position);
  g.setIndex(index);
  const m = new Mesh(g, unseen);
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}
/** How big its eye is. */
const EYE = 0.57;
/** The hooded eye out of parts.ts, driven by the few numbers of an EyePose. All of it is in here: put another one in its place and nothing else has to change. */
function eyeOn() {
  const E = hooded(hide({ rest: true })),
    group = new Group(),
    to = new Vector3(),
    knees = Array.from({ length: 5 }, () => new Vector3()),
    first = new Vector3(),
    last = new Vector3(),
    neck = new Vector3(),
    face = new Quaternion(),
    gaze = new Quaternion(),
    way = new Euler(0, 0, 0, 'YXZ');
  group.add(E.root);
  // its shadow: every fourth point round it, every third along it, and a rough ball
  const AROUND = 72,
    meshes = [];
  E.root.traverse((o) => o.isMesh && meshes.push(o));
  for (const m of meshes) {
    m.castShadow = false;
    if (m.geometry.parameters?.radius) {
      const ball = new Mesh(new SphereGeometry(m.geometry.parameters.radius, 14, 9), unseen);
      ball.castShadow = true;
      ball.frustumCulled = false;
      m.add(ball);
      continue;
    }
    const rows = m.geometry.attributes.position.count / AROUND,
      I = [];
    for (let i = 0; i + 1 < rows; i += 3)
      for (let j = 0; j < AROUND; j += 4) {
        const [a, b] = [i, Math.min(rows - 1, i + 3)].map((v) => v * AROUND),
          k = (j + 4) % AROUND;
        I.push(a + j, b + j, a + k, a + k, b + j, b + k);
      }
    E.root.add(shadowOf(m.geometry, I));
  }
  return {
    group,
    /** from: where the neck lets go of it, in the group's own room */
    lay(from: Vector3, e: EyePose, beat: number) {
      const sad = Math.max(0, e.brow),
        cross = Math.max(0, -e.brow),
        dx = e.x - from.x,
        long = Math.hypot(dx, e.y - from.y, e.z - from.z),
        pulled = clamp((long - 1.6) / 1.8, 0, 1),
        // thrown out as far as it goes
        thin = clamp((long - 3) / 1.5, 0, 1),
        // too near for a straight way: what is left over has to go up and over
        bend = Math.max(e.bend, (1.9 - long) * 0.8);
      Object.assign(E.lids, {
        hi: clamp(56 - 66 * e.lid - 12 * cross, -12, 74),
        hiSlant: -26 * cross + 10 * sad,
        hiBow: -16 * sad,
        jut: clamp(0.3 + 1.3 * cross - 0.5 * sad + 0.3 * e.lid, 0, 1),
        lo: clamp(-60 + 52 * e.low, -70, -8),
        loSlant: 24 * sad,
        loBow: 14 * sad,
        pout: clamp(0.8 * sad + 0.5 * e.low, 0, 0.8),
        knit: clamp(0.2 + 1.2 * cross + 0.5 * sad + 0.4 * pulled, 0, 1),
      });
      E.pupil.value = e.pupil;
      to.set(e.x, e.y, e.z);
      // the ball looks further round than the head has turned
      way.set(-0.6 * e.pitch, 0.72 * e.yaw, e.roll);
      face.setFromEuler(way);
      way.set(-e.pitch, 1.08 * e.yaw, 0);
      gaze.setFromEuler(way);
      // up out of the shoulders, over, and down to it from behind. When it is held high the stalk comes up to it from below
      const high = Math.max(from.y, e.y),
        under = clamp(e.y - from.y - 0.8, 0, 2);
      first.set(from.x + 0.06 * dx, from.y + (high - from.y) * (0.4 + e.lead * 0.5) + 0.75 * bend, from.z + 0.1);
      last.set(e.x - 0.42 * dx, high + 0.72 * bend - under, from.z + (e.z - from.z) * 0.6);
      neck.subVectors(last, to);
      neck.x -= 0.35;
      // the wave: each place along it does what the one before it did a moment ago. At the ball it has died down
      knees.forEach((k, i) => {
        const t = i / (knees.length - 1);
        k.lerpVectors(first, last, t);
        k.y += e.wave * Math.sin(e.phase - i * 1.15) * (1 - 0.3 * t);
        k.x -= 0.35 * e.wave * Math.cos(e.phase - i * 1.15) * t;
      });
      E.lay({
        from,
        to,
        size: EYE * e.swell,
        face,
        gaze,
        neck,
        knees,
        thick: [0.92 - 0.1 * pulled, 0.44 - 0.04 * pulled - 0.12 * thin],
        folds: 0.1 - 0.15 * pulled,
        run: e.shiver,
        beat,
      });
    },
  };
}

/** The tongue, a flat tube: over the lower lip and down. */
function tongue() {
  const N = 20,
    M = 12,
    P = new Float32Array((N + 1) * (M + 1) * 3),
    ao = new Float32Array((N + 1) * (M + 1)),
    U = new Float32Array((N + 1) * (M + 1) * 2),
    I = [];
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const a = i * (M + 1) + j;
      U.set([(j / M) * 0.7, i / N], a * 2);
      ao[a] = clamp(0.1 + (i / N) * 1.15, 0, 1);
      if (i < N && j < M) I.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2);
    }
  const g = new BufferGeometry(),
    A = new BufferAttribute(P, 3);
  g.setAttribute('position', A);
  g.setAttribute('ao', new BufferAttribute(ao, 1));
  g.setAttribute('uv', new BufferAttribute(U, 2));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(P.length), 3));
  g.setIndex(I);
  const way = [
      [0.4, 1.3],
      [0.9, 1.42],
      [1.4, 1.46],
      [1.85, 1.46],
      [2.2, 1.3],
      [2.36, 0.88],
      [2.4, 0.46],
      [2.5, 0.16],
      [3.2, 0.1],
    ].map((p) => new Vector3(...p, 0)),
    L = [0];
  for (let i = 1; i < way.length; i++) L.push(L[i - 1] + way[i].distanceTo(way[i - 1]));
  const at = (s, o) => {
      let i = 1;
      while (i < way.length - 1 && L[i] < s) i++;
      return o.lerpVectors(way[i - 1], way[i], (s - L[i - 1]) / (L[i] - L[i - 1]));
    },
    p = new Vector3(),
    q = new Vector3(),
    d = new Vector3(),
    v = new Vector3();
  return {
    geometry: g,
    lay(jaw: Matrix4, loll: number, wag: number, side: number, open: number) {
      const long = 1.15 + 1.2 * loll,
        fat = 0.32 + 0.16 * open;
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          s = t * long;
        // softened corners
        at(s - 0.18, p)
          .add(at(s + 0.18, q))
          .add(at(s, d))
          .multiplyScalar(1 / 3);
        at(s + 0.1, d)
          .sub(at(Math.max(0, s - 0.1), q))
          .normalize();
        const past = clamp((s - 1.5) / 1, 0, 1),
          z = side * loll * (0.25 + 0.3 * past) + 0.02 * Math.sin(t * 9),
          end = Math.sqrt(Math.max(0, 1 - clamp((t - 0.8) / 0.2, 0, 1) ** 2)),
          w = (0.78 - 0.4 * loll * clamp(t * 1.5, 0, 1)) * end * (0.75 + 0.25 * Math.sin(Math.PI * t)),
          h = fat * (1 - 0.45 * loll * t) * end * (loll > 0.3 ? 0.8 : 1);
        for (let j = 0; j <= M; j++) {
          const a = (j / M) * Math.PI * 2,
            c = Math.cos(a),
            groove = 0.28 * Math.exp(-((c / 0.22) ** 2)) * (Math.sin(a) > 0 ? 1 : 0);
          const up = Math.sin(a) * h * (1 - groove) + 0.1 * (1 - loll) * Math.sin(Math.PI * t);
          v.set(p.x - d.y * up + past * wag * 0.35, p.y + d.x * up, z + c * w);
          v.applyMatrix4(jaw);
          v.y = Math.max(v.y, 0.03 + 0.05 * (1 + Math.sin(a)));
          P.set([v.x, v.y, v.z], (i * (M + 1) + j) * 3);
        }
      }
      A.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}
export function rig() {
  const { skin, shade, teeth, spit } = sculpt(),
    group = new Group(),
    bones = BONES.map((name) => {
      const b = new Bone();
      b.name = name;
      b.matrixAutoUpdate = false;
      return b;
    }),
    still = bones.map(() => new Matrix4()),
    skeleton = new Skeleton(bones, still),
    B = Object.fromEntries(BONES.map((n, i) => [n, bones[i].matrix])),
    body = new SkinnedMesh(skin, hide({ part: 'body' }));
  body.add(...bones);
  const shadow = new SkinnedMesh(shade, unseen);
  const bite = new SkinnedMesh(teeth, tooth()),
    drool = new SkinnedMesh(spit, spittle());
  for (const m of [body, shadow, bite, drool]) {
    m.bind(skeleton, new Matrix4());
    m.frustumCulled = false;
    m.receiveShadow = m !== shadow;
    group.add(m);
  }
  shadow.castShadow = true;
  const bellows = fins(),
    fan = new Mesh(bellows.geometry, hide({ part: 'fin' })),
    lick = tongue(),
    tongueMesh = new Mesh(lick.geometry, wetRose());
  group.add(shadowOf(bellows.geometry, bellows.shade));
  for (const m of [fan, tongueMesh]) {
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }

  const M = new Matrix4(),
    Q = new Matrix4(),
    face = new Matrix4(),
    /** turned and squeezed about a point, then moved */ about = (
      o,
      x,
      y,
      z,
      turn,
      sx = 1,
      sy = 1,
      sz = 1,
      dx = 0,
      dy = 0,
      dz = 0,
      tip = 0,
    ) => {
      const c = Math.cos(turn),
        s = Math.sin(turn);
      o.set(c * sx, -s * sy, 0, x + dx, s * sx, c * sy, 0, y + dy, 0, 0, sz, z + dz, 0, 0, 0, 1);
      if (tip) o.multiply(Q.makeRotationX(tip));
      return o.multiply(Q.makeTranslation(-x, -y, -z));
    },
    a0 = new Vector3(),
    a1 = new Vector3(),
    b0 = new Vector3(),
    b1 = new Vector3(),
    X = new Vector3(),
    Y = new Vector3(),
    Z = new Vector3(),
    U = new Matrix4(),
    V = new Matrix4(),
    /** a room whose x runs from a to b */ frame = (o, a, b) => {
      X.subVectors(b, a).normalize();
      Z.set(0, 0, 1).addScaledVector(X, -X.z).normalize();
      Y.crossVectors(Z, X);
      return o.makeBasis(X, Y, Z);
    },
    crown = new Vector3(),
    fromHips = FINS.map((f) => {
      const t = clamp((f.x + 0.25 * (f.y - 1.2) + 0.8) / 1.25, 0, 1);
      return 1 - t * t * (3 - 2 * t);
    });
  const p2 = new Vector3(),
    move = (v, fin) => {
      p2.copy(v).applyMatrix4(B.hips);
      v.applyMatrix4(B.chest).lerp(p2, fromHips[fin]);
    };
  return {
    group,
    /** Where the stalk leaves it, after `lay`: in the group's room. */ crown,
    /** ground: every limb stands on 0. aim: which way the stalk goes off (an angle, 0 ahead, 90 degrees up). side: where we look from (+1 or -1). torn: for each fin. */
    lay(q: Pose, aim: number, side: number, torn: number[]) {
      about(B.hips, q.lean > 0 ? -1.3 : 0.9, 0, 0, q.lean, q.long, q.high, q.wide, q.x, q.y);
      about(
        M,
        AT.waist[0],
        AT.waist[1],
        0,
        q.chest,
        q.press,
        1 + 0.45 * (1 - q.press),
        1 + 0.35 * (1 - q.press),
        0,
        q.rise,
      );
      B.chest.multiplyMatrices(B.hips, M);
      const shut = 0.6 - q.open;
      about(M, AT.hinge[0], AT.hinge[1], 0, shut * (shut > 0 ? 0.55 : 0.75), 1, 1, 1, 0, 0.1 * shut, 0, q.skew * side);
      B.jaw.multiplyMatrices(B.chest, M);
      about(
        M,
        AT.brow[0],
        AT.brow[1],
        0,
        -shut * (shut > 0 ? 0.3 : 0.2) + 0.16 * q.curl,
        1,
        1,
        1,
        0,
        0,
        0,
        q.skew * side * 0.5,
      );
      B.snout.multiplyMatrices(B.chest, M);
      // its face is turned a little to whoever looks: so one sees both corners of its mouth, not in on this side and out into the sky on the other
      face
        .makeTranslation(0.7, 0, 0)
        .multiply(Q.makeRotationY(-FACING * side))
        .multiply(Q.makeTranslation(-0.7, 0, 0));
      B.jaw.multiply(face);
      B.snout.multiply(face);
      about(M, AT.neck[0], AT.neck[1], 0, clamp((aim - q.lean - q.chest - 1.1) * 0.75, -1.25, 0.5));
      B.neck.multiplyMatrices(B.chest, M);
      about(M, 0.8, 0.8, 0, 0, 1 + 0.12 * q.belly, 1, 1 + 0.1 * q.belly, 0, -0.1 * q.belly);
      B.belly.multiplyMatrices(B.chest, M);
      about(M, AT.tail[0], AT.tail[1], 0, q.tail);
      B.tail.multiplyMatrices(B.hips, M);
      for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1,
          [fx, fy, turn, flat, wide] = q.fist[side > 0 ? i : 1 - i], // the first is always the one on our side
          F = B['fist' + i];
        // the fists do not go by the body: they stand where they stand
        about(
          F,
          AT.fist[0],
          AT.fist[1],
          s * AT.fist[2],
          turn,
          1.1 + 0.35 * flat,
          1.1 - 0.55 * flat,
          1.1 + 0.3 * flat,
          fx + q.x + HOME[0],
          fy + (0.1 - 0.55 * flat) * AT.fist[1],
          s * (wide + HOME[1]),
        );
        a0.set(AT.shoulder[0], AT.shoulder[1], s * AT.shoulder[2]);
        b0.set(AT.fist[0] - 0.08, AT.fist[1] + 0.2, s * AT.fist[2]);
        a1.copy(a0).applyMatrix4(B.chest);
        b1.copy(b0).applyMatrix4(F);
        const long = clamp(a1.distanceTo(b1) / a0.distanceTo(b0), 0.25, 2.6),
          thin = clamp(1 / Math.sqrt(long), 0.7, 1.35);
        frame(U, a0, b0).transpose();
        frame(V, a1, b1);
        B['arm' + i]
          .makeTranslation(a1.x, a1.y, a1.z)
          .multiply(V)
          .multiply(Q.makeScale(long, thin, thin))
          .multiply(U)
          .multiply(Q.makeTranslation(-a0.x, -a0.y, -a0.z));
        const [kick, lift] = q.nub[side > 0 ? i : 1 - i];
        about(M, AT.nub[0], AT.nub[1], s * AT.nub[2], -kick, 1, 1, 1, -0.12 * Math.max(0, kick), lift);
        B['nub' + i].multiplyMatrices(B.hips, M);
      }
      // nothing goes into the ground: whoever leans keeps his chin up
      crown.set(AT.crown[0], AT.crown[1] - 0.1, 0).applyMatrix4(B.neck);
      bellows.lay(
        FINS.map((_, i) => ({
          // the front one leads, the others come after
          puff: q.puff * (torn[i] ? 0.5 : 1) - 0.06 * i,
          trail: q.trail,
          torn: torn[i] ?? 0,
        })),
        move,
      );
      lick.lay(B.jaw, q.loll, q.wag, side, q.open);
    },
    eye: eyeOn(),
  };
}
