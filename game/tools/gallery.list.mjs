// What the gallery shows of the game itself. See tools/gallery.mjs for what each field does.
const me = ['me', 0, 0.55, 2.5], gym = (id, dx = 0) => ({ level: 'cast', at: [id, dx] });
const act = (id, name, sec = 3.2, more = {}) => ({ id, ...gym('goat', 1.2), cam: me, js: `w.hero.mode='held';w.hero.act='${name}';`, each: `w.hero.mode='held';w.hero.act='${name}';`, do: `w${sec}`, ...more });
const pal = (id, who, mode, sec = 3, more = {}) => ({ id, ...gym(who, -1.7), cam: [who, -0.5, 0.6, 3], js: `w.things.find(t=>t.def.id==='${who}').data.force='${mode}';`, pre: 'w0.6', do: `w${sec}`, ...more });
export const CLIPS = [
  // ---- Thumbsquish: moves
  { id: 'hero-run', ...gym('goat'), cam: ['me', 0.3, 0.6, 3], pre: 'r0.6', do: 'r2' },
  { id: 'hero-idle', ...gym('goat', 1.2), cam: me, pre: 'w1', do: 'w6' },
  { id: 'hero-jump', ...gym('goat', 1.2), cam: ['me', 0, 1.1, 3.9], do: 'w0.4 j0.35 w1.2 r+j0.35 r0.6 w0.6' },
  { id: 'hero-spring', ...gym('goat', 1.2), cam: ['me', 0, 1.8, 5.2], do: 'w0.3 s0.7 s+j0.1 j0.4 w1.5' },
  { id: 'hero-press', ...gym('goat', 1.2), cam: me, do: 'w0.4 s1.1 s+r1 w0.9' },
  { id: 'hero-slam', ...gym('goat', 1.2), cam: ['me', 0, 1.1, 4], do: 'w0.2 j0.35 s0.7 w1.2' },
  { id: 'hero-throw', ...gym('goat', 0), still: true, cam: ['me', 2.4, 1.1, 7], do: 'w0.2 t0.12 w0.9 t0.12 w0.9 t0.12 w1' },
  { id: 'hero-call', ...gym('goat', 0), still: true, cam: ['me', 2.4, 1.1, 7], pre: 't0.12 w0.6 t0.12 w0.6 t0.12 w0.8', do: 'w0.3 c0.1 w2.4' },
  { id: 'hero-sizes', ...gym('goat', 0), cam: ['me', 0, 0.5, 2.4], do: 'w0.4', each: `const n=5-Math.min(4,Math.floor(k/0.9));w.hero.size=n;`, do: 'w5.2' },
  { id: 'hero-small', ...gym('goat', 0), size: 1, cam: ['me', 0.2, 0.75, 3], pre: 'w0.4', do: 'w0.7 r1.1 r+j0.25 r0.6 w0.8' },
  { id: 'hero-ow', at: ['wire1', -1.7], cam: ['me', 0, 0.6, 3.4], pre: 'w0.9', do: 'w0.2 r0.5 w1.9' },
  // ---- Thumbsquish: acting
  act('act-asleep', 'asleep'), act('act-wake', 'wake', 4.2), act('act-wonder', 'wonder'), act('act-peek', 'peek', 3.4), act('act-cheer', 'cheer', 2.9), act('act-sad', 'sad'), act('act-effort', 'effort', 2.7), act('act-pretend', 'pretend'), act('act-thumb', 'thumb', 3), act('act-squished', 'squished', 3.6),
  // ---- the offcuts and the white one
  ...['crust', 'cutout', 'slice'].flatMap((n, k) => [pal(`${n}-need`, `f${k + 1}`, 'need'), pal(`${n}-ask`, `f${k + 1}`, 'ask', 3.4), pal(`${n}-glad`, `f${k + 1}`, 'glad', 3.4, { js: `const t=w.things.find(t=>t.def.id==='f${k + 1}');t.on=1;t.data.force='glad';` })]),
  { id: 'finial', ...gym('fin', -2), cam: ['fin', -0.6, 0.7, 3], do: 'w0.4 r0.25 w0.5 j0.3 s0.4 w1.8' },
  { id: 'crust-give', bot: [81.6, 85.6] },
  // ---- things in the world
  { id: 'plate', at: ['plate1', -0.9], cam: ['plate1', 1.3, 1.2, 5.2], do: 'w0.3 r0.3 w1.6 s0.2 s+t0.12 w1.4', still: true },
  { id: 'sponge', at: ['sponge1', 0, 1.6], cam: ['sponge1', 0, 2.2, 7], do: 'w1.2 j2 w0.8' },
  { id: 'wire', at: ['wire1', -4], cam: ['wire1', 0, 0.6, 3], do: 'w3.4' },
  { id: 'fall', at: ['slip1', -2.4], cam: ['slip1', 0, -3.6, 5.6], js: `w.hero.y=3.45`, do: 'w3' },
  { id: 'step', at: ['hint-throwUp4', -0.4], cam: ['hint-throwUp4', 0.4, 0.8, 5], do: 'w0.3 u0.1 u+t0.12 w0.7 r+j0.35 r0.2 w1' },
  { id: 'ridge', bot: [142, 146.5] },
  { id: 'tools', at: ['check-pan', -9], cam: ['print-rib', 0, -0.9, 5.6], do: 'w2.4' },
  { id: 'label', at: ['check-porch', -1.2], cam: ['check-porch', -0.3, 0.6, 3.4], do: 'w0.3 r0.18 w2' },
  { id: 'moth', at: [{ shell: 'in', u: 0.3, y: 2.4 }, 0], cam: ['me', 0.8, 1.6, 5.4], pre: 'w2', do: 'w1.2 r1 w2' },
  { id: 'water', at: [{ shell: 'in', u: 3.0, y: 2.4 }, 0], cam: ['me', 0, 1, 4], pre: 'w1.5', do: 'w1 r1.4 w1' },
  // ---- places
  { id: 'place-front', at: ['check-pan', -1], cam: [{ shell: 'out', u: 0, y: 0 }, 0, 6, 15], do: 'w3' },
  { id: 'place-whole', at: ['check-pan', -1], cam: [{ shell: 'out', u: 0, y: 12 }, 0, 0.5, 34], each: `window.__a=(window.__a??0)+0.012;w.shot={shell:'out',u:window.__a,y:12.5,view:34,rate:9}`, do: 'w5' },
  { id: 'place-dry', at: ['crust', -4], cam: ['crust', 0, 0.5, 9], do: 'w3' },
  { id: 'place-handle', at: ['cutout', -3], cam: ['cutout', 0, 0, 10], do: 'w3' },
  { id: 'place-slip', at: ['plate2', -1], cam: ['plate2', 1, 1.5, 10], do: 'w3' },
  { id: 'place-inside', at: [{ shell: 'in', u: 0.5, y: 2.4 }, 0], cam: [{ shell: 'in', u: 0.5, y: 6 }, 0, 0, 11], pre: 'w1', do: 'w3' },
  { id: 'place-moon', at: ['moonbeam', -1.5], cam: ['moonbeam', 0, 4, 10], pre: 'w1', do: 'w3' },
  { id: 'place-neck', at: ['check-neck', 0], cam: ['check-neck', 0, 2, 9], do: 'w3' },
  { id: 'place-under', at: ['pedal', -3], cam: ['pedal', 0, 1.8, 6.4], do: 'w3' },
  { id: 'place-shelf', at: ['vase2', -2.4], cam: ['bowl2', 0, 1.6, 8], do: 'w3' },
  // ---- drawings on the wall
  ...['goat', 'making', 'forgotten', 'shelf', 'wheel', 'fish', 'birds', 'runner', 'hands', 'zfriends', 'zfinial', 'znight', 'zherd'].map((id) => ({ id: `draw-${id.replace(/^z/, '')}`, ...gym(id, -3.4), cam: ['me', 0.5, 1.0, 3.9], do: 'r1.8 w0.3 l0.9' })),
  ...['run', 'jump', 'press', 'crawl', 'spring', 'slam', 'throwUp', 'call', 'plate', 'gift', 'pull', 'wire', 'where'].map((a) => ({ id: `sign-${a}`, ...gym(`h${a}`, 0), js: `w.hero.y=w.things.find(t=>t.def.id==='h${a}').y<9?5.05:10.05`, cam: [`h${a}`, 0, 0.72, 2.5], do: `w${{ wire: 3.4, plate: 2.4, gift: 2.6, throwUp: 2.6, pull: 2.2, spring: 1.8, where: 1.4 }[a] ?? 2}` })),
  ...['maker', 'sun', 'cat', 'balloon', 'snail', 'flower', 'hedgehog', 'whale', 'snowman', 'bag', 'clock', 'moon', 'called'].map((a) => ({ id: `memory-${a}`, ...gym(`p${a}`, 0), cam: [`p${a}`, 0, 1.3, 4.2], do: 's1 w6', poster: 0.8 })),
  // ---- the story, as the bot plays it
  ...[['wake', 7.6, 13], ['lookup', 13, 17], ['gift-cutout', 25.4, 31.6], ['outline', 34.5, 38.4], ['finished', 42.6, 46.6], ['gift-slice', 58.8, 65.6], ['gift-crust', 83.6, 90.4], ['pedal', 150.8, 154.6], ['rise', 158, 163], ['wobble', 182.5, 189.3], ['shelf', 190, 193.3], ['mirror', 193.4, 196], ['lookback', 196.6, 199.4], ['thumb', 205, 210], ['squish', 211.6, 218], ['end', 218.4, 224]].map(([n, a, b]) => ({ id: `story-${n}`, bot: [a, b] })),
  // the last one of all: it takes the shelves away from under him, and the page is used again
  { id: 'hero-splat', level: 'cast', at: [{ shell: 'out', u: 1.0, y: 0 }, 0], still: true, cam: ['me', 0, 0.9, 3.6], js: `const o=w.level.shells.out;w.level={...w.level,shells:{...w.level.shells,out:{...o,ledges:[o.ledges[0]]}}};`, each: `if(k<0.09)Object.assign(w.hero,{y:9,vy:0,on:null,mode:'air'});`, do: 'w4.6' },
];
