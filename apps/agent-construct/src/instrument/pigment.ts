import * as T from 'three';

/**
 * Deterministic painted tiles for stone and jade. They are computed in plain
 * JavaScript (no canvas, no network) and multiplied with the baked vertex
 * colours, so the broad washes stay in COLOR_0 while hairline craquelure,
 * seam dust and brush grain live in one small tileable map that the GLB embeds.
 */
export type Pigment='stone'|'jade';

function rng(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const fract=(x:number)=>x-Math.floor(x);
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

/** Periodic value noise on an n×n lattice, so every layer tiles seamlessly. */
function lattice(n:number,seed:number){
  const r=rng(seed),v=Float32Array.from({length:n*n},r);
  return (u:number,w:number)=>{
    const x=fract(u)*n,y=fract(w)*n,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),a=ix%n,b=(ix+1)%n,c=iy%n,d=(iy+1)%n;
    const top=v[c*n+a]+(v[c*n+b]-v[c*n+a])*sx,bottom=v[d*n+a]+(v[d*n+b]-v[d*n+a])*sx;
    return top+(bottom-top)*sy;
  };
}

/** Jittered cells on a torus: nearest distance, edge distance and the owning cell. */
function cells(n:number,seed:number){
  const r=rng(seed),sites=new Float32Array(n*n*3);
  for(let i=0;i<n*n;i++){sites[i*3]=(i%n+.12+r()*.76)/n;sites[i*3+1]=(Math.floor(i/n)+.12+r()*.76)/n;sites[i*3+2]=r();}
  // One reused result keeps a million-texel bake free of allocations.
  const out={f1:0,edge:0,owner:0};
  return (u:number,w:number)=>{
    const fu=fract(u),fw=fract(w),cx=Math.floor(fu*n),cy=Math.floor(fw*n);
    let f1=9,f2=9,owner=0;
    for(let dy=-1;dy<=1;dy++){
      const gy=cy+dy,row=((gy+n)%n)*n,oy=gy<0?-1:gy>=n?1:0;
      for(let dx=-1;dx<=1;dx++){
        const gx=cx+dx,s=(row+(gx+n)%n)*3;
        // Wrap the neighbouring site beside the queried cell, so distances tile.
        const ex=fu-sites[s]-(gx<0?-1:gx>=n?1:0),ey=fw-sites[s+1]-oy,d=ex*ex+ey*ey;
        if(d<f1){f2=f1;f1=d;owner=sites[s+2];}else if(d<f2)f2=d;
      }
    }
    const a=Math.sqrt(f1);out.f1=a*n;out.edge=(Math.sqrt(f2)-a)*n;out.owner=owner;return out;
  };
}

function painted(kind:Pigment,size:number){
  const data=new Uint8Array(size*size*4);
  const warp=lattice(6,kind==='stone'?11:23),warp2=lattice(6,kind==='stone'?17:29);
  const wash=lattice(5,kind==='stone'?31:37),blot=lattice(13,kind==='stone'?41:43);
  const grain=lattice(64,kind==='stone'?53:59),fleck=lattice(128,61),gap=lattice(9,67);
  const coarse=cells(kind==='stone'?6:9,kind==='stone'?71:73),fine=cells(kind==='stone'?15:19,kind==='stone'?79:83);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    // A slow hand-drawn wobble keeps cracks from reading as a computed lattice.
    const wu=u+(warp(u,v)-.5)*.06+(blot(u*1.3+.2,v*1.3)-.5)*.018,wv=v+(warp2(u,v)-.5)*.06+(blot(u*1.3,v*1.3+.4)-.5)*.018;
    const tone=.72*wash(u,v)+.28*blot(u,v);
    // Strokes follow one direction, like a dry brush dragged across a slab.
    const brush=grain(u*.35,v*1.9+.3*wash(u,v));
    let r=1,g=1,b=1;
    if(kind==='stone'){
      const big=coarse(wu,wv);
      // Many joints fade out; real craquelure is broken, not every edge is drawn.
      const reach=smooth(.46,.70,gap(u,v)*.8+big.owner*.35);
      const width=.016+big.owner*.026;
      const crack=(1-smooth(width*.35,width,big.edge))*reach;
      // Hairlines only occupy a few patches; skip the cell search elsewhere.
      const hairMask=smooth(.58,.80,gap(u+.5,v+.27));
      const hair=hairMask>0?(1-smooth(.006,.020,fine(wu+.31,wv+.17).edge))*hairMask*.35:0;
      // Dust settles in a soft halo either side of the fracture.
      const dust=(1-smooth(.02,.15,big.edge))*.12*reach;
      const speck=smooth(.82,.92,fleck(u,v))*.10;
      const lift=.965+(tone-.5)*.12+(brush-.5)*.05+(big.owner-.5)*.03;
      const dark=Math.min(.7,crack*.50+hair*.30+dust+speck);
      // Cracks and dust are warm umber, not a neutral black multiply.
      r=lift*(1-dark*.92);g=lift*(1-dark*.98);b=lift*(1-dark*1.08);
    }else{
      // Dense jade: irregular tesserae with darker grout and cloudy inclusions.
      const tile=coarse(wu*1.0,wv*1.0),vein=fine(wu*.6+.2,wv*.6+.4);
      const grout=(1-smooth(.025,.075,tile.edge))*.30;
      const cloud=(tone-.5)*.20+(tile.owner-.5)*.11;
      const veinLine=(1-smooth(.01,.04,vein.edge))*smooth(.5,.8,gap(u,v))*.18;
      const lift=.95+cloud+(brush-.5)*.05+smooth(.86,.95,fleck(u,v))*.10;
      r=lift*(1-grout*1.05)+veinLine*.22;g=lift*(1-grout*.90)+veinLine*.30;b=lift*(1-grout*.95)+veinLine*.26;
    }
    const i=(y*size+x)*4;
    data[i]=Math.round(255*Math.min(1,Math.max(0,r)));data[i+1]=Math.round(255*Math.min(1,Math.max(0,g)));
    data[i+2]=Math.round(255*Math.min(1,Math.max(0,b)));data[i+3]=255;
  }
  return data;
}

const cache=new Map<Pigment,T.DataTexture>();
const fireCache=new Map<'core'|'spire',T.DataTexture>();
/** Shared map; absent outside the browser so headless tests stay canvas-free. */
export function pigmentMap(kind:Pigment){
  if(typeof document==='undefined')return null;
  let texture=cache.get(kind);
  if(!texture||!texture.image){
    // 768 texels per 0.86-unit tile resolves hairlines at close range while the
    // one-time bake stays near a quarter second on a laptop.
    const size=kind==='stone'?768:512;
    texture=new T.DataTexture(painted(kind,size),size,size,T.RGBAFormat);
    texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;
    texture.anisotropy=4;texture.name='painted-'+kind;texture.needsUpdate=true;cache.set(kind,texture);
  }
  return texture;
}
/** Internal crystal luminescence ramp: blazing mint-emerald heart/root to deep imperial pine tips. */
export function crystalFireMap(kind:'core'|'spire'){
  if(typeof document==='undefined')return null;
  let tex=fireCache.get(kind);
  if(!tex||!tex.image){
    const w=64,h=128,data=new Uint8Array(w*h*4),shimmer=lattice(6,kind==='core'?97:109);
    const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/(h-1),n=(shimmer(u,v*2)-.5)*.10;
      // 'core': 0 at blazing equatorial heart, 1 at polar culets. 'spire': 0 at glowing socket root, 1 at sharp apex.
      const d=Math.min(1,Math.max(0,(kind==='core'?Math.abs(v-.5)*2:v)+n));
      let r:number,g:number,b:number;
      if(kind==='core'){
        if(d<.24){const t=smooth(0,.24,d);r=lerp(.60,.06,t);g=lerp(1.0,.80,t);b=lerp(.86,.56,t);}
        else if(d<.62){const t=smooth(.24,.62,d);r=lerp(.06,.028,t);g=lerp(.80,.46,t);b=lerp(.56,.34,t);}
        else{const t=smooth(.62,1,d);r=lerp(.028,.014,t);g=lerp(.46,.20,t);b=lerp(.34,.15,t);}
      }else{
        if(d<.32){const t=smooth(0,.32,d);r=lerp(.58,.08,t);g=lerp(1.0,.82,t);b=lerp(.88,.56,t);}
        else{const t=smooth(.32,1,d);r=lerp(.08,.022,t);g=lerp(.82,.26,t);b=lerp(.56,.19,t);}
      }
      const i=(y*w+x)*4;
      data[i]=Math.round(r*255);data[i+1]=Math.round(g*255);data[i+2]=Math.round(b*255);data[i+3]=255;
    }
    tex=new T.DataTexture(data,w,h,T.RGBAFormat);
    tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.wrapT=T.ClampToEdgeWrapping;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
    tex.name='crystal-fire-'+kind;tex.needsUpdate=true;fireCache.set(kind,tex);
  }
  return tex;
}
export function paintedPixels(kind:Pigment,size=128){return painted(kind,size);}
