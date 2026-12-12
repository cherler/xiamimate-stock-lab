import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const app=path.join(root,'apps/agent-construct');
const temp=await mkdtemp(path.join(tmpdir(),'xiami-construct-'));
try{
  const bundle=path.join(temp,'model.mjs');
  const meta=await build({stdin:{contents:`
    export {buildInstrument,assemblyPose,shellRadius,podRadii} from './src/instrument/model';
    export {components} from './src/instrument/components';
    export {subparts,subpartsFor} from './src/instrument/subparts';
    export {parts} from './src/instrument/parts';
    export {parseView,viewHash,defaultView} from './src/view';
    export {exportInstrument} from './src/instrument/export-model';
    export {flowSteps,legacyFlowIds,scenarios} from './src/instrument/flow';
    export {stations,componentMeta,proactiveBeats,getWorkOrderCard,getShuttlePayloads,getStationFlowState} from './src/instrument/system-map';
    export {normalizeRawAgentData,buildLiveStageOverlay,canConnectLocalRuntime,disconnectRuntime} from './src/instrument/live-runtime';
    export {cutCrystal,grownCrystal,imperialCoreCrystal,stoneCells,stoneShard,scrollSheet} from './src/instrument/sculpt';
    export {blenderSculpt} from './src/instrument/blender-parts';
    export {paintedPixels} from './src/instrument/pigment';
    export {shelter} from './src/instrument/surfaces';
  `,resolveDir:app,loader:'ts'},bundle:true,platform:'node',format:'esm',outfile:bundle,metafile:true});
  assert(Object.keys(meta.metafile.inputs).every(file=>!file.includes('personal-stock-agent')),'Model must resolve without the DSH project');
  const {buildInstrument,assemblyPose,shellRadius,podRadii,components,subparts,subpartsFor,parts,parseView,viewHash,defaultView,exportInstrument,flowSteps,legacyFlowIds,scenarios,stations,componentMeta,proactiveBeats,getWorkOrderCard,getShuttlePayloads,getStationFlowState,normalizeRawAgentData,buildLiveStageOverlay,canConnectLocalRuntime,disconnectRuntime,cutCrystal,grownCrystal,imperialCoreCrystal,stoneCells,stoneShard,scrollSheet,blenderSculpt,paintedPixels,shelter}=await import(pathToFileURL(bundle));
  // Painted tiles are deterministic, tile without a seam and stay a light
  // multiply: craquelure darkens joints, not the whole slab.
  for(const kind of ['stone','jade']){
    const size=128,a=paintedPixels(kind,size);
    assert.deepEqual(a,paintedPixels(kind,size),'Painted tile is reproducible');
    let sum=0,dark=0,edge=0;
    for(let i=0;i<size*size;i++){const l=(a[i*4]+a[i*4+1]+a[i*4+2])/765;sum+=l;if(l<(kind==='stone'?.6:.78))dark++;}
    for(let y=0;y<size;y++){const l=(o)=>(a[o]+a[o+1]+a[o+2])/765;edge+=Math.abs(l(y*size*4)-l((y*size+size-1)*4));}
    assert(sum/(size*size)>.82&&sum/(size*size)<1,kind+' tile keeps the vertex wash readable');
    assert(dark/(size*size)>.005&&dark/(size*size)<.12,kind+' tile has sparse dark joints');
    assert(edge/size<.08,kind+' tile wraps without a hard seam');
  }
  {
    // Sheltering darkens the far interior and leaves the outward armor face untouched.
    const {BufferGeometry,BufferAttribute,Matrix4}=await import(pathToFileURL(path.join(root,'node_modules/three/build/three.module.js')));
    const g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(new Float32Array([0,0,-1.2, 0,0,2.4, 0,2.6,0]),3));
    g.setAttribute('normal',new BufferAttribute(new Float32Array([0,0,-1, 0,0,1, 0,1,0]),3));
    g.setAttribute('color',new BufferAttribute(new Float32Array(9).fill(.8),3));
    shelter(g,new Matrix4(),()=>2.3,'stone');const c=g.attributes.color.array;
    assert(c[0]<.5&&c[0]>.2,'Far interior, facing away from the opening, is dim but not black');
    assert.equal(c[3],Math.fround(.8));assert.equal(c[6],Math.fround(.8));
  }
  // Transparent solids require a watertight, consistently outward boundary.
  // The old crystal's duplicated tips and inward faces passed visual smoke tests.
  function checkSolid(geometry){
    const v=geometry.attributes.position.array,indices=geometry.index.array,edges=new Map();let volume=0;
    for(let i=0;i<indices.length;i+=3){
      const [a,b,c]=Array.from(indices.slice(i,i+3)),p=[a,b,c].map(j=>Array.from(v.slice(j*3,j*3+3)));
      const u=p[1].map((x,j)=>x-p[0][j]),w=p[2].map((x,j)=>x-p[0][j]);
      const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
      assert(Math.hypot(...n)>1e-10,'No degenerate faces in refractive solids');
      volume+=p[0].reduce((s,x,j)=>s+x*n[j],0)/6;
      for(const [from,to] of [[a,b],[b,c],[c,a]]){
        const key=[Math.min(from,to),Math.max(from,to)].join(':');
        const e=edges.get(key)||{count:0,balance:0};e.count++;e.balance+=from<to?1:-1;edges.set(key,e);
      }
    }
    assert(volume>0,'A closed solid must face outward');
    assert([...edges.values()].every(e=>e.count===2&&e.balance===0),'Every edge must join exactly two opposite faces');
  }
  for(const sides of [6,10]){const g=cutCrystal(.4,1.6,sides);checkSolid(g);g.dispose();}
  {const core=imperialCoreCrystal();checkSolid(core.geometry);assert(core.ridges.length>=20,'Imperial core extracts primary TIR facet ridges');core.geometry.dispose();}
  for(const sculpt of ['core_jewel','lotus_petal_outer','lotus_petal_inner','nacelle_cowl','monolith_pillar','dock_claw','vault_gear','pod_cradle','emerald_monolith','maglev_shuttle']){
    const a=blenderSculpt(sculpt),b=blenderSculpt(sculpt);
    checkSolid(a);assert.deepEqual(a.attributes.position.array,b.attributes.position.array,'Blender sculpts are deterministic');
    a.dispose();b.dispose();
  }
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const seed=101+(side+1)*30+i*19,a=grownCrystal(.10,.78,seed,i%2?6:7),b=grownCrystal(.10,.78,seed,i%2?6:7);
    checkSolid(a);assert.deepEqual(a.attributes.position.array,b.attributes.position.array,'Crystal growth stays fixed when rebuilding/exporting');a.dispose();b.dispose();
  }
  for(const arc of [.68,Math.PI*2-.92]){const g=scrollSheet(.56,.2,arc,.19);checkSolid(g);g.dispose();}
  {const g=scrollSheet(.291,.72,1.08,.68,.007,18,0);checkSolid(g);g.dispose();}
  const cells=stoneCells(1.4,.95,42);
  assert.deepEqual(cells,stoneCells(1.4,.95,42),'A restored model preserves the same fractures');
  for(const columns of [2,3])for(const polygon of stoneCells(1.4,.95,42,columns,3)){
    const map=(x,y,z)=>[Math.sin(x)*(.8+z),y,Math.cos(x)*(.8+z)];
    const g=stoneShard(polygon,map,.08);checkSolid(g);g.dispose();
    const back=stoneShard([...polygon].reverse(),(x,y,z)=>map(x,y,-z),.03);checkSolid(back);back.dispose();
  }
  assert.equal(components.length,26);
  const identities=new Set(components.map(c=>c.id));
  assert.equal(identities.size,26);
  for(const component of components){
    assert(!('file' in component)&&!('anchor' in component)&&!('code' in component),'No private source anchors in the public catalog');
    for(const link of component.links)assert(identities.has(link),'Broken component connection: '+link);
    const subs=subpartsFor(component.id);
    assert.equal(subs.length,4,'Every component decomposes into 4 Level-4 sub-parts: '+component.id);
    subs.forEach(sp=>assert.equal(sp.part,component.part,'Sub-part organ matches parent component: '+sp.id));
  }
  assert.equal(subparts.length,104);
  assert.equal(new Set(subparts.map(s=>s.id)).size,104,'All 104 Level-4 sub-part IDs are unique');
  for(const sp of subparts){
    assert(!('file' in sp)&&!('anchor' in sp)&&!('code' in sp),'No private source anchors in sub-parts');
    assert(sp.name.length>1&&sp.form.length>1&&sp.duty.length>4,'Sub-part carries mechanical form and investment duty: '+sp.id);
  }
  assert.equal(stations.length,6,'All 6 multi-agent/risk stations are mapped');
  for(const [idx,st] of stations.entries()){
    assert(st.codeModule&&!st.codeModule.includes('/')&&!st.codeModule.includes('.'),'Public conceptual module symbol without private file paths: '+st.part);
    assert(st.visualCue.length>6&&st.crestAnchor.length===3,'Station carries in-world 3D crest anchor and visual cue: '+st.part);
    assert.equal(getStationFlowState(idx,'review',3).role,idx===3?'target':[1,2].includes(idx)?'sender':idx===4?'receiver':'standby');
  }
  assert.equal(proactiveBeats.length,6,'All 6 autonomous 24h duty beats are mapped');
  for(const c of components){
    const meta=componentMeta[c.id];
    assert(meta&&['agent','quant','rule'].includes(meta.engine)&&meta.roleTag.length>2,'Every component carries honest engine classification: '+c.id);
    assert(meta.codeSymbol&&!meta.codeSymbol.includes('/')&&!meta.codeSymbol.includes('.'),'Every component maps to a public conceptual codeSymbol: '+c.id);
    assert(meta.shapeBridge&&meta.shapeBridge.includes('=')&&meta.shapeBridge.length>12,'Every component decodes 3D mechanical shape = software duty: '+c.id);
  }
  assert(getShuttlePayloads('full-loop',null).length>=5,'X-Ray overview exposes inter-district shuttle payload tags');
  assert.equal(scenarios.length,4,'Public 603324 historical replay + three retail situational scenarios');
  for(const sc of scenarios){
    assert(sc.steps.length>=4,'Scenario has multi-step causal chain: '+sc.id);
    for(const st of sc.steps){
      assert(flowSteps.some(f=>f.id===st.flowId),'Scenario step maps to canonical flowId: '+st.flowId);
      assert(st.mechanic&&st.duty&&st.text&&st.output,'Scenario step maps mechanism to investment duty: '+sc.id+':'+st.flowId);
      const card=getWorkOrderCard(sc.id,st.flowId);
      assert(card&&card.rows.length>=2&&card.verdict,'Scenario step resolves structured work-order card: '+sc.id+':'+st.flowId);
      const shuttleTags=getShuttlePayloads(sc.id,st.flowId);
      assert(shuttleTags.length>=1&&shuttleTags.every(p=>p.track>=0&&p.track<14&&p.label.length>3),'Scenario step attaches moving shuttle payload tags: '+sc.id+':'+st.flowId);
    }
  }
  for(const draft of [false,true]){
    const model=buildInstrument(draft);
    try{
      assert.equal(model.pieces.size,26);
      assert.equal(model.subGroups.size,104,'All 104 Level-4 sub-part groups are instantiated');
      const groups=[];
      [model.structure,...model.groups].forEach(g=>g.traverse(o=>{if(o.isGroup)groups.push(o);}));
      const initial=groups.map(g=>[...g.position.toArray(),...g.quaternion.toArray()]);
      const receiptRest=model.joints.get('receipt-seal').position.clone();
      const irisRest=Array.from({length:8},(_,i)=>model.joints.get('crown-iris-'+i).rotation.y);
      const seats=model.groups.map(g=>g.position.toArray());
      {
        // Star-Ring Megastructure Envelope: all 6 Agent nacelles occupy distinct, non-overlapping spatial berths.
        const {Box3}=await import(pathToFileURL(path.join(root,'node_modules/three/build/three.module.js')));
        const podBoxes=model.groups.map((g,idx)=>{
          g.updateWorldMatrix(true,true);
          const [sx,sy,sz]=seats[idx],maxR=podRadii[idx]+.75;
          g.traverse(o=>{if(!o.isMesh)return;
            const a=o.geometry.attributes.position,m=o.matrixWorld.elements;
            for(let i=0;i<a.count;i+=7){
              const px=a.getX(i),py=a.getY(i),pz=a.getZ(i);
              const x=m[0]*px+m[4]*py+m[8]*pz+m[12],y=m[1]*px+m[5]*py+m[9]*pz+m[13],z=m[2]*px+m[6]*py+m[10]*pz+m[14];
              assert(Math.hypot(x-sx,y-sy,z-sz)<maxR,g.name+' stays bounded inside its own heavy nacelle envelope');
            }
          });
          return new Box3().setFromObject(g);
        });
        for(let a=0;a<seats.length;a++)for(let b=a+1;b<seats.length;b++){
          const dist=Math.hypot(seats[a][0]-seats[b][0],seats[a][1]-seats[b][1],seats[a][2]-seats[b][2]);
          assert(dist>3.35,model.groups[a].name+' and '+model.groups[b].name+' keep >3.35m Star-Ring separation');
          assert(!podBoxes[a].intersectsBox(podBoxes[b]),model.groups[a].name+' and '+model.groups[b].name+' have strictly disjoint 3D territories');
        }
        assert.equal(model.petals.length,12,'12 articulated semi-cutaway nacelle cowling jaws (2 per Agent station)');
        const hall=model.structure.getObjectByName('interior-frame');
        assert(hall,'Floating astrolabe under-bevel frame exists');
        let minUnderY=Infinity;
        hall.traverse(o=>{if(o.isMesh){
          assert(!Number.isInteger(o.userData.part),'Under-bevel frame carries no software role');
          const pos=o.geometry.attributes.position;
          for(let i=0;i<pos.count;i++)minUnderY=Math.min(minUnderY,pos.getY(i));
        }});
        assert(minUnderY>-.80,'Tall 3.75m cabinet base is removed; floating astrolabe bevel stays shallow ('+minUnderY.toFixed(2)+')');
        for(const jName of ['policy-outer-rotor','policy-orbit-halo','sense-core-rotor','sense-sensor-rotor','ranking-prism-rotor','session-crystal-rotor','sandbox-emerald-rotor','sandbox-amber-rotor','sandbox-stress-rotor','quote-crystal-rotor','dreaming-seed-rotor','dreaming-coils-rotor','pylon-crystal-15']){
          assert(model.joints.has(jName),'Animated crystal core joint exists: '+jName);
        }
        // No Agent nacelle touches the abyssal vault architecture (cranes, oculus cones, cathedral buttresses) in any phase.
        const cell=.04,grid=new Set(),key=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
        const world=(o,i,a)=>{const m=o.matrixWorld.elements,p=[a.getX(i),a.getY(i),a.getZ(i)];
          return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];};
        hall.updateWorldMatrix(true,true);
        hall.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;
          for(let i=0;i<a.count;i++)grid.add(key(...world(o,i,a)));});
        for(const step of [null,...flowSteps.map(s=>s.id)])for(const t of [0,.5,1]){
          model.pose(0);if(step){model.pose(.0);model.demonstrate(step,t);}
          model.groups.forEach(g=>{g.updateWorldMatrix(true,true);g.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;
            for(let i=0;i<a.count;i+=3){const [x,y,z]=world(o,i,a);assert(!grid.has(key(x,y,z)),g.name+' touches the abyssal vault hall during '+(step||'rest')+' at '+[x,y,z].map(n=>n.toFixed(2)));}
          });});
        }
        model.pose(0);
      }
      model.pose(.48);
      assert.deepEqual(assemblyPose(.48),{skin:1,organs:0});
      assert.deepEqual(model.groups.map(g=>g.position.toArray()),seats,'Armor opens before organs move');
      assert(model.petals.every(p=>p.group.position.length()>.7));
      model.pose(1);
      assert(model.groups.every((g,i)=>g.position.toArray().some((n,j)=>n!==seats[i][j])));
      assert.equal(new Set(groups.map(g=>g.name)).size,groups.length,'Animation joints must be uniquely named');
      for(const component of components){
        const object=model.pieces.get(component.id);
        assert.equal(object.parent.name,component.part);
        let vertices=0;
        object.traverse(o=>{if(o.isMesh){vertices+=o.geometry.attributes.position.count;assert.equal(o.userData.component,component.id);assert.equal(o.geometry.attributes.color.count,o.geometry.attributes.position.count,'Portable mineral/patina finish');assert(!o.geometry.attributes.wear,'Wear is baked into portable colours');assert(!o.geometry.attributes.surfaceUv,'Authoring coordinates do not leak into the export');assert(o.geometry.attributes.color.array.every(c=>Number.isFinite(c)&&c>=0&&c<=1),'Pigment remains bounded');
          if(!draft&&o.material.userData.pigment){const uv=o.geometry.attributes.uv;assert(uv&&uv.count===o.geometry.attributes.position.count&&uv.array.every(Number.isFinite),'Painted stone/jade carries map coordinates');}}});
        assert(vertices>0,'Each selectable component needs actual geometry');
      }
      for(let index=0;index<parts.length;index++){
        model.pose(1,index,1);
        const ys=components.filter(c=>c.part===parts[index].id).map(c=>Math.round((model.pieces.get(c.id).position.y+model.centers.get(c.id).y)*100));
        assert.equal(new Set(ys).size,ys.length,'Exploded components must separate');
      }
      for(const sp of subparts){
        const sg=model.subGroups.get(sp.id);
        assert(sg,'Sub-part group exists: '+sp.id);
        let subVertices=0;
        sg.traverse(o=>{if(o.isMesh){subVertices+=o.geometry.attributes.position.count;assert.equal(o.userData.subpart,sp.id);}});
        assert(subVertices>0,'Every Level-4 sub-part has real 3D geometry: '+sp.id);
      }
      for(const c of components){
        const pIdx=parts.findIndex(p=>p.id===c.part);
        model.pose(.48,pIdx,1,c.id,1);
        const subs=subpartsFor(c.id);
        assert(subs.every(sp=>model.subGroups.get(sp.id).position.length()>.05),'All 4 sub-parts physically separate when exploded: '+c.id);
      }
      {
        const policyMesh=[];const otherMesh=[];
        model.pieces.get('policy').traverse(o=>{if(o.isMesh)policyMesh.push([o.material,o.material.color.getHex(),o.material.emissiveIntensity]);});
        model.pieces.get('market-feed').traverse(o=>{if(o.isMesh)otherMesh.push([o.material,o.material.color.getHex(),o.material.emissiveIntensity]);});
        model.spotlight(({component})=>component==='policy'?1:0);
        assert(policyMesh.every(([m,hex,ei])=>m.color.getHex()===hex&&Math.abs(m.emissiveIntensity-ei)<1e-6),'Spotlight preserves active component brightness');
        assert(otherMesh.some(([m,hex])=>m.color.getHex()!==hex),'Spotlight dims non-participating components');
        model.spotlight(null);
        assert(otherMesh.every(([m,hex,ei])=>m.color.getHex()===hex&&Math.abs(m.emissiveIntensity-ei)<1e-6),'Clearing spotlight restores exact material state');
      }
      model.pose(0);
      assert.deepEqual(groups.map(g=>[...g.position.toArray(),...g.quaternion.toArray()]),initial,'All joints return exactly');
      for(const step of flowSteps){
        assert(step.active.every(id=>identities.has(id)));
        assert(step.paths.every(i=>model.flowCurves[i]));
        for(const t of [0,.25,.5,.72,1]){
          model.pose(.48);model.demonstrate(step.id,t);
          if(step.id==='input'){
            if(t<=.5)assert.equal(model.pieces.get('ranking').position.length(),0,'Input opens the iris before raising the selected candidate');
            if(t===1){
              irisRest.forEach((r,i)=>assert(model.joints.get('crown-iris-'+i).rotation.y>r+.27,'All eight iris leaves open'));
              assert(model.pieces.get('ranking').position.y>.05,'Candidate lifts after the input aperture opens');
            }
          }
          if(step.id==='wait'){
            assert.equal(model.pieces.get('plan').position.length(),0,'Waiting cannot emit a plan');
            assert.equal(model.pieces.get('ledger').position.length(),0,'Waiting cannot fabricate a receipt');
            assert.deepEqual(model.joints.get('receipt-seal').position,receiptRest,'Waiting keeps the receipt in its slot');
            assert(groups.filter(g=>g.name.startsWith('gate-leaf-')).every(g=>g.position.x===0),'Waiting gate stays closed');
          }
          if(step.id==='output'){
            assert.equal(model.pieces.get('ledger').position.length(),0,'Output must not move the fixed ledger base');
            if(t<=.4)assert.equal(model.pieces.get('plan').position.length(),0,'The gate opens before the plan moves');
            if(t<.86)assert.deepEqual(model.joints.get('receipt-seal').position,receiptRest,'Receipt follows completed plan release');
            if(t>.4)assert(groups.filter(g=>g.name.startsWith('gate-leaf-')).every(g=>Math.abs(g.position.x)>.26),'The path is clear during plan release');
            if(t===1){assert(model.joints.get('receipt-seal').position.z>receiptRest.z);assert(model.pieces.get('plan').position.y<0);}
          }
          if(step.id==='compute'&&t<=.5)for(const side of [-1,1])assert(Math.abs(model.joints.get('evaluation-needle-'+side).rotation.z)<1e-12,'Evaluation follows computation');
          if(step.id==='memory'&&t<.35)assert(Math.abs(model.pieces.get('memory-review').rotation.y)<1e-12,'Review follows candidate collection');
          if(step.id==='memory'){
            for(let i=0;i<6;i++){
              const shutter=model.joints.get('memory-shutter-'+i);
              if(t<=.35)assert(Math.abs(shutter.rotation.x)<1e-12,'Review shutters stay closed before candidate seating');
              if(t>=.5)assert(shutter.rotation.x<0,'Review shutters can open after candidate seating');
            }
            if(t>=.35)for(const i of [0,1,17])assert(Math.abs(model.joints.get('memory-cartridge-'+i).position.y+.045)<1e-12,'Candidates are seated before review');
          }
          model.pose(0);
          assert.deepEqual(groups.map(g=>[...g.position.toArray(),...g.quaternion.toArray()]),initial,'Every motion resets without drift: '+step.id);
        }
      }
      model.pose(.48);model.demonstrate('context',.72);
      assert.notEqual(model.joints.get('context-drum-0').rotation.y,model.joints.get('context-drum-1').rotation.y);
      model.pose(.48);model.demonstrate('tools',.3);
      assert(model.joints.get('tool-cartridge-0').position.y>-1.70,'Tool cartridge must visibly lift');
      model.pose(.48);
      const thesisRestZ=model.joints.get('review-thesis-rotor').quaternion.clone();
      const antiRestZ=model.joints.get('review-antithesis-rotor').quaternion.clone();
      const calLeftRestX=model.joints.get('watchdog-caliper--1').position.x;
      model.demonstrate('review',.72);
      assert(!model.joints.get('review-thesis-rotor').quaternion.equals(thesisRestZ),'Thesis ring whips during adversarial review');
      assert(!model.joints.get('review-antithesis-rotor').quaternion.equals(antiRestZ),'Antithesis ring counter-whips during adversarial review');
      assert(model.joints.get('watchdog-caliper--1').position.x>calLeftRestX+.05,'Watchdog brake calipers clamp inward to lock verdict');
      model.pose(0);
      // When the plan crosses the plinth rim, its lower edge must be above it.
      const p=model.pieces.get('plan'),getBounds=()=>{
        p.updateWorldMatrix(true,true);let minY=Infinity,maxZ=-Infinity,minZ=Infinity;
        p.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){
          const v=p.position.clone().set(a.getX(i),a.getY(i),a.getZ(i)).applyMatrix4(o.matrixWorld);
          minY=Math.min(minY,v.y-model.groups[4].position.y);minZ=Math.min(minZ,v.z-model.groups[4].position.z);maxZ=Math.max(maxZ,v.z-model.groups[4].position.z);
        }}});return {minY,minZ,maxZ};
      };
      for(let i=0;i<=100;i++){
        model.pose(.48);model.demonstrate('output',i/100);const b=getBounds();
        if(b.maxZ>.33&&b.minZ<.49)assert(b.minY>-.06,'The moving plan must clear the ledger rim');
      }
    }finally{model.dispose();}
  }
  for(const c of components){
    const state={...defaultView,chosen:parts.findIndex(p=>p.id===c.part),componentId:c.id,engineering:true,amount:48,separation:57,solo:true};
    assert.deepEqual(parseView(viewHash(state)),state,'Every component deep link must restore its organ and separation');
  }
  const malformed=parseView('#part=unknown&component=private&open=Infinity&detail=-2&account=secret&flow=99');
  assert.equal(malformed.chosen,3);assert.equal(malformed.amount,0);assert.equal(malformed.separation,0);
  assert(!viewHash(malformed).includes('secret'));
  const flow=parseView('#component=context&solo=1&flow=5');
  assert.equal(flow.engineering,false);assert.equal(flow.solo,false);assert.equal(flow.chosen,4);assert.equal(flow.amount,48);
  legacyFlowIds.forEach((id,index)=>assert.equal(flowSteps[parseView('#flow='+index).flowIndex].id,id));
  flowSteps.forEach((step,index)=>{
    const restored=parseView('#flow='+step.id);assert.equal(restored.flowIndex,index);
    assert(viewHash(restored).includes('flow='+step.id));
  });
  {
    const liveSnap=normalizeRawAgentData({
      market:{acquired_at:'2026-12-08T07:12:09Z',coverage:{valid:4702},events:[{symbol:'603324'}]},
      investigations:[{id:'research-live-1',asset_id:'CN.STOCK.002601',name:'龙佰集团',state:'running',trace:[{name:'discover_sources',state:'completed'},{name:'read_source',state:'running'}]}],
      quantitative:[{id:'quant-1',asset_id:'CN.STOCK.601963',state:'completed',workflow:{nodes:[{id:'forecast5',title:'5日路径预测',state:'completed'}]}}],
      memory:{total:50,approved:38,contexts:20},
      forward_week:{mode:'forward_paper',start:'2026-11-30',latest_date:'2026-12-08',buys:1,sells:2,skips:1,decisions:[{symbol:'000608',name:'阳光股份',side:'sell',status:'filled',price:4.7276,shares:3500}]},
    },'local-bridge',true);
    assert.equal(liveSnap.runningCount,1);
    assert.equal(liveSnap.stations.research.signal,'active');
    assert(liveSnap.componentStats['knowledge'].running,'Live running read_source marks knowledge component active');
    assert(liveSnap.componentStats['forecast'].hits>=1,'Completed forecast5 DAG node credits forecast component');
    const ov=buildLiveStageOverlay(liveSnap,null,0);
    assert.deepEqual(ov.activeComponentIds,['knowledge']);
    assert.deepEqual(ov.activePaths,[12]);
    assert(ov.livePayloads[0].label.includes('龙佰集团'),'Live running task projects moving shuttle payload tag');
    const stale=disconnectRuntime(liveSnap);
    assert.equal(stale.connected,false);
    assert.equal(stale.dshOnline,false);
    assert.equal(stale.componentStats.knowledge.running,false);
    assert(!buildLiveStageOverlay(stale,null,0).activeComponentIds,'A disconnected old running task must not drive live animation');
    assert(buildLiveStageOverlay(stale,stale.tasks[0],0).activeComponentIds,'Explicit replay of a cached trace remains available');
    assert.equal(disconnectRuntime(stale),stale,'Repeated failures preserve one stale snapshot');
    const embedded=normalizeRawAgentData({memory:{items:[{admission:{state:'approved'}}],contexts:[{id:'manifest-a'},{id:'manifest-b'}]}},'dsh-embed',true);
    assert.equal(embedded.memoryContexts,2,'DSH returns manifests as an array, the standalone bridge returns a count');
    assert.equal(embedded.memoryApproved,1);

  }
  {
    const subState={...defaultView,chosen:4,componentId:'admission',engineering:true,amount:48,separation:100,subpartId:'admission-bolts',subpartOpen:100};
    assert.deepEqual(parseView(viewHash(subState)),subState,'Level-4 sub-part deep link roundtrips cleanly');
    const caseState={...defaultView,chosen:4,componentId:'plan',amount:48,flowIndex:5,scenarioId:'chase-guard'};
    assert.deepEqual(parseView(viewHash(caseState)),caseState,'Scenario walkthrough deep link roundtrips cleanly');
    const xrayState={...defaultView,chosen:3,componentId:'queue',amount:48,xray:true};
    assert.deepEqual(parseView(viewHash(xrayState)),xrayState,'X-Ray lens deep link roundtrips cleanly');
    const replayState={...defaultView,chosen:4,componentId:'plan',amount:48,flowIndex:6,scenarioId:'replay-603324'};
    assert.deepEqual(parseView(viewHash(replayState)),replayState,'Public 603324 replay deep link roundtrips cleanly');
  }

  globalThis.FileReader=class {async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}};
  for(const [organ,compId] of [[undefined,undefined],[0,undefined],[4,'admission']]){
    const exported=await exportInstrument(organ,compId),header=new DataView(exported);
    assert.equal(header.getUint32(0,true),0x46546c67);assert.equal(header.getUint32(4,true),2);
    const json=JSON.parse(new TextDecoder().decode(new Uint8Array(exported,20,header.getUint32(12,true))));
    assert.equal(json.animations.length,1);
    const channels=json.animations[0].channels.map(c=>c.target.node+':'+c.target.path);
    assert.equal(new Set(channels).size,channels.length);
    const names=new Set(json.nodes.map(n=>n.name));
    const expected=compId?[components.find(c=>c.id===compId)]:components.filter(c=>organ===undefined||c.part===parts[organ].id);
    assert(expected.every(c=>names.has(c.id)),'Export includes the selected level');
    if(compId)assert(subpartsFor(compId).every(sp=>names.has('sub-'+sp.id)),'Component GLB export preserves all 4 Level-4 sub-part nodes');
    assert(!JSON.stringify(json).includes('taskId'));
    assert(json.meshes.every(m=>m.primitives.every(p=>'COLOR_0' in p.attributes)),'GLB preserves material surface colors');
    assert(json.meshes.some(m=>m.primitives.some(p=>'TEXCOORD_0' in p.attributes)),'GLB keeps painted-map coordinates for stone and jade');
    if(organ===undefined){
      assert(json.extensionsUsed.includes('KHR_materials_transmission'),'Crystal transmission survives export');
      assert(json.extensionsUsed.includes('KHR_materials_volume'),'Crystal thickness and attenuation survive export');
    }
  }

  // Local workbench regression test substitutes only the GPU. The UI, routing and
  // component catalog are real; actual WebGL is checked separately in-browser.
  const dom=new JSDOM('<html><head><meta name="xiami-home" content="../"/></head><body><div id="root"></div></body></html>',{
    url:'https://example.test/renamed-repo/construct/#part=research&component=context&detail=57',pretendToBeVisual:true,
  });
  const win=dom.window;
  for(const key of ['window','document','navigator','location','history','HTMLElement','Element','Node','MutationObserver','Event','HashChangeEvent']){
    Object.defineProperty(globalThis,key,{configurable:true,value:key==='window'?win:win[key]});
  }
  globalThis.fetch=async()=>{throw Error('Public exhibit must not call an API');};
  const stageStub=`export function instrumentStage(host,hooks){
    host.dataset.renderer='test';host.dataset.follow='false';
    return {select(){},inspect(){},subpart(){},spread(n){hooks.spread(Math.round(n*100))},separate(n){hooks.separate(Math.round(n*100))},
      separateSubparts(n){hooks.subOpen(Math.round(n*100))},setHover(){},setBlueprintComp(id){host.dataset.bp=id||'';},setScenario(){},
      setLiveOverlay(){},setCallout(){},setXray(){},setTempo(){},focusOrgan(){},
      flow(){},follow(v){host.dataset.follow=String(Boolean(v));},reset(){},magnify(){},dispose(){host.replaceChildren()}};
  }`;
  const ui=path.join(temp,'ui.mjs');
  await build({entryPoints:[path.join(app,'src/main.tsx')],bundle:true,format:'esm',platform:'browser',outfile:ui,
    jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},
    plugins:[{name:'gpu-test-double',setup(b){b.onLoad({filter:/instrument\/stage\.ts$/},()=>({contents:stageStub,loader:'ts'}));}}],
  });
  await import(pathToFileURL(ui));
  async function until(check,label){const stop=Date.now()+3000;while(!check()){if(Date.now()>stop)throw Error('Timed out: '+label);await new Promise(r=>setTimeout(r,15));}}
  function click(scope,text){const b=[...document.querySelectorAll(scope+' button')].find(b=>b.textContent===text);assert(b,'Missing button: '+text);b.click();}
  await until(()=>document.querySelector('.astro-object')?.dataset.renderer==='test','stage mounted');
  assert.equal(document.querySelector('.astro-engineering h3').textContent,'上下文组装');
  assert.equal(document.querySelector('input[type=range]').value,'57');
  assert.equal(document.querySelector('.exhibit-brand').href,'https://xiamimate.com/');
  assert.equal(document.querySelector('.exhibit-stock-link').href,'https://example.test/renamed-repo/');
  click('.astro-related','跨案例检索↗');
  await until(()=>document.querySelector('.astro-engineering h3')?.textContent==='跨案例检索','cross-organ connection');
  assert.equal(document.querySelector('.astro-index button[aria-pressed=true]').textContent,'记忆环层');
  click('.astro-levels','打开外壳');
  await until(()=>!document.querySelector('.astro-engineering'),'return from component to assembly');
  assert.equal(document.querySelectorAll('.astro-arch-map .arch-station').length,6,'2D architecture blueprint renders all 6 stations');
  assert.equal(document.querySelectorAll('.astro-arch-map .arch-chip').length,26,'2D architecture blueprint renders all 26 software components');
  click('.astro-arch-map','知识时点');
  await until(()=>document.querySelector('.astro-insitu-card')?.textContent?.includes('LookaheadCutoffGuard')&&!document.querySelector('.astro-engineering'),'2D component click highlights 3D component in-situ without hiding full sandtable');
  assert.equal(document.querySelector('.astro-object')?.dataset.bp,'time-cutoff','Stage receives in-situ blueprint component focus');
  assert(document.querySelectorAll('.astro-arch-map .arch-chip.is-downstream').length>=2,'2D blueprint highlights downstream linked components');
  click('.astro-stage-foot','▷ 看信息流');
  await until(()=>document.querySelector('.astro-flow'),'flow walkthrough');
  assert.equal(document.querySelector('.astro-object')?.dataset.follow,'false','Flow defaults to panoramic sandtable mode instead of local zoom');
  assert([...document.querySelectorAll('.astro-flow-head button')].some(b=>b.textContent?.includes('全景沙盘')&&b.getAttribute('aria-pressed')==='false'),'Panoramic sandtable lens toggle is active by default');
  assert(document.querySelector('.astro-flow-telemetry'),'3-beat telemetry phase bar renders inside flow panel');
  click('.astro-flow-head','1× 阅览');
  await until(()=>document.querySelector('.astro-flow-head button[aria-pressed=true]')?.textContent?.includes('1.6×'),'toggle fast patrol tempo');
  click('.astro-flow nav','条件未满足');
  await until(()=>document.querySelector('.astro-flow-head strong')?.textContent==='条件未满足','waiting gate');
  assert(document.querySelector('.astro-flow').textContent.includes('日期、报价、资金或授权'));
  assert(document.querySelector('.exhibit-flow-detail').textContent.includes('等待，尚未产生回执'));
  assert(document.querySelector('.astro-bridge-card').textContent.includes('五联风控锁栓抱死门缝'));
  click('.astro-scenarios','剧本一：急涨防追高拦截');
  await until(()=>document.querySelector('.exhibit-flow-detail')?.textContent.includes('已拦截冲动追高'),'chase-guard scenario override');
  click('.astro-scenarios','公开回放：盛剑 603324 验价闭环');
  click('.astro-flow nav','输出与回执');
  await until(()=>document.querySelector('.astro-workorder')?.textContent.includes('¥28.2741')&&document.querySelector('.astro-workorder')?.textContent.includes('+¥614.59'),'public 603324 replay work-order card');
  click('.astro-scenarios','剧本三：新事实达标全链');
  click('.astro-flow nav','工具回传');
  await until(()=>document.querySelector('.exhibit-flow-detail h3')?.textContent==='工具回传','tool return story');
  click('.exhibit-flow-detail','工具 / MCP↗');
  await until(()=>document.querySelector('.astro-engineering h3')?.textContent==='工具 / MCP','flow into real component');
  win.location.hash='#part=compute&component=evaluation&detail=0';
  await until(()=>document.querySelector('.astro-engineering h3')?.textContent==='预测评估','restore hash navigation');
  assert.equal(document.querySelector('input[type=range]').value,'0');
  assert.equal(document.querySelectorAll('.astro-subparts-list button').length,4,'Engineering detail lists 4 Level-4 sub-parts');
  click('.astro-levels','子零件细化');
  await until(()=>document.querySelector('input[type=range]')?.value==='100'&&document.querySelector('.astro-view-title')?.textContent.includes('4 个四级子零件'),'enter Level-4 sub-part disassembly');
  click('.astro-levels','整体');
  click('.exhibit-actions','🔬 系统透视镜');
  await until(()=>document.querySelector('main.is-xray')&&document.querySelector('.astro-xray-banner')?.textContent.includes('自主 Agent 工位'),'toggle X-Ray system lens');
  assert(!document.body.textContent.includes('等候项目记录'));
  // Browsable entry survives a GitHub Pages repository rename.
  assert.match(await readFile(path.join(root,'pages/src/main.tsx'),'utf8'),/BASE_URL\}construct\//);
  dom.window.close();

  // Pages uses a separate entry. Legacy account URLs must open the art alone.
  for(const file of ['pages/index.html','pages/construct/index.html']){
    const html=await readFile(path.join(root,file),'utf8');
    assert.match(html,/agent-construct\/src\/gallery\.tsx/);
    assert.doesNotMatch(html,/工作台|看股|交易|\/src\/main\.tsx/);
  }
  const publicPage=new JSDOM('<div id="root"></div>',{
    url:'https://example.test/renamed-repo/#/companies/603324',pretendToBeVisual:true,
  });
  publicPage.window.matchMedia=()=>({matches:true});
  for(const key of ['window','document','navigator','location','history','HTMLElement','Element','Node','MutationObserver','Event','HashChangeEvent']){
    Object.defineProperty(globalThis,key,{configurable:true,value:key==='window'?publicPage.window:publicPage.window[key]});
  }
  const gallery=path.join(temp,'gallery.mjs');
  await build({entryPoints:[path.join(app,'src/gallery.tsx')],bundle:true,format:'esm',platform:'browser',outfile:gallery,
    jsx:'automatic',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},
    plugins:[{name:'gallery-test-double',setup(b){b.onLoad({filter:/instrument\/stage\.ts$/},()=>({contents:stageStub,loader:'ts'}));}}],
  });
  await import(pathToFileURL(gallery));
  await until(()=>document.querySelector('.scene')?.dataset.renderer==='test','public gallery');
  assert.equal(document.querySelectorAll('.organs button').length,6);
  assert.doesNotMatch(document.body.innerText||document.body.textContent,/持仓|工单|交易|看股|603324/);
  click('.strip','拆开');
  await until(()=>document.querySelector('input[type=range]').value==='100','assembly opens');
  document.querySelectorAll('.organs button')[3].click();
  await until(()=>document.querySelector('.caption button'),'select group');
  click('.caption','单独观察');
  await until(()=>document.querySelector('.units button'),'inspect group');
  document.querySelector('.units button').click();
  await until(()=>document.querySelector('[aria-label="子件"]'),'inspect part');
  assert.equal(document.querySelectorAll('.units button').length,4);
  click('.tools','复位');
  await until(()=>document.querySelector('.organs'),'reset');
  click('.strip','逐幕光流');
  await until(()=>document.querySelector('.number')?.textContent.includes('01 / 09'),'manual light show');
  click('.strip','下一幕');
  await until(()=>document.querySelector('.number')?.textContent.includes('02 / 09'),'next scene');
  publicPage.window.close();
  console.log('PASS: both gallery entries, old stock link, assembly, nested inspection, reset, reduced motion');
  console.log('PASS: 26 components, 9 mechanism phases, no motion drift, waiting/receipt/review ordering, colored GLB with painted-map UVs, deterministic seamless stone/jade tiles, bounded interior sheltering, onion shell clearance, interior hall never touched by organs in any phase, old/new deep links and cross-component UI.');
}finally{await rm(temp,{recursive:true,force:true});}
