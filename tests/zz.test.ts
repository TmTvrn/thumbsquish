import {createRequire} from 'module';const require=createRequire(import.meta.url);
import {it} from 'vitest';import {alone} from './waxbox';import {go,to} from './players/hands';import {pull} from './players/pulling';import * as d from '../src/journey/places/drips/level';import * as r from '../src/journey/places/roots/level';
it('x',()=>{const w=alone(d.level,1.2,0,13),f=()=>`${w.hero.u.toFixed(1)},${w.hero.y.toFixed(1)}@${w.hero.on}`;const o:string[]=[];
pull(w,8.5);o.push(f());pull(w,1);o.push(f());pull(w,8.5);o.push(f());for(let k=0;k<8;k++){pull(w,1,()=>false,.3);o.push(f())}
o.push('--off the last ridge, x held only, and with jump');
for(const size of [13,4,1]) for(const j of [false,true]) for (const end of [96.6]){const v=alone(r.level,89.8,8.6,size);pull(v,end+.5,q=>!q.hero.on||q.hero.u>end-.2);const s=`${v.hero.u.toFixed(1)},${v.hero.y.toFixed(1)}`;let peak=0;
 for(const y of [12,11.6]) {go(v,3,{x:1,jump:j},q=>{peak=Math.max(peak,q.hero.y);return q.hero.vy<0&&q.hero.y<=y});o.push(`${size} jump ${j} from ${s} at y${y}: u ${v.hero.u.toFixed(1)} peak ${peak.toFixed(1)} vx ${v.hero.vx.toFixed(1)}`)}}
require('fs').writeFileSync('/tmp/claude-0/s/057742258598/scratchpad/o',o.join('\n'))})
import {solve} from './players/gongs';import * as g from '../src/journey/places/gongs/level';import {step} from '../src/rules';
it('g',()=>{const w=alone(g.level,-7,0,13);const o:string[]=[];let n=0;const s=w.level.script!;w.level.script=(q,dt)=>{s(q,dt);if(n++%180===0)o.push(`${q.hero.u.toFixed(1)},${q.hero.y.toFixed(1)}@${q.hero.on}/${q.hero.size}`)};o.push(String(solve(w)));require('fs').writeFileSync('/tmp/claude-0/s/057742258598/scratchpad/o',o.join(' '))})
