import type { Barrier } from './house.ts';

export type Ground = { x:number; z:number };
const radius = .215;

export function walkable(x:number,z:number,barriers:readonly Barrier[]) {
  return x>-5.73 && x<5.73 && z>-4.73 && z<4.73 && !barriers.some((body) =>
    Math.abs(x-body.x)<body.w/2+radius && Math.abs(z-body.z)<body.d/2+radius);
}

export function slide(position:Ground,dx:number,dz:number,barriers:readonly Barrier[]) {
  const x=walkable(position.x+dx,position.z,barriers)?position.x+dx:position.x;
  const z=walkable(x,position.z+dz,barriers)?position.z+dz:position.z;
  return {x,z};
}

const size=.23;
const limitX=26,limitZ=22,width=limitX*2+1;
const location=(id:number):Ground=>({x:(id%width-limitX)*size,z:(Math.floor(id/width)-limitZ)*size});
const encode=(x:number,z:number)=>((z+limitZ)*width+x+limitX);
const gap=(a:Ground,b:Ground)=>Math.hypot(a.x-b.x,a.z-b.z);

function corridor(from:Ground,to:Ground,barriers:readonly Barrier[]) {
  const n=Math.ceil(gap(from,to)/.047);
  for(let i=1;i<=n;i++) if(!walkable(from.x+(to.x-from.x)*i/n,from.z+(to.z-from.z)*i/n,barriers)) return false;
  return true;
}

export function findRoute(from:Ground,to:Ground,barriers:readonly Barrier[]):Ground[] {
  if(corridor(from,to,barriers)) return [to];
  function nearby(locationToFind:Ground,anchor?:Ground) {
    const x=Math.round(locationToFind.x/size),z=Math.round(locationToFind.z/size);
    let best:number|undefined;
    let distance=Infinity;
    for(let dx=-4;dx<=4;dx++) for(let dz=-4;dz<=4;dz++) {
      if(Math.abs(x+dx)>limitX || Math.abs(z+dz)>limitZ) continue;
      const id=encode(x+dx,z+dz);
      const point=location(id), d=gap(point,locationToFind);
      if(d<distance && walkable(point.x,point.z,barriers) && (!anchor || corridor(anchor,point,barriers))) {
        best=id; distance=d;
      }
    }
    return best;
  }
  const start=nearby(from,from), end=nearby(to);
  if(start===undefined || end===undefined) return [];
  const open=new Map<number,number>([[start,0]]);
  const scores=new Map<number,number>([[start,0]]);
  const previous=new Map<number,number>();
  const exit=location(end);
  while(open.size) {
    let current=-1,best=Infinity;
    for(const [id,value] of open) if(value<best) { current=id; best=value; }
    if(current===end) {
      const steps=[exit];
      let node=current;
      while(previous.has(node)) {
        node=previous.get(node)!;
        steps.push(location(node));
      }
      steps.reverse();
      if(corridor(exit,to,barriers)) steps.push(to);
      const direct:Ground[]=[];
      let anchor=from;
      for(let i=0;i<steps.length;i++) {
        let last=i;
        while(last<steps.length-1 && corridor(anchor,steps[last+1],barriers)) last++;
        anchor=steps[last];
        direct.push(anchor);
        i=last;
      }
      return direct;
    }
    open.delete(current);
    const here=location(current);
    for(const offset of [-1,1,-width,width]) {
      const next=current+offset,point=location(next);
      if(gap(here,point)>size*1.1 || !walkable(point.x,point.z,barriers)) continue;
      const cost=scores.get(current)!+size;
      if(cost>=(scores.get(next)??Infinity)) continue;
      scores.set(next,cost);
      previous.set(next,current);
      open.set(next,cost+gap(point,exit));
    }
  }
  return [];
}
