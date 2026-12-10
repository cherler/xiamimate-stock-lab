import * as T from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {buildInstrument} from './model';
import {parts} from './parts';
import {componentById} from './components';
import {subpartById} from './subparts';

// Geometry and authored motion are portable. No workspace snapshot enters this file.
export async function exportInstrument(detail?:number,componentId?:string):Promise<ArrayBuffer>{
  const model=buildInstrument(false),root=new T.Group(),scene=new T.Scene();
  root.name='Investment_Living_Construct';root.scale.setScalar(.066);scene.add(root);
  const selectedGroups=detail===undefined?model.groups:[model.groups[detail]];
  const assemblies=detail===undefined?[model.structure,...selectedGroups]:selectedGroups;
  root.add(...assemblies);
  try{
    const joints:T.Object3D[]=[];
    assemblies.forEach(part=>{
      const info=parts.find(p=>p.id===part.name);part.userData=info?{title:info.name,role:info.role}:{title:'共同骨架与分瓣外壳'};
      part.traverse(object=>{
        if(!(object instanceof T.Group))return;
        const component=componentById.get(object.name);
        if(component)object.userData={title:component.name,role:component.summary};
        if(object.name.startsWith('sub-')){
          const sp=subpartById.get(object.name.slice(4));
          if(sp)object.userData={title:sp.name,role:sp.duty};
        }
        joints.push(object);
      });
    });
    root.traverse(o=>{if(o instanceof T.Mesh){
      const old=o.geometry;o.geometry=mergeVertices(old);old.dispose();o.userData={};
      // Object-space surface colours remain in COLOR_0. Keep the portable PBR
      // material free of optional bump-map extensions.
      for(const material of Array.isArray(o.material)?o.material:[o.material]){
        if(material instanceof T.MeshPhysicalMaterial){material.bumpMap=null;material.bumpScale=1;}
      }
    }});
    const samples=Array.from({length:97},(_,i)=>i/16);
    const tracks:T.KeyframeTrack[]=[];
    const motion=joints.map(()=>({position:[] as number[],rotation:[] as number[]}));
    for(const t of samples){
      const u=T.MathUtils.clamp(Math.min((t-.4)/1.85,(5.65-t)/1.85),0,1);
      const opening=u*u*(3-2*u);
      model.pose(detail===undefined?opening:0,detail,detail===undefined||componentId?0:opening,componentId||null,componentId?opening:0);
      joints.forEach((j,i)=>{motion[i].position.push(...j.position.toArray());motion[i].rotation.push(...j.quaternion.toArray());});
    }
    joints.forEach((j,i)=>{
      tracks.push(new T.VectorKeyframeTrack(j.name+'.position',samples,motion[i].position),
        new T.QuaternionKeyframeTrack(j.name+'.quaternion',samples,motion[i].rotation));
    });
    model.pose(0,detail,0);
    const clip=new T.AnimationClip('Assemble_Explode_Reassemble',6,tracks).optimize();
    const data=await new GLTFExporter().parseAsync(scene,{binary:true,animations:[clip]});
    return data as ArrayBuffer;
  }finally{model.dispose();}
}
