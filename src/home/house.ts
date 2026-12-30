import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Lesson } from '../puzzles.ts';
import { block, flatLabel, orb, paint, rod, round, texture, torus } from './materials.ts';
import { basket, garment, glass, oak, plant, plate, steel, utensil, waterCan, white } from './props.ts';

export type Station = {
  id: Lesson;
  room: string;
  task: string;
  adult: string;
  x: number;
  y: number;
  z: number;
  front: 1 | -1;
  approach: number;
  cameraDistance: number;
  cameraHeight: number;
};

export const stations: readonly Station[] = [
  { id:1,room:'Laundry',task:'Sort the wash',adult:'Mom',x:-3.45,y:.94,z:4.38,front:-1,approach:3.1,cameraDistance:1.10,cameraHeight:1.12 },
  { id:2,room:'Kitchen',task:'Wash the dishes',adult:'Dad',x:-3.35,y:.94,z:-4.39,front:1,approach:-3.22,cameraDistance:1.09,cameraHeight:.98 },
  { id:3,room:'Dining room',task:'Set the table',adult:'Grandma',x:3.07,y:.775,z:-2.28,front:1,approach:-1.2,cameraDistance:1.23,cameraHeight:1.53 },
  { id:4,room:'Sunroom',task:'Care for the plants',adult:'Grandpa',x:3.74,y:.90,z:4.02,front:-1,approach:2.99,cameraDistance:.98,cameraHeight:1.11 },
];

export type Barrier = { x: number; z: number; w: number; d: number };
const trim = paint('#d1c5ac');
const brass = paint('#aa8451',.29,.7);
const brown = paint('#533d31');
const dark = paint('#262a24',.58);
const teal = paint('#344a40',.65);
const worktop = paint('#d0c4ab',.44);
const cabinetFace = paint('#577065',.57);
const tile = paint('#ede1cf',.66);
const warmShade = new T.MeshStandardMaterial({ color:'#b1804d',emissive:'#ffc784',emissiveIntensity:2.15,roughness:.38 });
const concrete = paint('#737065',.91);

function curtain(parent: T.Group,x: number,z: number,height: number, direction: 1|-1) {
  for (let i=0;i<13;i++) {
    const q = (i % 3 === 0 ? 1 : .75);
    const color = i % 3 === 0 ? '#b2a188' : i % 2 === 0 ? '#c1ad91' : '#b8a68c';
    block(parent,paint(color,.97),.044,height,.055,x+i*.034*direction,1.63,z+q*.032,.009);
  }
}

function recess(parent: T.Group,x: number,z: number,w: number, height = 1.33,y = 1.67) {
  const glassMat = new T.MeshPhysicalMaterial({ color:'#a9bcaa',roughness:.23,transparent:true,opacity:.14,depthWrite:false });
  const glazing = block(parent,glassMat,w-.075,height-.064,.012,x,y,z+.089);
  glazing.castShadow=false;
  for(const side of [-1,1]) {
    block(parent,trim,.121,height+.11,.158,x+side*w*.505,y,z+.035,.01);
    block(parent,trim,w+.15,.097,.158,x,y+side*height*.52,z+.035,.01);
  }
  for (let n=0;n<=2;n++) block(parent,trim,.059,height,.13,x+ (n-1)*w*.49,y,z+.11,.007);
  for (const py of [y-height/2,y+.07,y+height/2]) block(parent,trim,w,.047,.125,x,py,z+.11,.007);
  block(parent,oak,w+.21,.057,.28,x,y-height/2-.044,z+.111,.011);
}

function drawer(parent: T.Group,x: number,z: number,w: number,y: number, height: number, front: 1|-1, material = cabinetFace) {
  block(parent,material,w,height,.026,x,y,z,.007);
  if (height>.29) block(parent,material,w-.12,height-.13,.023,x,y,z+front*.014,.006);
  block(parent,brass,Math.min(w*.42,.20),.017,.037,x,y+height*.27,z+front*.036,.007);
}

function counter(parent: T.Group,x: number,z: number,w: number,d: number,front: 1|-1, height = .94, material = teal, top = true) {
  block(parent,material,w,.80,d-.045,x,.43,z,.012);
  block(parent,brown,w-.064,.085,d-.09,x,.05,z,.004);
  if (top) block(parent,worktop,w+.03,.055,d+.044,x,height-.028,z,.010);
  const segments = Math.max(1,Math.round(w/.59));
  for (let i=0;i<segments;i++) {
    const bw = w/segments;
    const bx = x-w/2+bw*(i+.5);
    drawer(parent,bx,z+front*d*.487,bw-.022,.434,.44,front,material);
    drawer(parent,bx,z+front*d*.487,bw-.022,.733,.131,front,material);
  }
}

function pendants(parent:T.Group, positions: readonly [number,number][], height = 2.06, strength = 11) {
  for (const [x,z] of positions) {
    round(parent,dark,.011,.011,2.84-height,x,(2.84+height)/2,z,10);
    round(parent,brass,.088,.22,.18,x,height,z,30);
    round(parent,warmShade,.18,.185,.015,x,height-.091,z,32);
    const glow = new T.PointLight('#ffd2a0',strength,6,2);
    glow.position.set(x,height-.14,z);
    parent.add(glow);
  }
}

function chair(parent:T.Group,x:number,z:number,rotation:number) {
  const seat = new T.Group();
  seat.position.set(x,0,z); seat.rotation.y=rotation;
  parent.add(seat);
  block(seat,oak,.439,.051,.40,0,.442,0,.023);
  block(seat,paint('#ada089'),.391,.041,.351,0,.473,0,.019);
  for (const sx of [-1,1]) {
    for (const sz of [-1,1]) block(seat,oak,.038,.45,.039,sx*.173,.23,sz*.156,.005);
    block(seat,oak,.039,.44,.04,sx*.167,.68,-.16,.004);
  }
  block(seat,oak,.374,.136,.044,0,.814,-.167,.025);
}

function framedArt(parent:T.Group,x:number,y:number,z:number,w:number,h:number,rotation=0) {
  const frame = new T.Group(); frame.position.set(x,y,z); frame.rotation.y=rotation; parent.add(frame);
  block(frame,oak,w,h,.052,0,0,0,.009);
  block(frame,white,w-.052,h-.054,.019,0,0,.031,.002);
  block(frame,paint('#bca98d'),w*.69,h*.69,.007,0,0,.043);
  orb(frame,paint('#7c8468'),0,-h*.12,.050,w*.27,h*.22,.003);
  orb(frame,paint('#d1a66f'),w*.12,h*.11,.051,w*.082,w*.082,.003);
  orb(frame,paint('#455648'),-w*.16,-h*.18,.053,w*.19,h*.113,.003);
}

function refrigerator(parent:T.Group,x:number,z:number) {
  const metal = paint('#a9a8a3',.32,.6);
  block(parent,metal,.77,1.93,.73,x,.978,z,.038);
  block(parent,metal,.753,1.287,.076,x,1.26,z+.39,.023);
  block(parent,metal,.753,.547,.076,x,.329,z+.39,.025);
  block(parent,steel,.024,.42,.046,x+.272,1.15,z+.441,.008);
  block(parent,steel,.37,.021,.043,x,.55,z+.442,.008);
  return new T.Vector3(x-.055,1.56,z+.431);
}

function washer(parent:T.Group,x:number,z:number) {
  const body = paint('#cec8b9',.52);
  block(parent,body,.61,.85,.63,x,.425,z,.022);
  block(parent,paint('#e3ddce',.47),.565,.13,.036,x,.739,z-.327,.01);
  round(parent,steel,.028,.028,.026,x+.16,.739,z-.351).rotation.x=Math.PI/2;
  block(parent,dark,.12,.04,.018,x-.18,.744,z-.353,.005);
  torus(parent,steel,.201,.03,x,.429,z-.335);
  const glassDoor = orb(parent,paint('#393c36',.23,.31),x,.429,z-.351,.187,.185,.031);
  glassDoor.castShadow=false;
  torus(parent,paint('#a9ae9d',.28,.48),.151,.006,x,.429,z-.385);
}

function combineArchitecture(home:T.Group,ignored:ReadonlySet<T.Object3D>) {
  home.updateMatrixWorld(true);
  const groups=new Map<string,T.Mesh<T.BufferGeometry,T.Material>[]>();
  home.traverse((object)=>{
    if(!(object instanceof T.Mesh)||ignored.has(object)||Array.isArray(object.material)||object.material.transparent||
      object.geometry.getAttribute('position')===undefined) return;
    const key=[object.material.id,Number(object.castShadow),Number(object.receiveShadow),
      Object.keys(object.geometry.attributes).sort().join(',')].join(':');
    const items=groups.get(key)??[];
    items.push(object as T.Mesh<T.BufferGeometry,T.Material>);
    groups.set(key,items);
  });
  for(const items of groups.values()) {
    if(items.length<3) continue;
    const fragments=items.map((object)=>{
      const geom=object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone();
      return geom.applyMatrix4(object.matrixWorld);
    });
    const merged=mergeGeometries(fragments);
    for(const fragment of fragments) fragment.dispose();
    if(!merged) continue;
    const mesh=new T.Mesh(merged,items[0].material);
    mesh.castShadow=items[0].castShadow; mesh.receiveShadow=items[0].receiveShadow;
    home.add(mesh);
    for(const source of items) {
      source.removeFromParent();
      if(!source.geometry.userData.cached) source.geometry.dispose();
    }
  }
}

export function buildHouse(scene:T.Scene) {
  const home = new T.Group(); scene.add(home);
  const obstacles: Barrier[] = [];
  const zones = new Map<Lesson,T.Group>();
  const solid = (material:T.Material,w:number,h:number,d:number,x:number,y:number,z:number, radius=0) => {
    obstacles.push({ x,z,w,d });
    return block(home,material,w,h,d,x,y,z,radius);
  };
  const plaster = new T.MeshStandardMaterial({
    color:'#e0d4bc', roughness:.83, map:texture('plaster.jpg',3,1),
    normalMap:texture('plaster-normal.jpg',3,1,false), normalScale:new T.Vector2(.11,.11),
  });
  const floorMat = new T.MeshStandardMaterial({
    color:'#a9b6ad', roughness:.85, map:texture('wood-floor.jpg',3.55,3.1), roughnessMap:texture('wood-floor-rough.jpg',3.55,3.1,false),
  });
  const floor = new T.Mesh(new T.PlaneGeometry(12,10),floorMat);
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; home.add(floor);
  block(home,paint('#b9b3a1'),12,.11,10,0,2.825,0);
  const wallZ = (from:number,to:number,z:number,h=2.78,y=h/2) => {
    const l = to-from, x=(from+to)/2;
    if (y-h/2<.1) {
      solid(plaster,l,h,.16,x,y,z);
      block(home,trim,l,.108,.21,x,.06,z,.009);
    } else block(home,plaster,l,h,.16,x,y,z);
  };
  const wallX = (from:number,to:number,x:number,h=2.78,y=h/2) => {
    const l=to-from,z=(from+to)/2;
    if (y-h/2<.1) {
      solid(plaster,.16,h,l,x,y,z);
      block(home,trim,.215,.109,l,x,.06,z,.009);
    } else block(home,plaster,.16,h,l,x,y,z);
  };
  wallZ(-6,6,5);
  wallZ(-6,-5.15,-5); wallZ(-1.56,1.15,-5); wallZ(4.98,6,-5);
  for (const [from,to] of [[-5.15,-1.56],[1.15,4.98]]) {
    wallZ(from,to,-5,.99,.495);
    wallZ(from,to,-5,.465,2.547);
    recess(home,(from+to)/2,-4.98,to-from,1.33,1.66);
  }
  curtain(home,1.21,-4.79,1.52,1);
  curtain(home,4.91,-4.79,1.52,-1);
  wallX(-5,5,-6);
  wallX(-5,.91,6);
  wallX(.91,1.48,6); wallX(4.57,5,6);
  wallX(1.48,4.57,6,.81,.405); wallX(1.48,4.57,6,.45,2.555);
  const glazing = new T.Group(); glazing.position.set(5.995,0,0); glazing.rotation.y=-Math.PI/2; home.add(glazing);
  recess(glazing,3.025,0,3.09,1.58,1.60);
  wallZ(-6,-1.07,.79); wallZ(1.07,6,.79);
  wallZ(-1.07,1.07,.79,.46,2.55);
  for (const x of [-1.13,1.13]) {
    wallX(.79,2.25,x); wallX(3.74,5,x); wallX(2.25,3.74,x,.49,2.545);
    for (const z of [2.24,3.75]) block(home,oak,.22,2.30,.066,x,1.15,z,.007);
    block(home,oak,.22,.067,1.57,x,2.30,2.995,.008);
  }
  for (const x of [-1.07,1.07]) block(home,oak,.061,2.32,.222,x,1.16,.79,.008);
  block(home,oak,2.2,.07,.20,0,2.318,.79,.008);
  framedArt(home,-.95,1.64,1.54,.53,.63,Math.PI/2);
  framedArt(home,.953,1.53,4.30,.54,.57,-Math.PI/2);
  block(home,brown,1.04,2.18,.112,0,1.09,4.915,.015);
  block(home,oak,.941,2.059,.049,0,1.09,4.825,.014);
  block(home,brown,.676,.90,.017,0,1.34,4.792,.003);
  orb(home,brass,.36,1.00,4.75,.04,.035,.031);
  block(home,paint('#776b54'),.97,.012,.65,0,.011,4.12,.012);

  // Kitchen cabinetry and a basin recessed into the stone worktop.
  counter(home,-3.46,-4.55,3.13,.72,1,.94,teal,false);
  obstacles.push({x:-3.46,z:-4.55,w:3.15,d:.74});
  const sinkX = stations[1].x, sinkZ = stations[1].z;
  block(home,worktop,.84,.057,.76,-4.618,.912,-4.55,.008);
  block(home,worktop,1.32,.057,.76,-2.544,.912,-4.55,.009);
  block(home,worktop,1.03,.057,.20,sinkX,.912,-4.83,.008);
  block(home,worktop,1.03,.057,.115,sinkX,.912,-4.20,.008);
  block(home,steel,1.00,.039,.63,sinkX,.884,sinkZ-.065,.012);
  block(home,paint('#484b45',.47,.42),.902,.01,.526,sinkX,.907,sinkZ-.065,.006);
  block(home,steel,.877,.012,.51,sinkX,.914,sinkZ-.066,.012);
  round(home,paint('#48504b',.23,.6),.041,.043,.009,sinkX,.923,sinkZ-.070,26);
  rod(home,steel,new T.Vector3(sinkX,.925,-4.79),new T.Vector3(sinkX,1.191,-4.79),.019);
  rod(home,steel,new T.Vector3(sinkX,1.19,-4.79),new T.Vector3(sinkX,1.253,-4.60),.018);
  rod(home,steel,new T.Vector3(sinkX,1.247,-4.615),new T.Vector3(sinkX,1.177,-4.515),.018);
  round(home,brass,.021,.023,.08,sinkX+.167,.977,-4.76,16);
  for (let i=0;i<14;i++) block(home,tile,.20,.195,.025,-5.0+i*.221,1.016,-4.91,.005);
  const fridge = refrigerator(home,-5.49,-4.55);
  obstacles.push({x:-5.49,z:-4.55,w:.78,d:.81});
  const cardMaterial = new T.MeshStandardMaterial({color:'#ddd4bc',side:T.FrontSide});
  const postcard = block(home,cardMaterial,.255,.321,.010,fridge.x,fridge.y,fridge.z+.012,.005);
  postcard.rotation.z=.10;
  const lofiMap = new T.TextureLoader().load('/art/yeti.webp'); lofiMap.colorSpace=T.SRGBColorSpace;
  const lofi = new T.Mesh(new T.PlaneGeometry(.19,.237),new T.MeshBasicMaterial({map:lofiMap,alphaTest:.3,transparent:true}));
  lofi.position.copy(fridge).add(new T.Vector3(0,.022,.019)); lofi.rotation.z=.1; home.add(lofi);
  orb(home,paint('#855747'),fridge.x-.008,fridge.y+.149,fridge.z+.029,.021,.021,.009);
  flatLabel(home,'Hello from Lofi',.222,fridge.x,fridge.y-.116,fridge.z+.021,{background:'#ded2b6'});
  for (const z of [-2.86,-2.27,-1.65,-1.03]) {
    block(home,teal,.65,.815,.588,-5.57,.453,z,.007);
    block(home,worktop,.714,.052,.63,-5.57,.914,z,.011);
    block(home,brass,.044,.017,.206,-5.224,.687,z,.006);
  }
  obstacles.push({x:-5.57,z:-1.91,w:.71,d:2.46});
  const rangeX=-5.58, rangeZ=-2.56;
  block(home,dark,.69,.044,.604,rangeX,.96,rangeZ,.010);
  for(const i of [-1,1]) for(const n of [-1,1]) torus(home,steel,.093,.009,rangeX+.151*i,.986,rangeZ+n*.14,true);
  block(home,steel,.64,.07,.062,-5.40,1.86,-2.50,.008);
  for (const z of [-1.42,-.94]) round(home,paint('#aa795c'),.102,.080,.215,-5.51,1.054,z);
  block(home,oak,.266,.023,.447,-2.22,.955,-4.49,.011);
  glass(home,-4.78,.945,-4.64,'#a6856c');
  plant(home,-2.06,.947,-4.65,.54,3);
  pendants(home,[[-3.79,-3.62],[-4.75,-1.61]],2.30,17);

  // Dining table, linen, chairs, and a low sideboard.
  const dining=stations[2];
  solid(oak,2.64,.073,1.105,dining.x,.739,dining.z,.024);
  for(const x of [-1,1]) for(const z of [-1,1]) block(home,oak,.071,.72,.076,dining.x+x*1.14,.365,dining.z+z*.427,.011);
  block(home,paint('#aa9a80',.99),3.59,.014,2.65,dining.x,.012,dining.z,.012);
  for(const z of [-1,1]) block(home,paint('#776952'),3.47,.009,.037,dining.x,.021,dining.z+z*1.249);
  for(const x of [-.83,0,.83]) chair(home,dining.x+x,dining.z-.89,Math.PI);
  chair(home,dining.x+1.72,dining.z,Math.PI/2);
  obstacles.push({x:dining.x,z:dining.z-.89,w:2.13,d:.40},{x:dining.x+1.72,z:dining.z,w:.48,d:.47});
  solid(oak,1.83,.78,.42,4.92,.40,-.26,.020);
  for(const x of [4.4,4.92,5.44]) {
    block(home,paint('#72513e'),.477,.54,.027,x,.412,-.035,.007);
    orb(home,brass,x,.555,-.005,.021,.021,.016);
  }
  plant(home,5.40,.79,-.26,.75,3);
  framedArt(home,5.89,1.65,-1.54,.93,.78,-Math.PI/2);
  framedArt(home,5.89,1.65,-3.27,.80,.72,-Math.PI/2);
  pendants(home,[[2.45,-2.36],[3.68,-2.36]],1.99,16);

  // Utility room and laundry work surface.
  counter(home,-3.43,4.42,2.63,.84,-1,.94,paint('#46504a',.39));
  obstacles.push({x:-3.43,z:4.42,w:2.67,d:.86});
  washer(home,-5.19,4.52);
  obstacles.push({x:-5.19,z:4.52,w:.63,d:.68});
  for(let x=0;x<7;x++) for(let z=0;z<6;z++) {
    block(home,paint((x+z)%2===0?'#9f998b':'#aba294',.57),.655,.008,.657,-5.51+x*.659,.009,1.02+z*.658);
  }
  block(home,oak,1.64,.049,.304,-3.58,1.66,4.777,.011);
  for (const [x,color] of [[-4.2,'#908475'],[-3.8,'#b69d7e'],[-3.44,'#6b786b']] as const) {
    round(home,paint(color,.34),.084,.077,.242,x,1.804,4.77,28);
    round(home,brass,.079,.079,.025,x,1.926,4.77,28);
  }
  const laundryLabel=flatLabel(home,'SORT BY FABRIC',.42,-2.48,1.51,4.905); laundryLabel.name='intro-laundry-label'; laundryLabel.rotation.y=Math.PI;
  pendants(home,[[-3.96,3.63]],2.31,12);

  // Sunroom console and a reading corner alongside the windows.
  counter(home,3.75,4.07,2.67,.72,-1,.90,paint('#655347'));
  obstacles.push({x:3.75,z:4.07,w:2.70,d:.78});
  const upholstery = paint('#8d8b71',.91);
  solid(upholstery,1.67,.36,.78,4.73,.284,1.24,.071);
  block(home,upholstery,1.7,.455,.18,4.73,.602,.929,.058);
  for(const x of [4.28,5.15]) block(home,paint('#a4a185'),.73,.119,.61,x,.484,1.303,.045);
  for(const x of [3.89,5.57]) block(home,upholstery,.15,.35,.78,x,.5,1.24,.055);
  block(home,paint('#c5a372'),.328,.277,.114,5.12,.734,1.114,.035).rotation.z=.35;
  block(home,paint('#aa9c84'),2.39,.015,1.43,4.31,.013,2.235,.018);
  block(home,oak,.481,.55,.47,2.26,.271,1.41,.014);
  block(home,oak,.523,.048,.505,2.26,.568,1.41,.012);
  plant(home,2.29,.598,1.42,.73,2);
  const plantLabel=flatLabel(home,'CHECK THE SOIL',.59,3.50,1.42,4.905); plantLabel.name='intro-plant-label'; plantLabel.rotation.y=Math.PI;
  const reading = new T.PointLight('#ffcf9b',3.2,4);
  reading.position.set(5.26,1.35,2.64); home.add(reading);
  round(home,brass,.016,.016,1.31,5.46,.655,2.64,12);
  round(home,brass,.13,.13,.02,5.46,.019,2.64,25);
  round(home,paint('#d2ad7b',.68),.094,.192,.23,5.46,1.36,2.64,25);
  pendants(home,[[3.57,3.08],[0,3.61],[0,1.59]],2.39,12);

  const yard = new T.Group(); scene.add(yard);
  block(yard,concrete,28,.13,29,0,-.127,-4);
  block(yard,paint('#8b8b7b'),18,.061,3.0,0,-.032,-6.6);
  const shrubs = paint('#465946');
  for(let i=0;i<18;i++) {
    const x=-10.1+i*1.12,z=-8.8-Math.sin(i*4.1)*1.3;
    orb(yard,shrubs,x,.57,z,.72,.69,.55);
    if(i%3===0) {
      round(yard,brown,.062,.092,2.1,x,1.05,z-.62,10);
      orb(yard,paint('#394b3b'),x,2.42,z-.68,.76,1.03,.81);
    }
  }
  for (const z of [0,1.6,3.2,4.7]) orb(yard,shrubs,7.25,.52,z,.62,.69,.64);
  const sky = new T.HemisphereLight('#e8ebf2','#87725d',1.48); scene.add(sky);
  const sunset = new T.DirectionalLight('#ffe1ba',2.12);
  sunset.position.set(-1.5,6,-8);
  sunset.castShadow=true;
  sunset.shadow.mapSize.set(1024,1024);
  sunset.shadow.radius=2.5;
  sunset.shadow.camera.left=-8; sunset.shadow.camera.right=8; sunset.shadow.camera.top=8; sunset.shadow.camera.bottom=-8;
  sunset.shadow.normalBias=.022; sunset.shadow.bias=-.00017;
  scene.add(sunset,sunset.target);
  const fill = new T.DirectionalLight('#e3e8ff',.59);
  fill.position.set(2,3,6); scene.add(fill);
  const introTarget=new T.Object3D();
  introTarget.position.set(-4.24,1.09,3.23);
  const keyLight=new T.SpotLight('#ffd7aa',24,8,.77,.74);
  keyLight.position.set(-2.59,2.48,2.47);
  keyLight.target=introTarget;
  keyLight.shadow.mapSize.set(1024,1024);
  keyLight.shadow.camera.near=.2;
  keyLight.shadow.camera.far=8;
  keyLight.shadow.normalBias=.012;
  keyLight.shadow.bias=-.00012;
  const rimLight=new T.PointLight('#ffd7a4',8,4,2);
  rimLight.position.set(-5.28,1.94,3.72);
  scene.add(introTarget,keyLight,rimLight);

  function setIntroLighting(active:boolean,shadows:boolean) {
    sky.intensity=active?.63:1.48;
    sunset.intensity=active?.21:2.12;
    sunset.castShadow=!active && shadows;
    fill.intensity=active?.49:.59;
    keyLight.visible=rimLight.visible=active;
    keyLight.castShadow=active && shadows;
  }
  combineArchitecture(home,new Set([floor,postcard]));

  for (const station of stations) {
    const group = new T.Group();
    group.position.set(station.x,station.y,station.z);
    if(station.front===-1) group.rotation.y=Math.PI;
    home.add(group);
    zones.set(station.id,group);
  }
  const at = (id:Lesson) => zones.get(id)!;
  // Visible outcomes in the same room where the work took place.
  const ready = new Map<Lesson,T.Group>();
  const waiting = new Map<Lesson,T.Group>();
  for (const {id} of stations) {
    const result=new T.Group(); at(id).add(result); ready.set(id,result);
    const props=new T.Group(); at(id).add(props); waiting.set(id,props);
  }
  for(let i=0;i<4;i++) block(ready.get(1)!,paint(['#cdd0b9','#8a857c','#a38c92','#494e58'][i]),.294,.043,.225,-.53,i*.045+.025,-.035,.011);
  for(let i=0;i<4;i++) plate(ready.get(2)!,.53+i*.069,.071,-.12).rotation.x=-.55;
  for(const x of [-.77,0,.77]) {
    plate(ready.get(3)!,x,.005,-.17);
    utensil(ready.get(3)!,'fork',x-.19,.007,-.17);
    utensil(ready.get(3)!,'knife',x+.19,.007,-.17);
    glass(ready.get(3)!,x+.172,.006,-.38);
  }
  for (let i=0;i<3;i++) plant(ready.get(4)!,-.62+i*.63,.005,-.05,.96,i,true);
  basket(waiting.get(1)!,0,.005,-.15,'#7f6b56');
  for(let i=0;i<4;i++) garment(waiting.get(1)!,i%2===0?'shirt':'socks',['#ad9981','#797e77','#565966','#8d6c73'][i],
    -.22+i*.143,.052+i*.027,-.14).rotation.y=i*.27;
  const dirty=plate(waiting.get(2)!,0,.022,.003,.206);
  for(let i=0;i<5;i++) orb(dirty,paint(i%2?'#766345':'#987558'),-.08+i*.041,.025,Math.sin(i)*.085,.025,.006,.017);
  plate(waiting.get(2)!,-.61,.017,.13,.13);
  flatLabel(waiting.get(3)!,'SET A PLACE FOR EACH GUEST',.50,.29,.009,-.225,{flat:true,background:'#cbbb9a'});
  for(let i=0;i<3;i++) plant(waiting.get(4)!,-.62+i*.63,.005,-.05,.96,i,false);
  waterCan(waiting.get(4)!,.90,.007,.20);
  waterCan(ready.get(4)!,.90,.007,.20);

  function setReady(done:ReadonlySet<Lesson>,active?:Lesson) {
    for(const [id,result] of ready) result.visible=done.has(id) && active!==id;
    for(const [id,props] of waiting) props.visible=!done.has(id) && active!==id;
  }
  return { floor, obstacles, zones, postcard, fridge, setReady, setIntroLighting };
}
