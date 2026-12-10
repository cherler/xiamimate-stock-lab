import * as T from 'three';

type XY=[number,number];
export type SurfacePoint=(x:number,y:number,depth:number)=>[number,number,number];

/** Closed, outward-wound facets. Single tip vertices avoid zero-area triangles. */
export function cutCrystal(radius:number,height:number,sides=10){
  const positions:number[]=[0,-height*.5,0],indices:number[]=[];
  const rings=[[.48,-.32,-.045],[1,-.07,0],[.88,.27,.055],[.43,.40,.02]];
  for(const [r,y,twist] of rings)for(let i=0;i<sides;i++){
    const a=i*Math.PI*2/sides+twist;
    positions.push(Math.sin(a)*r*radius,y*height,Math.cos(a)*r*radius);
  }
  const tip=positions.length/3;positions.push(radius*.04,height*.5,0);
  for(let i=0;i<sides;i++){
    const next=(i+1)%sides;
    indices.push(0,1+next,1+i);
    for(let j=0;j<rings.length-1;j++){
      const a=1+j*sides+i,b=1+j*sides+next,c=a+sides,d=b+sides;
      indices.push(a,b,c,b,d,c);
    }
    indices.push(tip,1+(rings.length-1)*sides+i,1+(rings.length-1)*sides+next);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}

type XYZ3=[number,number,number];
type Plane=[number,number,number,number]; // unit normal (nx,ny,nz) and offset d: n·x <= d

function unitPlane(nx:number,ny:number,nz:number,d:number):Plane{
  const len=Math.hypot(nx,ny,nz)||1;return [nx/len,ny/len,nz/len,d/len];
}

/**
 * Exact 3D half-space convex clipper. Preserves shared edge vertices and opposite
 * half-edge winding at every cut, yielding 100% planar gemstone facets and a
 * watertight outward-wound manifold with optional optical ridge chamfers.
 */
function clipGemSolid(planes:Plane[],bevelWidth=0){
  const s=3.0;
  const verts:XYZ3[]=[[-s,-s,-s],[s,-s,-s],[s,s,-s],[-s,s,-s],[-s,-s,s],[s,-s,s],[s,s,s],[-s,s,s]];
  let faces:{loop:number[];plane:Plane}[]=[
    {loop:[4,5,6,7],plane:[0,0,1,s]},{loop:[1,0,3,2],plane:[0,0,-1,s]},
    {loop:[5,1,2,6],plane:[1,0,0,s]},{loop:[0,4,7,3],plane:[-1,0,0,s]},
    {loop:[7,6,2,3],plane:[0,1,0,s]},{loop:[0,1,5,4],plane:[0,-1,0,s]}
  ];
  const applyPlane=(pl:Plane)=>{
    const [nx,ny,nz]=pl;let d=pl[3];
    let dist=verts.map(([x,y,z])=>nx*x+ny*y+nz*z-d);
    while(dist.some(v=>Math.abs(v)<1e-7)){d+=1.37e-6;dist=verts.map(([x,y,z])=>nx*x+ny*y+nz*z-d);}
    if(dist.every(v=>v<0))return;
    const edgeMid=new Map<string,number>(),nextOnCap=new Map<number,number>();
    const cut=(a:number,b:number)=>{
      const lo=Math.min(a,b),hi=Math.max(a,b),key=lo+':'+hi;
      const hit=edgeMid.get(key);if(hit!==undefined)return hit;
      const da=dist[lo],db=dist[hi],t=da/(da-db),va=verts[lo],vb=verts[hi];
      const idx=verts.length;
      verts.push([va[0]+(vb[0]-va[0])*t,va[1]+(vb[1]-va[1])*t,va[2]+(vb[2]-va[2])*t]);
      dist.push(0);edgeMid.set(key,idx);return idx;
    };
    const nextFaces:{loop:number[];plane:Plane}[]=[];
    for(const f of faces){
      const lp=f.loop,kept:number[]=[];let cStart=-1,cEnd=-1;
      for(let i=0;i<lp.length;i++){
        const a=lp[i],b=lp[(i+1)%lp.length],inA=dist[a]<0,inB=dist[b]<0;
        if(inA)kept.push(a);
        if(inA!==inB){const m=cut(a,b);kept.push(m);if(inA)cStart=m;else cEnd=m;}
      }
      if(kept.length>=3){
        nextFaces.push({loop:kept,plane:f.plane});
        if(cStart>=0&&cEnd>=0)nextOnCap.set(cEnd,cStart);
      }
    }
    if(nextOnCap.size>=3){
      const start=nextOnCap.keys().next().value as number,cap=[start];
      for(let guard=0;guard<=nextOnCap.size;guard++){
        const nxt=nextOnCap.get(cap[cap.length-1]);
        if(nxt===undefined||nxt===start)break;cap.push(nxt);
      }
      if(cap.length>=3)nextFaces.push({loop:cap,plane:[nx,ny,nz,d]});
    }
    faces=nextFaces;
  };
  for(const pl of planes)applyPlane(pl);
  // Extract clean primary ridges before adding narrow optical edge chamfers.
  const ridges:[XYZ3,XYZ3][]=[],seenRidge=new Set<string>();
  const faceByEdge=new Map<string,Plane>();
  for(const f of faces)for(let i=0;i<f.loop.length;i++){
    const a=f.loop[i],b=f.loop[(i+1)%f.loop.length],key=Math.min(a,b)+':'+Math.max(a,b);
    const other=faceByEdge.get(key);
    if(!other)faceByEdge.set(key,f.plane);
    else{
      const dot=other[0]*f.plane[0]+other[1]*f.plane[1]+other[2]*f.plane[2];
      if(dot<.985&&!seenRidge.has(key)){seenRidge.add(key);ridges.push([verts[a],verts[b]]);}
    }
  }
  if(bevelWidth>0){
    const bevelPlanes:Plane[]=[];const pairSeen=new Set<string>();
    for(const f of faces)for(let i=0;i<f.loop.length;i++){
      const a=f.loop[i],b=f.loop[(i+1)%f.loop.length],key=Math.min(a,b)+':'+Math.max(a,b);
      if(pairSeen.has(key))continue;
      const other=faceByEdge.get(key);
      if(other&&other!==f.plane){
        const sx=other[0]+f.plane[0],sy=other[1]+f.plane[1],sz=other[2]+f.plane[2],len=Math.hypot(sx,sy,sz);
        if(len>.35&&len<1.97){
          const va=verts[a],dEdge=(sx*va[0]+sy*va[1]+sz*va[2])/len;
          bevelPlanes.push([sx/len,sy/len,sz/len,dEdge-bevelWidth]);pairSeen.add(key);
        }
      }
    }
    for(const bp of bevelPlanes)applyPlane(bp);
  }
  // Compact used vertices and triangulate convex planar polygons cleanly.
  const remap=new Map<number,number>(),positions:number[]=[],indices:number[]=[];
  const idxOf=(v:number)=>{
    let k=remap.get(v);if(k===undefined){k=positions.length/3;positions.push(...verts[v]);remap.set(v,k);}return k;
  };
  for(const f of faces){
    const c0=idxOf(f.loop[0]);
    for(let i=1;i<f.loop.length-1;i++)indices.push(c0,idxOf(f.loop[i]),idxOf(f.loop[i+1]));
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return {geometry:geo,ridges};
}

/** Brilliant staggered-kite octahedral emerald diamond + primary facet ridges. */
export function imperialCoreCrystal(chamfer=.0055){
  const planes:Plane[]=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,b=(i+.5)*Math.PI/4,g=.515+(i%2)*.007,k=.456+(i%2)*.007;
    // Angled knife-edge bezel girdle (no barrel cylinder walls!)
    planes.push(unitPlane(Math.sin(a)*.971,.24,Math.cos(a)*.971,g));
    planes.push(unitPlane(Math.sin(a)*.971,-.24,Math.cos(a)*.971,g));
    // Staggered 22.5-deg brilliant crown & pavilion planes slice interlocking diamond kites & triangles
    planes.push(unitPlane(Math.sin(b)*.780,.626,Math.cos(b)*.780,k));
    planes.push(unitPlane(Math.sin(b)*.780,-.626,Math.cos(b)*.780,k));
    // Polar star facets converging cleanly into the golden lotus claw settings
    planes.push(unitPlane(Math.sin(a)*.550,.835,Math.cos(a)*.550,.478));
    planes.push(unitPlane(Math.sin(a)*.550,-.835,Math.cos(a)*.550,.478));
  }
  planes.push(unitPlane(0,1,0,.555),unitPlane(0,-1,0,.555));
  return clipGemSolid(planes,chamfer);
}

/** Seeded natural quartz/emerald obelisk: razor-pointed trigonal/hexagonal apex & crisp planar facets. */
export function grownCrystal(radius:number,height:number,seed:number,sides=6){
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const leanX=(random()-.5)*.12,leanZ=(random()-.5)*.12,planes:Plane[]=[];
  const px=leanX*radius*.3,pz=leanZ*radius*.3;
  for(let i=0;i<sides;i++){
    const a=i*Math.PI*2/sides+(random()-.5)*.07;
    const nx=Math.sin(a),nz=Math.cos(a),dPrism=radius*(.86+random()*.16);
    planes.push(unitPlane(nx-leanX*.22,.035,nz-leanZ*.22,dPrism));
    // Steep quartz rhombohedral termination planes converging to a needle-sharp chisel apex
    const major=i%2===0,ny=major?.50:.56,nr=Math.sqrt(1-ny*ny);
    const py=height*(.492+(major?0:.022)+random()*.010);
    planes.push(unitPlane(nx*nr,ny,nz*nr,nx*nr*px+ny*py+nz*nr*pz));
    planes.push(unitPlane(nx*.68,-.73,nz*.68,height*.36*(.90+random()*.10)));
  }
  // Safety bounds outside the true quartz apex so spire points are never sawed flat
  planes.push(unitPlane(0,1,0,height*.56),unitPlane(0,-1,0,height*.48));
  return clipGemSolid(planes,Math.min(.0022,radius*.024)).geometry;
}

/** A closed curved leaf with slightly turned-up ends, shared by stage and GLB. */
export function scrollSheet(radius:number,start:number,arc:number,height:number,thickness=.012,detail=28,curl=.036){
  const nx=detail,ny=4,points:number[]=[],indices:number[]=[],count=(nx+1)*(ny+1);
  for(const back of [false,true])for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,a=start+arc*u;
    const curled=curl*(Math.pow(Math.abs(u*2-1),8)+2/9*Math.pow(Math.abs(v*2-1),4));
    const r=radius+curled+(back?-thickness:0);
    points.push(Math.sin(a)*r,(v-.5)*height,Math.cos(a)*r);
  }
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
    indices.push(a,b,c,b,d,c,a+count,c+count,b+count,b+count,c+count,d+count);
  }
  const edge=(a:number,b:number)=>indices.push(a,b,a+count,b,b+count,a+count);
  for(let i=0;i<nx;i++){edge(i+1,i);edge(ny*(nx+1)+i,ny*(nx+1)+i+1);}
  for(let j=0;j<ny;j++){edge(j*(nx+1),(j+1)*(nx+1));edge((j+1)*(nx+1)+nx,j*(nx+1)+nx);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}

function clip(poly:XY[],nx:number,ny:number,limit:number):XY[]{
  const out:XY[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=a[0]*nx+a[1]*ny-limit,db=b[0]*nx+b[1]*ny-limit;
    if(da<=0)out.push(a);
    if((da<=0)!==(db<=0)){const t=da/(da-db);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
  }return out;
}

/** Irregular, repeatable fractures of one curved slab, not a brick pattern. */
export function stoneCells(width:number,height:number,seed:number,columns=3,rows=3):XY[][]{
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const sites:XY[]=[];
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)sites.push([(x+.18+random()*.64)*width/columns-width/2,(y+.15+random()*.7)*height/rows-height/2]);
  return sites.map(([sx,sy],i)=>{
    let polygon:XY[]=[[-width/2,-height/2],[width/2,-height/2],[width/2,height/2],[-width/2,height/2]];
    for(let j=0;j<sites.length;j++)if(j!==i){
      const [tx,ty]=sites[j];polygon=clip(polygon,tx-sx,ty-sy,(tx*tx+ty*ty-sx*sx-sy*sy)/2);
    }
    // Insetting toward the seed opens narrow, varied hairline joints.
    polygon=polygon.map(([x,y])=>{const k=Math.max(0,1-.006/Math.hypot(x-sx,y-sy));return [sx+(x-sx)*k,sy+(y-sy)*k];});
    // Clip a few exposed corners. Convex interpolation preserves outward
    // winding while preventing every stone boundary looking freshly cut.
    if(i%3===1&&polygon.length>3){
      const j=(seed+i*7)%polygon.length,v=polygon[j],prev=polygon[(j+polygon.length-1)%polygon.length],next=polygon[(j+1)%polygon.length];
      const t=.07+random()*.09;
      polygon.splice(j,1,[v[0]+(prev[0]-v[0])*t,v[1]+(prev[1]-v[1])*t],[v[0]+(next[0]-v[0])*t,v[1]+(next[1]-v[1])*t]);
    }
    return polygon;
  });
}

/** A solid beveled shard mapped onto the shared shell; includes real side walls. */
export function stoneShard(polygon:XY[],map:SurfacePoint,depth:number){
  const center=polygon.reduce((v,p)=>[v[0]+p[0]/polygon.length,v[1]+p[1]/polygon.length] as XY,[0,0] as XY);
  const edge:XY[]=[];
  for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.12);
    for(let j=0;j<n;j++)edge.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
  }
  const inner=edge.map(([x,y])=>{const k=Math.max(.7,1-.012/Math.hypot(x-center[0],y-center[1]));return [center[0]+(x-center[0])*k,center[1]+(y-center[1])*k] as XY;});
  const points:number[]=[],indices:number[]=[],uv:number[]=[],n=edge.length;
  // Surface coordinates double as painted-map coordinates: craquelure follows
  // the slab instead of being projected through it.
  const add=(x:number,y:number,z:number)=>{points.push(...map(x,y,z));uv.push(x,y);};
  for(const [ring,z] of [[edge,depth-.05],[edge,depth-.014],[inner,depth]] as const)for(const [x,y] of ring)add(x,y,z);
  // Two interior rings carry broad painted colour washes. Keep the rim shared,
  // so the solid remains watertight.
  for(const scale of [.64,.30])for(const [x,y] of inner)add(center[0]+(x-center[0])*scale,center[1]+(y-center[1])*scale,depth);
  const top=points.length/3;add(...center,depth);
  const bottom=points.length/3;add(...center,depth-.05);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    indices.push(top,4*n+i,4*n+j,bottom,j,i);
    for(let layer=0;layer<4;layer++){const a=layer*n+i,b=layer*n+j,c=a+n,d=b+n;indices.push(a,b,c,b,d,c);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();
  const wear=new Float32Array(points.length/3);
  // Negative wear is the sheltered foot of a seam, where dust collects.
  for(let i=0;i<n;i++){wear[i]=-1;wear[n+i]=.30;wear[2*n+i]=1;wear[3*n+i]=.12;}
  wear[bottom]=-1;
  geo.setAttribute('wear',new T.BufferAttribute(wear,1));geo.setAttribute('surfaceUv',new T.Float32BufferAttribute(uv,2));return geo;
}

/** Flat inlay following the shell. Miter joins, no raised tubular strokes. */
export function inlayRibbon(path:XY[],width:number,map:SurfacePoint,depth:number){
  const sides:XY[][]=[[],[]];
  for(let i=0;i<path.length;i++){
    const prev=path[Math.max(0,i-1)],next=path[Math.min(path.length-1,i+1)],p=path[i];
    const normal=(a:XY,b:XY)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);return d>0?new T.Vector2(-(b[1]-a[1])/d,(b[0]-a[0])/d):null;};
    const n0=normal(prev,p),n1=normal(p,next),n=(n0||n1)!.clone();if(n0&&n1)n.add(n1).normalize();
    n.multiplyScalar(Math.min(width,width/2/Math.max(.5,n.dot(n1||n0!))));
    sides[0].push([p[0]+n.x,p[1]+n.y]);sides[1].push([p[0]-n.x,p[1]-n.y]);
  }
  const points:number[]=[],indices:number[]=[];
  for(let i=0;i<path.length-1;i++){
    const n=Math.max(1,Math.ceil(Math.hypot(path[i+1][0]-path[i][0],path[i+1][1]-path[i][1])/.055));
    const base=points.length/3;
    for(let j=0;j<=n;j++)for(const side of sides){const a=side[i],b=side[i+1];points.push(...map(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,depth));}
    for(let j=0;j<n;j++){const a=base+j*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
