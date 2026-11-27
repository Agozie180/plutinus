import * as T from 'three';
import type { Lesson } from '../puzzles.ts';
import { block, orb, paint, rod, round, torus } from './materials.ts';
import { garment, glass, plant } from './props.ts';

type Person = 'eli' | 'mom' | 'dad' | 'grandma' | 'grandpa';
type Shape = readonly [number,number,number,number?];
type Motion = 'idle' | 'walk' | 'talk' | 'work' | 'give' | 'receive';

const family = {
  eli:{ name:'Eli',height:1.38,skin:'#ab7657',hair:'#36241d',shirt:'#b87847',pants:'#344e56',shoes:'#51443a',eyes:'#553729',head:1.09,shoulders:.87 },
  mom:{ name:'Maya',height:1.64,skin:'#ad7558',hair:'#34251e',shirt:'#567168',pants:'#615144',shoes:'#5a493c',eyes:'#54362a',head:1,shoulders:.97 },
  dad:{ name:'Owen',height:1.76,skin:'#c08d70',hair:'#4c382c',shirt:'#3e5363',pants:'#5b5746',shoes:'#463c34',eyes:'#50533a',head:1.02,shoulders:1.12 },
  grandma:{ name:'June',height:1.57,skin:'#bc866c',hair:'#b8afa2',shirt:'#8f5951',pants:'#605044',shoes:'#584040',eyes:'#5f493a',head:1.02,shoulders:.92 },
  grandpa:{ name:'Cal',height:1.68,skin:'#b17e62',hair:'#999188',shirt:'#6f7652',pants:'#675342',shoes:'#514438',eyes:'#5c5843',head:1.01,shoulders:1.04 },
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

function face(parent:T.Group,skin:T.MeshStandardMaterial,person:Person) {
  const info=family[person];
  const hair=paint(info.hair,.83);
  const head=at(parent,0,1.542,0);
  head.scale.setScalar(info.head);
  loft(head,skin,[
    [-.087,.001,.002,.025],[-.080,.032,.038,.017],[-.062,.051,.057,.016],[-.039,.068,.061,.012],
    [-.014,.075,.067,.010],[.014,.069,.073,.008],[.042,.069,.072,.004],[.070,.063,.067,-.004],
    [.088,.048,.052,-.008],[.098,.025,.028,-.009],[.101,.001,.002,-.008],
  ]);
  for(const side of [-1,1]) {
    orb(head,skin,side*.070,-.014,-.004,.017,.022,.012);
    orb(head,paint('#9b6452'),side*.076,-.015,.006,.010,.014,.004);
    orb(head,paint('#f4e4d2',.85),side*.031,.010,.071,.015,.0068,.0087);
    orb(head,paint(info.eyes,.44),side*.031,.009,.079,.0062,.006,.002);
    orb(head,paint('#2d2522',.59),side*.031,.009,.080,.0026,.0032,.0012);
    orb(head,hair,side*.031,.029,.069,.017,.0033,.0037).rotation.z=side*.085;
  }
  orb(head,skin,0,.009,.077,.011,.026,.013);
  orb(head,skin,0,-.017,.092,.0145,.011,.0107);
  const lip=paint(person==='mom'||person==='grandma'?'#925a55':'#87594b',.77);
  orb(head,lip,0,-.040,.075,.022,.0046,.0035);
  orb(head,paint('#6c4740'),0,-.0395,.078,.0185,.0012,.0012);
  const style=person==='mom'||person==='grandma';
  loft(head,hair,[
    [style?-.046:.019,style?.071:.077,.063,-.026], [.024,.079,.072,-.022],
    [.049,.080,.075,-.010],[.080,.066,.071,-.006],[.104,.045,.046,0],[.114,.005,.009,0],
  ]);
  for(let i=0;i<6;i++) {
    const x=(i-2.5)*.020;
    const tuft=orb(head,hair,x,.062+Math.sin(i*.7)*.012,.040+(2.5-Math.abs(i-2.5))*.005,.023,.024,.032);
    tuft.rotation.z=person==='eli'?-.48:.29;
  }
  if(person==='mom') orb(head,hair,.001,-.063,-.075,.037,.073,.036).rotation.x=-.22;
  if(person==='grandma') orb(head,hair,.025,.055,-.073,.047,.039,.042);
  if(person==='grandpa') {
    const beard=paint('#847b72',.95);
    orb(head,beard,0,-.066,.054,.046,.023,.020);
    for(const side of [-1,1]) {
      orb(head,beard,side*.025,-.032,.071,.015,.0043,.005).rotation.z=side*-.12;
      orb(head,beard,side*.059,-.044,.043,.010,.022,.014);
    }
  }
  if(person==='grandma'||person==='grandpa') {
    const frames=paint(person==='grandma'?'#694e45':'#5b5550',.64,.20);
    for(const side of [-1,1]) {
      torus(head,frames,.021,.0023,side*.031,.009,.086).scale.y=.79;
      rod(head,frames,new T.Vector3(side*.050,.015,.086),new T.Vector3(side*.078,.012,.007),.0018);
      if(person==='grandma') orb(head,paint('#b09863',.35,.56),side*.077,-.030,.007,.0045,.005,.0038);
    }
    rod(head,frames,new T.Vector3(-.011,.011,.086),new T.Vector3(.011,.011,.086),.0017);
  }
  return head;
}

type Arm={ shoulder:T.Group; elbow:T.Group; hand:T.Group };
type Leg={ hip:T.Group; knee:T.Group };
export type Actor={
  root:T.Group; torso:T.Group; head:T.Group; arms:Arm[]; legs:Leg[];
  height:number; name:string; motion:Motion; heading:number;
};

export function makeActor(parent:T.Object3D,person:Person) {
  const info=family[person];
  const root=at(parent,0,0,0);
  root.name=info.name;
  contact(root);
  const rig=at(root,0,0,0);
  rig.scale.setScalar(info.height/1.66);
  const torso=at(rig,0,0,0);
  const skin=paint(info.skin,.69);
  const textile=paint(info.shirt,.88);
  const trim=paint(new T.Color(info.shirt).multiplyScalar(.75),.91);
  const pants=paint(info.pants,.91);
  const shoes=paint(info.shoes,.66);
  const width=info.shoulders;
  loft(torso,textile,[
    [.809,.095*width,.053,-.003],[.826,.145*width,.089,.001],[.882,.151*width,.093,.004],
    [.960,.126*width,.081,0],[1.055,.135*width,.092,.003],[1.165,.169*width,.101,.001],
    [1.272,.184*width,.088,-.002],[1.337,.166*width,.074,-.004],[1.385,.090*width,.056,-.004],
    [1.397,.051*width,.043,-.002],[1.397,.001,.001,-.001],
  ]);
  loft(torso,skin,[[1.374,.043,.034],[1.475,.041,.033,.013]]);
  torus(torso,trim,.049,.007,0,1.382,.004,true).scale.set(1.23,.84,1);
  if(person==='eli') {
    const pocket=orb(torso,trim,0,.980,.087,.077,.039,.013);
    pocket.rotation.x=-.14;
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
  const head=face(torso,skin,person);
  const arms:Arm[]=[], legs:Leg[]=[];
  for(const side of [-1,1]) {
    const shoulder=at(torso,side*.168*width,1.298,.002);
    loft(shoulder,textile,[[0,.047,.046],[-.054,.055,.052],[-.14,.040,.041],[-.234,.033,.033],[-.265,.030,.032]]);
    const elbow=at(shoulder,0,-.25,.002);
    loft(elbow,textile,[[.019,.032,.033],[-.046,.035,.033],[-.13,.028,.029],[-.224,.023,.023],[-.235,.023,.022]]);
    loft(elbow,trim,[[-.208,.024,.025],[-.235,.023,.023]]);
    const hand=at(elbow,0,-.253,.006);
    orb(hand,skin,0,-.008,0,.025,.045,.016);
    orb(hand,skin,-side*.021,-.006,.006,.009,.021,.010).rotation.z=side*.27;
    arms.push({shoulder,elbow,hand});
    const hip=at(rig,side*.077*width,.854,0);
    loft(hip,pants,[[.022,.070,.077],[-.133,.063,.067],[-.250,.052,.062],[-.369,.044,.048]]);
    const knee=at(hip,0,-.365,0);
    loft(knee,pants,[[.006,.044,.048],[-.113,.045,.045],[-.237,.038,.039],[-.356,.031,.033],[-.418,.034,.035]]);
    orb(knee,shoes,0,-.456,.026,.047,.031,.092);
    block(knee,trim,.074,.013,.161,0,-.482,.035,.006);
    legs.push({hip,knee});
  }
  root.traverse((part)=>{ if(part instanceof T.Mesh) part.castShadow=false; });
  return {root,torso,head,arms,legs,height:info.height,name:info.name,motion:'idle',heading:0} satisfies Actor;
}

export function faceToward(actor:Actor,x:number,z:number) {
  const dx=x-actor.root.position.x, dz=z-actor.root.position.z;
  if(Math.hypot(dx,dz)>.01) actor.heading=Math.atan2(dx,dz);
}

export function poseActor(actor:Actor,motion:Motion,t:number,weight=1) {
  actor.motion=motion;
  actor.root.rotation.y=actor.heading;
  actor.torso.position.y=motion==='walk'?Math.abs(Math.sin(t*9))*.016:0;
  actor.head.rotation.x=motion==='work'?.14:motion==='talk'?Math.sin(t*4)*.035:0;
  actor.head.rotation.z=motion==='talk'?.052:0;
  const gait=motion==='walk'?Math.sin(t*8.5)*.49*weight:0;
  for(let i=0;i<2;i++) {
    const side=i===0?-1:1;
    const {hip,knee}=actor.legs[i];
    hip.rotation.x=side*gait;
    knee.rotation.x=motion==='walk'?Math.max(0,-side*gait)*.93:0;
    const {shoulder,elbow}=actor.arms[i];
    const moving=motion==='work'&&i===1;
    const offering=(motion==='give'&&i===1)||(motion==='receive'&&i===0);
    const speaking=motion==='talk'&&i===1;
    shoulder.rotation.z=(i===1?1:-1)*(offering?.19:.079);
    shoulder.rotation.x=offering?-.68:moving?-.49:speaking?-.37:-side*gait*.60;
    elbow.rotation.x=offering?-.75:moving?-.88:speaking?-.75:-.14;
    elbow.rotation.z=offering?.065*side:0;
  }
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
