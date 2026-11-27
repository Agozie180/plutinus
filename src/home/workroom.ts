import * as T from 'three';
import type { Action, Puzzle, newWork } from '../puzzles.ts';
import { block, disposeObjects, flatLabel, orb, paint, round, rod, torus } from './materials.ts';
import { basket, garment, glass, oak, plant, plate, steel, utensil, waterCan } from './props.ts';

type Work = ReturnType<typeof newWork>;
export type Interaction = { kind:'select'; item:string } | { kind:'inspect'; item:string } | { kind:'act'; action:Action };
export type Hotspot = { key:string; label:string; mesh:T.Mesh; interaction:Interaction };
export type ChoreGesture = { start:T.Vector3; end:T.Vector3; held?:T.Group; verb:string };
export type StationView = { selected:string };
const invisible = new T.MeshBasicMaterial({ colorWrite:false, depthWrite:false });
const parchment = paint('#b6a78c',.92);
const tray = paint('#807c64',.85);
const water = paint('#7f9fa3',.25,.26);
const data = [
  [-.047,-.042],[.005,-.052],[.061,-.035],[-.055,-.001],[.006,.002],[.056,.023],[-.044,.052],[.020,.057],
] as const;

export class Workroom {
  readonly root = new T.Group();
  targets: Hotspot[] = [];
  private readonly props=new Map<string,T.Group>();
  private readonly soil=new Map<string,T.Vector3>();
  private plate?:T.Group;

  close() {
    disposeObjects(this.root);
    this.root.removeFromParent();
    this.targets=[];
    this.props.clear();
    this.soil.clear();
    this.plate=undefined;
  }

  show(anchor:T.Group,puzzle:Puzzle,work:Work,view:StationView) {
    disposeObjects(this.root);
    this.targets=[];
    this.props.clear();
    this.soil.clear();
    this.plate=undefined;
    anchor.add(this.root);
    if (puzzle.lesson===1) this.laundry(puzzle,work,view);
    else if (puzzle.lesson===2) this.dishes(puzzle,work,view);
    else if (puzzle.lesson===3) this.table(puzzle,work,view);
    else this.garden(puzzle,work,view);
  }

  gesture(interaction:Interaction):ChoreGesture|undefined {
    const target=this.targets.find(point=>point.interaction===interaction);
    if(!target) return;
    const end=target.mesh.getWorldPosition(new T.Vector3());
    const action=interaction.kind==='act'?interaction.action:undefined;
    const verb=action?.verb??interaction.kind;
    let source:T.Group|undefined;
    if(action?.verb==='place') source=this.props.get(action.item)??this.plate;
    if(action?.verb==='water') {
      source=this.props.get('can');
      end.copy(this.root.localToWorld(this.soil.get(action.item)!.clone())).y+=.15;
    }
    if(!source) return {start:end.clone(),end,verb:action?.target??verb};
    const held=source.clone();
    held.traverse(part=>{
      if(part instanceof T.Mesh) part.geometry=part.geometry.clone();
    });
    source.getWorldScale(held.scale);
    source.getWorldQuaternion(held.quaternion);
    const start=source.getWorldPosition(new T.Vector3());
    if(action?.target==='compost'||action?.target==='rack') end.y+=.02;
    if(target.key.startsWith('seat-')) end.y-=.027;
    return {start,end,held,verb:action?.target??verb};
  }

  private point(key:string,label:string,interaction:Interaction,x:number,y:number,z:number,w=.145,h=.10,d=.16) {
    const mesh = block(this.root,invisible,w,h,d,x,y,z);
    mesh.layers.set(1);
    mesh.castShadow=false; mesh.receiveShadow=false;
    this.targets.push({ key,label,mesh,interaction });
    return mesh;
  }

  private action(key:string,label:string,action:Action,x:number,y:number,z:number,w=.145,h=.10,d=.16) {
    return this.point(key,label,{kind:'act',action},x,y,z,w,h,d);
  }

  private laundry(puzzle:Extract<Puzzle,{lesson:1}>,work:Work,view:StationView) {
    const sorting = puzzle.items.some(({group})=>group==='delicates')
      ? [['lights',-.73,'#b7a080'],['delicates',0,'#a98d74'],['darks',.73,'#76665b']] as const
      : [['lights',-.54,'#b7a080'],['darks',.54,'#76665b']] as const;
    for (const [group,x,color] of sorting) {
      basket(this.root,x,0,-.17,color);
      flatLabel(this.root,group,.26,x,.132,.055,{background:'#d4c5a8'});
      const contents=puzzle.items.filter(({id})=>work.placements[id]===group);
      contents.forEach((item,i)=>{
        garment(this.root,item.icon,item.shade ?? '#a1937a',x+(i%2 ? .088 : -.084),.043+(i>>1)*.045,-.17).scale.setScalar(.73);
      });
      if(view.selected) this.action('basket-'+group,'Put in '+group+' basket',
        {verb:'place',item:view.selected,target:group},x,.208,-.16,.45,.17,.29);
    }
    block(this.root,parchment,2.13,.011,.32,0,.006,.245,.004);
    puzzle.items.forEach((item,index)=>{
      if(work.placements[item.id]) return;
      const x=(index-(puzzle.items.length-1)/2)*.253;
      const lifted=item.id===view.selected;
      const z=.23;
      const piece=garment(this.root,item.icon,item.shade??'#998f83',x,lifted?.084:.013,z);
      this.props.set(item.id,piece);
      piece.rotation.y=(index%4-1.5)*.09;
      if(lifted) block(this.root,paint('#554a37'),.198,.008,.22,x,.016,z,.005);
      this.point(item.id,'Pick up '+item.label,{kind:'select',item:item.id},x,lifted?.139:.054,z,.23,.072,.23);
      if(lifted) {
        const care=block(this.root,paint('#dfd4bd'),.074,.010,.052,x+.086,.118,z+.071,.003);
        care.rotation.y=.26;
        this.point('care-label','Read care label',{kind:'inspect',item:item.id},x+.105,.15,z+.105,.079,.062,.064);
      }
    });
  }

  private dishes(puzzle:Extract<Puzzle,{lesson:2}>,work:Work,view:StationView) {
    const current=puzzle.plates.find(({id})=>id===view.selected && work.plates[id].stage!=='clean')
      ?? puzzle.plates.find(({id})=>work.plates[id].stage!=='clean');
    const compost=paint('#7e785d',.82);
    round(this.root,compost,.135,.126,.14,-.735,.075,-.171);
    round(this.root,paint('#554d3d'),.111,.11,.009,-.735,.149,-.171);
    torus(this.root,compost,.119,.009,-.735,.154,-.171,true);
    for(let i=0;i<5;i++) {
      orb(this.root,paint(i%2 ? '#6e6a43' : '#82614a'),-.744+(i%3)*.033,.154,-.21+(i>>1)*.049,.014,.006,.012);
    }
    block(this.root,tray,.431,.026,.326,.711,.019,-.113,.011);
    for(let i=0;i<6;i++) {
      const x=.54+i*.063;
      rod(this.root,steel,new T.Vector3(x,.035,.023),new T.Vector3(x,.174,-.103),.006);
      rod(this.root,steel,new T.Vector3(x,.035,-.235),new T.Vector3(x,.174,-.103),.006);
    }
    puzzle.plates.forEach((spec,i)=>{
      const stage=work.plates[spec.id].stage;
      if(stage==='clean') {
        plate(this.root,.57+i*.105,.105,-.117,.124).rotation.set(-.28,0,.95);
      } else if(spec!==current) {
        const x=-.62 + .116*i;
        const ceramic=plate(this.root,x,i*.014+.015,.183,.100);
        orb(ceramic,paint('#997359'),0,.026,0,.022,.004,.016);
        this.point(spec.id,'Select '+spec.label,{kind:'select',item:spec.id},x,i*.014+.061,.184,.11,.07,.14);
      }
    });
    if(!current) return;
    const {stage,cleaned}=work.plates[current.id];
    const dish=plate(this.root,0,.012,.004,.215);
    this.plate=dish;
    const selectAction=(key:string,label:string,target:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{
      this.action(key,label,{verb:'place',item:current.id,target},x,y,z,w,h,d);
    };
    if(stage==='scrape') {
      for(let i=0;i<6;i++) orb(dish,paint(i%2?'#876a45':'#806248'),-.080+i*.029,.025,-.046+Math.sin(i)*.056,.026,.009,.019);
      selectAction('compost','Scrape leftovers into compost','compost',-.735,.173,-.171,.27,.18,.27);
    } else if(stage==='scrub') {
      for(const spot of current.spots) {
        if(cleaned.includes(spot)) continue;
        const [x,z]=data[spot];
        orb(dish,paint(spot%2?'#917353':'#a68660'),x*2.10,.030,z*2.10,.022,.005,.016);
        this.action('scrub-'+spot,'Scrub spot '+(spot+1),
          {verb:'scrub',item:current.id,target:String(spot)},x*2.10,.043,z*2.10+.004,.049,.024,.049);
      }
      block(this.root,paint('#c3a25b'),.134,.027,.083,.265,.029,.198,.008);
    } else if(stage==='rinse') {
      for(let i=0;i<13;i++) {
        const angle=i*2.399, r=.019+i*.008;
        orb(dish,paint('#dadcd1',.42),Math.cos(angle)*r,.032,Math.sin(angle)*r,.012,.009,.014);
      }
      selectAction('faucet','Rinse under the faucet','faucet',.013,.232,-.304,.24,.27,.20);
    } else if(stage==='rack') {
      selectAction('rack','Place on the drying rack','rack',.711,.117,-.113,.43,.24,.33);
    }
  }

  private table(puzzle:Extract<Puzzle,{lesson:3}>,work:Work,view:StationView) {
    const slots=['plate','fork','knife','cup'] as const;
    const title={plate:'Dinner plate',fork:'Fork',knife:'Knife',cup:'Water glass'};
    const shapes={plate:[0,-.12],fork:[-.181,-.12],knife:[.181,-.12],cup:[.182,-.332]} as const;
    const prop=(group:string,x:number,y:number,z:number)=>{
      if(group==='plate') return plate(this.root,x,y,z,.113);
      if(group==='cup') return glass(this.root,x,y,z);
      return utensil(this.root,group==='knife'?'knife':'fork',x,y,z);
    };
    const prep=block(this.root,paint('#a39780',.92),1.72,.012,.265,0,.008,.408,.008);
    prep.receiveShadow=true;
    slots.forEach((group,index)=>{
      const things=puzzle.items.filter((item)=>item.group===group && !work.placements[item.id]);
      if(!things.length) return;
      const x=(index-1.5)*.365;
      things.forEach((item,i)=>{
        const utensilOffset=group==='fork'||group==='knife'?.019*i:0;
        this.props.set(item.id,prop(group,x+utensilOffset,(item.id===view.selected?.069:0)+.017+i*.007,.404));
      });
      this.point(things[0].id,'Take '+title[group],{kind:'select',item:things[0].id},x,.065,.407,.19,.089,.201);
    });
    puzzle.diners.forEach((name,index)=>{
      const x=(index-(puzzle.diners.length-1)/2)*.781;
      block(this.root,paint('#b79a77',.88),.628,.011,.449,x,.008,-.148,.014);
      block(this.root,paint('#ccad86',.92),.584,.009,.397,x,.015,-.148,.010);
      flatLabel(this.root,name,.178,x,.015,-.389,{flat:true,background:'#d4c7ad'});
      const positions={plate:'center',fork:'left side',knife:'right side',cup:'upper right'} as const;
      for(const group of slots) {
        const [dx,dz]=shapes[group];
        const key=index+':'+group;
        const filled=Object.values(work.placements).includes(key);
        if(filled) {
          prop(group,x+dx,.023,dz);
          continue;
        }
        if(view.selected) {
          const material=paint('#c0a181',.9);
          if(group==='plate') torus(this.root,material,.115,.0028,x,.023,dz,true);
          else if(group==='cup') torus(this.root,material,.041,.0027,x+dx,.023,dz,true);
          else block(this.root,material,.019,.003,.148,x+dx,.019,dz,.001);
          this.action('seat-'+key,name+': '+positions[group],{verb:'place',item:view.selected,target:key},
            x+dx,.045,dz,group==='plate'?.247:group==='cup'?.12:.082,.061,group==='plate'?.24:.15);
        }
      }
    });
  }

  private garden(puzzle:Extract<Puzzle,{lesson:4}>,work:Work,view:StationView) {
    const focused=puzzle.plants.find(({id})=>id===view.selected && !work.plants[id].done);
    const spread=.393;
    for(const [index,spec] of puzzle.plants.entries()) {
      const x=(index-(puzzle.plants.length-1)/2)*spread-.12;
      const state=work.plants[spec.id];
      const chosen=focused===spec;
      const z=chosen?.12:-.13;
      plant(this.root,x,.009,z,chosen?1.17:1,index,state.water>0 || spec.need===0);
      flatLabel(this.root,spec.label,.175,x,.008,z+.153,{flat:true,background:'#c5b497'});
      if(!state.done && !chosen) this.point(spec.id,'Choose '+spec.label,{kind:'select',item:spec.id},x,.14,z,.249,.28,.257);
      if(chosen && !state.checked) this.action('soil','Feel '+spec.label+' soil',{verb:'check',item:spec.id},x,.163,z,.18,.105,.196);
      if(chosen && state.checked) {
        this.soil.set(spec.id,new T.Vector3(x,.19,z+.04));
        if(spec.need && state.water===spec.need) {
          torus(this.root,water,.11,.010,x,.031,z,true);
          this.action('saucer','Empty the saucer',{verb:'drain',item:spec.id},x,.031,z+.073,.254,.06,.195);
        } else {
          this.action('can','Water at the base',{verb:'water',item:spec.id},.98,.123,.20,.31,.239,.21);
          if(!spec.need) {
            block(this.root,parchment,.267,.018,.142,.95,.014,-.196,.004);
            flatLabel(this.root,'LEAVE FOR LATER',.247,.95,.025,-.195,{flat:true,background:'#d3c1a4'});
            this.action('leave','Leave damp soil alone',{verb:'skip',item:spec.id},.95,.044,-.196,.27,.069,.156);
          }
        }
      }
    }
    this.props.set('can',waterCan(this.root,.91,.013,.238));
  }
}
