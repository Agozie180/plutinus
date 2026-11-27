import * as T from 'three';
import { block, orb, paint, rod, round, torus } from './materials.ts';

export const white = paint('#e6dcc9',.32);
export const steel = paint('#898783',.24,.8);
export const oak = paint('#976846',.68);
const porcelain = paint('#eee8da',.21);
const rim = paint('#d6c9aa',.3);

function set(parent: T.Object3D,x: number,y: number,z: number) {
  const part = new T.Group();
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}

export function plate(parent: T.Object3D,x: number,y: number,z: number,radius = .134) {
  const dish = set(parent,x,y,z);
  const profile = [new T.Vector2(0,.004),new T.Vector2(radius*.45,.004),new T.Vector2(radius*.7,.008),
    new T.Vector2(radius*.86,.014),new T.Vector2(radius,.031),new T.Vector2(radius,.036),new T.Vector2(radius*.90,.034),
    new T.Vector2(radius*.70,.017),new T.Vector2(radius*.42,.013),new T.Vector2(0,.013)];
  const mesh = new T.Mesh(new T.LatheGeometry(profile,36),porcelain);
  mesh.castShadow = true; mesh.receiveShadow = true;
  dish.add(mesh);
  torus(dish,rim,radius*.91,.0015,0,.031,0,true);
  return dish;
}

export function glass(parent: T.Object3D,x: number,y: number,z: number,color = '#9caea1') {
  const cup = set(parent,x,y,z);
  const profile = [new T.Vector2(0,0),new T.Vector2(.031,0),new T.Vector2(.034,.01),new T.Vector2(.04,.101),
    new T.Vector2(.037,.102),new T.Vector2(.031,.014),new T.Vector2(0,.012)];
  const shell = new T.Mesh(new T.LatheGeometry(profile,28),paint(color,.34));
  shell.castShadow = true; shell.receiveShadow = true;
  cup.add(shell);
  return cup;
}

export function utensil(parent: T.Object3D,kind: 'fork' | 'knife',x: number,y: number,z: number) {
  const part = set(parent,x,y,z);
  block(part,steel,.016,.009,.135,0,.006,.038,.004);
  if (kind === 'fork') {
    block(part,steel,.031,.008,.034,0,.008,-.036,.004);
    for (const tooth of [-.012,-.004,.004,.012]) block(part,steel,.005,.005,.041,tooth,.009,-.067,.002);
  } else {
    block(part,steel,.023,.008,.091,.003,.006,-.047,.003);
  }
  return part;
}

export function basket(parent: T.Object3D,x: number,y: number,z: number,color: T.ColorRepresentation) {
  const part = set(parent,x,y,z);
  const mat = paint(color);
  block(part,mat,.47,.035,.35,0,.026,0,.012);
  for (const side of [-1,1]) {
    block(part,mat,.47,.205,.034,0,.122,.18 * side,.010);
    block(part,mat,.035,.205,.36,.228 * side,.122,0,.010);
    block(part,paint('#8f785e'),.49,.025,.043,0,.23,.18 * side,.008);
    block(part,paint('#8f785e'),.045,.025,.39,.23 * side,.23,0,.008);
    for (let i=0;i<8;i++) block(part,mat,.032,.18,.014,-.195 + i*.055,.126,.2 * side,.005);
  }
  return part;
}

export function garment(parent: T.Object3D,style: string,color: T.ColorRepresentation,x: number,y: number,z: number) {
  const cloth = set(parent,x,y,z);
  const textile = paint(color,.93);
  if (style === 'shirt') {
    block(cloth,textile,.162,.039,.204,0,.022,.01,.011);
    for (const side of [-1,1]) block(cloth,textile,.071,.031,.086,.098*side,.023,-.059,.012).rotation.y = -.55*side;
    torus(cloth,paint('#8e806b'),.028,.003,0,.042,-.072,true);
  } else if (style === 'socks') {
    for (const side of [-1,1]) {
      block(cloth,textile,.046,.031,.137,.04*side,.022,.016,.012);
      block(cloth,textile,.065,.031,.056,.052*side,.022,.063,.011);
    }
  } else {
    block(cloth,textile,style==='scarf' ? .102 : .141,.043,.176,0,.027,0,.012);
    block(cloth,textile,.139,.023,.076,-.002,.047,.015,.008);
  }
  return cloth;
}

const leaves = [paint('#485438',.77),paint('#61754b',.69),paint('#38513f',.74),paint('#6b7747',.77)];

export function plant(parent: T.Object3D,x: number,y: number,z: number,size = 1,variant = 0, wet = false) {
  const unit = set(parent,x,y,z);
  unit.scale.setScalar(size);
  const clay = paint(['#9d6451','#c5ad86','#6e7868','#9a8c83','#b88160'][variant%5],.82);
  const soil = paint(wet ? '#32271e' : '#554433',1);
  round(unit,clay,.091,.066,.123,0,.07,0);
  round(unit,paint('#957b65'),.103,.102,.015,0,.014,0);
  round(unit,soil,.080,.080,.012,0,.132,0);
  torus(unit,clay,.082,.012,0,.132,0,true);
  for (let i=0;i<8;i++) {
    const angle = i*2.399 + variant*.9;
    const length = .10 + (i%3)*.038;
    const end = new T.Vector3(Math.sin(angle)*length,.202 + i*.014,Math.cos(angle)*length);
    rod(unit,leaves[i%4],new T.Vector3(0,.128,0),end,.0038);
    const leaf = orb(unit,leaves[(i+variant)%4],end.x,end.y,end.z,.044 + (variant%2)*.01,.007,.085);
    leaf.rotation.set(.33 + (i%3)*.12,angle,Math.sin(angle)*.32);
  }
  return unit;
}

export function waterCan(parent: T.Object3D,x: number,y: number,z: number) {
  const can = set(parent,x,y,z);
  const enamel = paint('#778674',.43,.12);
  round(can,enamel,.094,.104,.133,0,.073,0);
  torus(can,enamel,.048,.009,0,.15,0,true);
  torus(can,enamel,.078,.009,-.084,.09,0).rotation.y = Math.PI/2;
  rod(can,enamel,new T.Vector3(.08,.061,0),new T.Vector3(.27,.176,0),.016);
  orb(can,steel,.272,.178,0,.022,.025,.024);
  return can;
}
