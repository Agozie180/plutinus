import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Lesson } from '../puzzles.ts';
import { block, orb, paint, rod, round, torus } from './materials.ts';
import { garment, glass, plant } from './props.ts';

type Person = 'eli' | 'mom' | 'dad' | 'grandma' | 'grandpa';
type Shape = readonly [number,number,number,number?];
type Motion = 'idle' | 'walk' | 'talk' | 'work' | 'give' | 'receive';

const family = {
  eli:{ name:'Eli',height:1.38,skin:'#ab7657',shirt:'#b87847',pants:'#344e56',shoes:'#51443a',eyes:'#553729',head:1.09,shoulders:.87 },
  mom:{ name:'Maya',height:1.64,skin:'#ad7558',shirt:'#567168',pants:'#615144',shoes:'#5a493c',eyes:'#54362a',head:1,shoulders:.97 },
  dad:{ name:'Owen',height:1.76,skin:'#c08d70',shirt:'#3e5363',pants:'#5b5746',shoes:'#463c34',eyes:'#50533a',head:1.02,shoulders:1.12 },
  grandma:{ name:'June',height:1.57,skin:'#bc866c',shirt:'#8f5951',pants:'#605044',shoes:'#584040',eyes:'#5f493a',head:1.02,shoulders:.92 },
  grandpa:{ name:'Cal',height:1.68,skin:'#b17e62',shirt:'#6f7652',pants:'#675342',shoes:'#514438',eyes:'#5c5843',head:1.01,shoulders:1.04 },
} as const;

export const relatives:{ lesson:Lesson; person:Exclude<Person,'eli'>; title:string; x:number;z:number }[]=[
  {lesson:1,person:'mom',title:'Mom',x:-4.50,z:3.05},
  {lesson:2,person:'dad',title:'Dad',x:-2.16,z:-3.34},
  {lesson:3,person:'grandma',title:'Grandma',x:4.24,z:-1.12},
  {lesson:4,person:'grandpa',title:'Grandpa',x:4.93,z:2.96},
];

const at=(parent:T.Object3D,x:number,y:number,z:number)=>{
  const group=new T.Group();
  group.position.set(x,y,z);
  parent.add(group);
  return group;
};

function loft(parent:T.Object3D,material:T.Material,rings:readonly Shape[],sides=24) {
  const points:number[]=[], uv:number[]=[], indices:number[]=[];
  const ascending=rings.at(-1)![0]>=rings[0][0];
  for(const [row,[y,width,depth,offset=0]] of rings.entries()) {
    for(let i=0;i<=sides;i++) {
      const angle=i/sides*Math.PI*2;
      points.push(Math.sin(angle)*width,y,Math.cos(angle)*depth+offset);
      uv.push(i/sides,row/(rings.length-1));
      if(row&&i) {
        const a=(row-1)*(sides+1)+i, b=row*(sides+1)+i;
        if(ascending) indices.push(a-1,a,b-1,a,b,b-1);
        else indices.push(a-1,b-1,a,a,b-1,b);
      }
    }
  }
  const data=new T.BufferGeometry();
  data.setAttribute('position',new T.Float32BufferAttribute(points,3));
  data.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  data.setIndex(indices);
  data.computeVertexNormals();
  const mesh=new T.Mesh(data,material);
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

let sharedShadow:T.MeshBasicMaterial|undefined;
function contact(parent:T.Group) {
  if(!sharedShadow) {
    const canvas=document.createElement('canvas'); canvas.width=64; canvas.height=64;
    const context=canvas.getContext('2d')!;
    const gradient=context.createRadialGradient(32,32,1,32,32,31);
    gradient.addColorStop(0,'rgba(30,25,20,.46)');
    gradient.addColorStop(.52,'rgba(30,25,20,.22)');
    gradient.addColorStop(1,'rgba(30,25,20,0)');
    context.fillStyle=gradient; context.fillRect(0,0,64,64);
    sharedShadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(.57,.46),sharedShadow);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.004;
  parent.add(shadow);
}

const leather = paint('#47382d',.83);
const sclera = paint('#e4ded2',.42);
const pupil = paint('#201e1b',.45);

export async function loadFamilyFaces(actors: readonly Actor[]) {
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {scene}=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'house/family/faces.glb');
  for(const actor of actors) {
    const person=actor.person;
    const skin=scene.getObjectByName(person+'_skin')!;
    const hair=scene.getObjectByName(person+'_hair')!;
    const features=actor.head.children[0] as T.Group;
    (features.children[0] as T.Mesh).geometry.dispose();
    features.clear();
    features.add(skin,hair);
    actor.torso.getObjectByName('placeholder-neck')!.visible=false;
    for(const side of ['l','r']) {
      const {x,y,z}=scene.getObjectByName(person+'_eye_'+side)!.position;
      const eye=at(features,x,y,z+.001);
      const size=person==='eli'?.011:.013;
      orb(eye,sclera,0,0,0,size,size,size);
      orb(eye,paint(family[person].eyes,.45),0,0,size*.91,size*.48,size*.47,size*.12);
      orb(eye,pupil,0,0,size*1.02,size*.22,size*.24,size*.05);
    }
    if(person==='grandma'||person==='grandpa') {
      const frame=paint(person==='grandma'?'#574034':'#514c43',.56,.20);
      const eye=scene.getObjectByName(person+'_eye_l')!.position;
      const z=eye.z+.023;
      for(const side of [-1,1]) {
        torus(features,frame,.021,.00165,side*eye.x,eye.y,z).scale.y=person==='grandma'?.72:.64;
        rod(features,frame,new T.Vector3(side*(eye.x+.020),eye.y+.006,z),new T.Vector3(side*.078,eye.y+.003,.005),.0015);
      }
      rod(features,frame,new T.Vector3(-eye.x+.020,eye.y+.004,z),new T.Vector3(eye.x-.020,eye.y+.004,z),.0015);
    }
  }
}

let clothWeave:T.CanvasTexture|undefined;
function fabric(color:T.ColorRepresentation) {
  if(!clothWeave) {
    const canvas=document.createElement('canvas'); canvas.width=128; canvas.height=128;
    const context=canvas.getContext('2d')!;
    context.fillStyle='#808080';
    context.fillRect(0,0,128,128);
    for(let row=0;row<128;row+=4) {
      for(let col=0;col<128;col+=4) {
        context.fillStyle=(row+col)%8===0?'#ababab':'#555555';
        context.fillRect(col,row,3,2);
      }
    }
    clothWeave=new T.CanvasTexture(canvas);
    clothWeave.wrapS=clothWeave.wrapT=T.RepeatWrapping;
    clothWeave.repeat.set(3,3);
  }
  return new T.MeshStandardMaterial({color,roughness:.94,bumpMap:clothWeave,bumpScale:.0007});
}

type Arm={ shoulder:T.Group; elbow:T.Group; hand:T.Group };
type Leg={ hip:T.Group; knee:T.Group; ankle:T.Group };
export type Actor={
  root:T.Group; rig:T.Group; chest:T.Group; torso:T.Group; head:T.Group; arms:Arm[]; legs:Leg[];
  height:number; name:string; person:Person; motion:Motion; heading:number; phase:number;
};

export function makeActor(parent:T.Object3D,person:Person) {
  const info=family[person];
  const root=at(parent,0,0,0);
  root.name=info.name;
  contact(root);
  const rig=at(root,0,0,0);
  rig.scale.setScalar(info.height/1.66);
  const chest=at(rig,0,.855,0);
  const torso=at(chest,0,-.855,0);
  const skin=paint(info.skin,.69);
  const textile=fabric(info.shirt);
  const trim=paint(new T.Color(info.shirt).multiplyScalar(.75),.91);
  const pants=fabric(info.pants);
  const shoes=paint(info.shoes,.66);
  const width=info.shoulders;
  loft(torso,textile,[
    [.825,.139*width,.084,.002],[.837,.149*width,.089,.002],[.868,.149*width,.092,.004],[.910,.141*width,.088,.006],
    [.960,.126*width,.081,0],[.994,.134*width,.086,.002],[1.055,.135*width,.092,.003],[1.115,.148*width,.093,.002],[1.165,.169*width,.101,.001],
    [1.272,.184*width,.088,-.002],[1.337,.166*width,.074,-.004],[1.385,.090*width,.056,-.004],
    [1.397,.051*width,.043,-.002],[1.397,.001,.001,-.001],
  ]);
  const neck=loft(torso,skin,[[1.371,.043,.038,.004],[1.466,.039,.032,.006]]);
  neck.name='placeholder-neck';
  torus(torso,trim,.049,.007,0,1.382,.004,true).scale.set(1.23,.84,1);
  if(person==='eli') {
    const pocket=block(torso,textile,.156,.068,.028,0,.968,.078,.013);
    pocket.rotation.x=-.10;
    for(const x of [-.070,.070]) rod(torso,trim,new T.Vector3(x,.987,.089),new T.Vector3(x*.63,.946,.092),.0024);
    for(const x of [-.024,.024]) rod(torso,paint('#d9bd9a'),new T.Vector3(x,1.365,.043),new T.Vector3(x*.91,1.252,.075),.0029);
  } else if(person==='dad'||person==='grandpa'||person==='grandma') {
    rod(torso,trim,new T.Vector3(0,1.35,.062),new T.Vector3(0,.852,.093),.007);
    for(const y of [1.23,1.134,1.037,.942]) orb(torso,paint('#b4a58f',.69),0,y,.101,.006,.006,.0032);
    if(person==='grandpa') {
      for(const x of [-.113,.113]) rod(torso,trim,new T.Vector3(x,1.281,.069),new T.Vector3(x*.9,1.050,.087),.005);
    }
  } else {
    orb(torso,trim,-.099,1.186,.077,.0045,.005,.0025);
  }
  loft(torso,pants,[[.792,.108*width,.065],[.827,.144*width,.085],[.872,.139*width,.083]]);
  const head=at(torso,0,1.422,0);
  const features=at(head,0,.120,0);
  features.scale.setScalar(info.head);
  orb(features,skin,0,.004,0,.075,.104,.080);
  const arms:Arm[]=[], legs:Leg[]=[];
  for(const side of [-1,1]) {
    const shoulder=at(torso,side*.155*width,1.298,.002);
    loft(shoulder,textile,[[.046,.001,.001],[.023,.037,.038],[-.007,.051,.047],[-.054,.055,.052],[-.14,.040,.041],[-.234,.033,.033],[-.265,.030,.032]]);
    const elbow=at(shoulder,0,-.25,.002);
    orb(elbow,textile,0,-.004,0,.034,.046,.033);
    const sleeve:Shape[]=[[.019,.032,.033],[-.046,.035,.033],[-.11,.032,.034]];
    if(person!=='dad') sleeve.push([-.16,.027,.028],[-.224,.023,.023]);
    loft(elbow,textile,sleeve);
    if(person==='dad') {
      loft(elbow,trim,[[-.114,.033,.035],[-.145,.033,.033]]);
      loft(elbow,skin,[[-.146,.029,.028],[-.192,.026,.023],[-.241,.020,.019]]);
    } else loft(elbow,trim,[[-.205,.025,.027],[-.241,.023,.023]]);
    const hand=at(elbow,0,-.253,.006);
    orb(hand,skin,0,-.006,0,.022,.024,.015);
    orb(hand,skin,-side*.022,-.010,.006,.008,.017,.010).rotation.z=side*.33;
    for(let finger=0;finger<4;finger++) {
      const x=side*(finger-1.5)*.010;
      const length=[.024,.029,.027,.021][finger];
      orb(hand,skin,x,-.025,.001,.0067,length*.64,.0078).rotation.x=-.21;
      orb(hand,skin,x,-.025-length*.73,.006,.006,length*.35,.0065).rotation.x=-.37;
    }
    const bones=hand.children.map(child=>{
      const mesh=child as T.Mesh;
      mesh.updateMatrix();
      return mesh.geometry.applyMatrix4(mesh.matrix);
    });
    hand.clear();
    hand.add(new T.Mesh(mergeGeometries(bones),skin));
    for(const geometry of bones) geometry.dispose();
    arms.push({shoulder,elbow,hand});
    const hip=at(rig,side*.077*width,.854,0);
    loft(hip,pants,[[.022,.070,.077],[-.108,.066,.072],[-.170,.064,.068],[-.250,.052,.062],[-.331,.049,.053],[-.369,.044,.048]]);
    const knee=at(hip,0,-.365,0);
    loft(knee,pants,[[.006,.044,.048],[-.113,.045,.045],[-.237,.038,.039],[-.356,.031,.033],[-.418,.034,.035]]);
    orb(knee,shoes,0,-.456,.026,.047,.031,.092);
    block(knee,leather,.078,.015,.162,0,-.482,.035,.007);
    const ankle=at(knee,0,-.418,0);
    legs.push({hip,knee,ankle});
  }
  root.traverse((part)=>{ if(part instanceof T.Mesh) part.castShadow=false; });
  return {root,rig,chest,torso,head,arms,legs,height:info.height,name:info.name,person,motion:'idle',heading:0,phase:Object.keys(family).indexOf(person)*1.71} satisfies Actor;
}

export function faceToward(actor:Actor,x:number,z:number) {
  const dx=x-actor.root.position.x, dz=z-actor.root.position.z;
  if(Math.hypot(dx,dz)>.01) actor.heading=Math.atan2(dx,dz);
}

export function poseActor(actor:Actor,motion:Motion,t:number,weight=1,dt=1) {
  actor.motion=motion;
  const a=1-Math.exp(-dt*11);
  const step=t*9;
  const sway=t*1.48+actor.phase;
  const gait=motion==='walk'?Math.sin(step)*.54*weight:0;
  const lean=motion==='work'?.12:motion==='walk'?.055:.014;
  const gesturing=motion==='talk'?.52+.28*Math.sin(t*3.9):0;
  const turning=actor.heading-actor.root.rotation.y;
  actor.root.rotation.y+=Math.atan2(Math.sin(turning),Math.cos(turning))*a;
  const ease=(value:number,goal:number)=>T.MathUtils.lerp(value,goal,a);
  actor.chest.rotation.x=ease(actor.chest.rotation.x,lean+Math.sin(sway)*.014);
  actor.chest.rotation.z=ease(actor.chest.rotation.z,Math.sin(sway*.61)*.038+gait*.045);
  actor.chest.rotation.y=ease(actor.chest.rotation.y,gait*.19+gesturing*.060);
  actor.chest.position.y=ease(actor.chest.position.y,.855+(motion==='walk'?Math.sin(step*2+.9)*.013:Math.sin(sway)*.005));
  actor.head.rotation.x=ease(actor.head.rotation.x,motion==='work'?.17:Math.sin(sway*1.56)*.034+gesturing*.035-(actor.person==='eli'&&motion==='idle'?.05:0));
  actor.head.rotation.y=ease(actor.head.rotation.y,Math.sin(sway*.77)*.065-gait*.12);
  actor.head.rotation.z=ease(actor.head.rotation.z,Math.sin(sway*.72)*.041+gesturing*.04);
  for(let i=0;i<2;i++) {
    const side=i===0?-1:1;
    const {hip,knee}=actor.legs[i];
    const stride=side*gait;
    hip.rotation.x=ease(hip.rotation.x,stride+(i===0?-.040:.025));
    hip.rotation.z=ease(hip.rotation.z,side*.052);
    knee.rotation.x=ease(knee.rotation.x,(motion==='walk'?Math.max(0,-stride)*.92:0)+(i===0?.075:.041));
    const {shoulder,elbow,hand}=actor.arms[i];
    const talking=i===1?gesturing:gesturing*.31;
    const working=motion==='work'?(i===1?1:.52):0;
    const offering=motion==='give'&&i===1||motion==='receive'&&i===0?1:0;
    shoulder.rotation.z=ease(shoulder.rotation.z,side*(.092+talking*.14+working*.10));
    shoulder.rotation.x=ease(shoulder.rotation.x,.062+stride*.75-talking*.55-working*.42-offering*.55);
    shoulder.rotation.y=ease(shoulder.rotation.y,-side*(.09+talking*.38+working*.22));
    elbow.rotation.x=ease(elbow.rotation.x,-.25-(i===0?.09:0)-talking*.82-working*.64-offering*.76+Math.sin(sway+side)*.045);
    elbow.rotation.z=ease(elbow.rotation.z,-side*(.038+talking*.08));
    hand.rotation.x=ease(hand.rotation.x,-.10-working*.16+talking*.09);
    hand.rotation.y=ease(hand.rotation.y,side*(.30+offering*.45));
  }
}

const down=new T.Vector3(0,-1,0);
export function reach(actor:Actor,index:number,destination:T.Vector3,weight:number) {
  const {shoulder,elbow}=actor.arms[index];
  const upper=.25,lower=.253;
  const offset=actor.torso.worldToLocal(destination.clone()).sub(shoulder.position);
  const length=T.MathUtils.clamp(offset.length(),.04,upper+lower-.005);
  const axis=offset.normalize();
  // Bend the elbow down and slightly out so the forearm clears the body.
  const pole=new T.Vector3(index===0?-.36:.36,-1,-.20);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const along=(upper**2-lower**2+length**2)/(2*length);
  const bend=Math.sqrt(Math.max(0,upper**2-along**2));
  const upperDirection=axis.clone().multiplyScalar(along).addScaledVector(pole,bend);
  const lowerDirection=axis.multiplyScalar(length).sub(upperDirection);
  const upperRotation=new T.Quaternion().setFromUnitVectors(down,upperDirection.normalize());
  const lowerRotation=new T.Quaternion().setFromUnitVectors(down,lowerDirection.normalize().applyQuaternion(upperRotation.clone().invert()));
  shoulder.quaternion.slerp(upperRotation,weight);
  elbow.quaternion.slerp(lowerRotation,weight);
}

export function keepsake(parent:T.Object3D,lesson:Lesson) {
  const gift=at(parent,0,0,0);
  if(lesson===1) {
    garment(gift,'scarf','#b1938e',0,0,0).scale.setScalar(.84);
    for(const x of [-.043,-.024,-.006,.014,.034,.052]) rod(gift,paint('#d8b8a3'),new T.Vector3(x,.018,.065),new T.Vector3(x,.017,.091),.0027);
  } else if(lesson===2) {
    glass(gift,0,0,0,'#92765b').scale.set(1.22,.81,1.22);
    torus(gift,paint('#92765b',.39),.031,.006,.055,.046,0);
  } else if(lesson===3) {
    round(gift,paint('#a8794e'),.101,.085,.029,0,.018,0,25);
    const red=paint('#825354');
    round(gift,red,.086,.086,.006,0,.035,0);
    for(const x of [-.057,-.022,.022,.057]) {
      const length=Math.sqrt(.084**2-x*x);
      rod(gift,paint('#dbab73'),new T.Vector3(x,.042,-length),new T.Vector3(x,.042,length),.005);
      rod(gift,paint('#dbab73'),new T.Vector3(-length,.043,x),new T.Vector3(length,.043,x),.005);
    }
  } else plant(gift,0,0,0,.48,1,true);
  return gift;
}
