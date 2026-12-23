// Run with Node 20+ and ImageMagick 6 (convert) from this directory.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const materials = [["shorestone-wet",0.17,0.7],["brick",0.68,1.3],["ochre",0.49,0.8],["oxblood",0.39,1.25],["moss",0.94,1.7],["mass",0.64,0.85],["rope",0.84,1.25],["wood",0.74,1.2],["basalt",0.23,1.1],["jelly",0.21,0.55],["foam",0.54,0.85],["water",0.12,1.5],["hide",0.63,0.9],["eye",0.24,0.4],["iris",0.18,0.2],["copper",0.43,0.9],["strata",0.68,1.2],["rope-alternate",0.84,1.25],["wood-alternate",0.74,1.2],["shorestone",0.29,1],["skin",0.7,0.5],["berry",0.37,0.6]];
const N=1024, overlap=128, M=N+overlap;
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
const at=(x,y)=>(y & (N-1))*N+(x & (N-1));
function weights(x) {
  if (x>=overlap) return [[x,1]];
  const t=(1-Math.cos(Math.PI*x/overlap))/2;
  return [[x,t],[x+N,1-t]];
}
const wx=Array.from({length:N},(_,x)=>weights(x));
function bake([id,roughness,gain]){
  const dir='tiles/'+id;
  mkdirSync(dir,{recursive:true});
  const decal=id==='iris';
  const size=decal?N:M;
  const raw=execFileSync('convert',['source/'+id+'.png','-resize',size+'x'+size+'!','-depth','8','rgb:-'],{maxBuffer:8e6});
  const color=Buffer.alloc(N*N*3), height=new Float32Array(N*N);
  const normal=Buffer.alloc(N*N*3), rough=Buffer.alloc(N*N);
  function save(key,buf,gray=false){
    const args=['-size',N+'x'+N,'-depth','8',gray?'gray:-':'rgb:-'];
    if(key==='color') args.push('-quality','94');
    else args.push('-define','webp:lossless=true');
    execFileSync('convert',[...args,dir+'/'+key+'.webp'],{input:buf});
  }
  if(decal){save('color',raw);return;}
  // Overlap opposite edges using a raised cosine. Adjacent boundary pixels
  // come from neighboring samples in the original field.
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=at(x,y);
    for(let c=0;c<3;c++){
      let v=0;
      for(const [u,a] of wx[x])for(const [v0,b] of wx[y])v+=raw[3*(v0*M+u)+c]*a*b;
      color[3*i+c]=clamp(v);
    }
    height[i]=(color[i*3]*.25+color[i*3+1]*.6+color[i*3+2]*.15)/255;
  }
  if(id==='foam'||id==='water'){
    save(id==='foam'?'opacity':'height',Buffer.from(height.map(v=>clamp(v*255))),true);
    if(id==='foam')return;
  }else {
    save('color',color);
    // Normalize fine relief around mid-grey. Separate pigment from height as far
    // as possible by subtracting a local average at several radii.
    const relief=Buffer.alloc(N*N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      let avg=0;
      for(const d of [2,5,13,29])for(const [a,b] of [[d,0],[0,d],[d,d],[d,-d]]) avg+=(height[at(x+a,y+b)]+height[at(x-a,y-b)])/32;
      relief[at(x,y)]=clamp(128+350*(height[at(x,y)]-avg));
    }
    save('height',relief,true);
    for(let i=0;i<height.length;i++)height[i]=relief[i]/255;
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=at(x,y);
    let dx=0,dy=0,h=0;
    for(const d of [1,3,8]){
      const l=height[at(x-d,y)], r=height[at(x+d,y)], t=height[at(x,y-d)], b=height[at(x,y+d)];
      dx+=(l-r)/d; dy+=(b-t)/d; h+=(l+r+t+b)/12;
    }
    const k=gain*(id==='water'?6:2);
    const z=1/Math.hypot(dx*k,dy*k,1);
    normal[i*3]=clamp(127.5*(1+dx*k*z));
    normal[i*3+1]=clamp(127.5*(1+dy*k*z));
    normal[i*3+2]=clamp(127.5*(1+z));
    rough[i]=clamp(255*(roughness+Math.max(-.1,Math.min(.1,(h-height[i])*.85))));
  }
  if(process.env.NORMALS)save('normal',normal);
  if(['wood','shorestone-wet','shorestone','basalt','brick','oxblood','ochre','rope','strata'].includes(id))save('roughness',rough,true);
}
for(const m of materials)if(process.argv.length===2||process.argv.slice(2).includes(m[0]))bake(m);


// Horizontal wrap only, leaving vertical sky gradients intact.
for(const id of ['sky-canyon-loop','sky-canyon','sky-shore']){
  if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue;
  const w=2016,h=672,extra=156;
  const raw=execFileSync('convert',['source/'+id+'.png','-resize',(w+extra)+'x'+h+'!','-depth','8','rgb:-'],{maxBuffer:8e6});
  const rgb=Buffer.alloc(w*h*3);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=x>=extra?1:(1-Math.cos(Math.PI*x/extra))/2;
    for(let c=0;c<3;c++){
      const j=(y*(w+extra)+x)*3+c;
      rgb[(y*w+x)*3+c]=t===1?raw[j]:clamp(raw[j]*t+raw[j+w*3]*(1-t));
    }
  }
  execFileSync('convert',['-size',w+'x'+h,'-depth','8','rgb:-','-define','webp:lossless=true','tiles/'+id+'.webp'],{input:rgb});
}
