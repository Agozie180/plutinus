import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Lesson, Puzzle, newWork } from '../puzzles.ts';
import { buildHouse, stations, type Station } from './house.ts';
import { findRoute, slide, walkable, type Ground } from './navigation.ts';
import { Workroom, type Hotspot, type Interaction, type StationView } from './workroom.ts';
import { disposeObjects } from './materials.ts';
import { faceToward, keepsake, makeActor, poseActor, relatives, type Actor } from './people.ts';

type Work=ReturnType<typeof newWork>;
type Target = { key:string; label:string; x:number; y:number; active:boolean };
type Callbacks = {
  enter(lesson:Lesson):void;
  postcard():void;
  use(interaction:Interaction):void;
  frame(targets:Target[],prompt:string):void;
  toast(text:string):void;
};
const bootPosition = new T.Vector3(-.39,1.54,.34);
const bootLook = new T.Vector3(2.15,1.16,-3.98);
const introPosition = new T.Vector3(1.11,1.55,-1.89);
const introLook = new T.Vector3(.31,.91,.31);
const fov=55;
const moveKeys=new Set(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown']);
const Y=new T.Vector3(0,1,0);

export class HouseExperience {
  private readonly renderer:T.WebGLRenderer;
  private readonly scene=new T.Scene();
  private readonly camera=new T.PerspectiveCamera(fov,1,.035,42);
  private readonly house=buildHouse(this.scene);
  private readonly son:Actor=makeActor(this.scene,'eli');
  private readonly family=new Map<Lesson,Actor>(relatives.map(({lesson,person})=>[lesson,makeActor(this.scene,person)]));
  private readonly peopleBarriers=relatives.map(({x,z})=>({x,z,w:.36,d:.31}));
  private readonly workshop=new Workroom();
  private readonly ray=new T.Raycaster();
  private readonly inputs=new Set<string>();
  private readonly aim=new T.Vector2();
  private readonly copy=new T.Vector3();
  private readonly targetRotation=new T.Quaternion();
  private readonly player=bootPosition.clone();
  private readonly cameraFocus=new T.Vector3();
  private yaw=0;
  private pitch=0;
  private workPose?: { position:T.Vector3; rotation:T.Quaternion };
  private station?:Station;
  private visit?: { lesson:Lesson; since:number; reward?:T.Group; settled:boolean };
  private done=new Set<Lesson>();
  private route:Ground[]=[];
  private arrive?:()=>void;
  private last=performance.now();
  private overlayTick=0;
  private enabled=false;
  private blocked=false;
  private lastPointer?:{id:number;x:number;y:number;startX:number;startY:number; moved:boolean; scrub:boolean};
  private hint='';
  private lastScrub='';
  private smooth=1;
  private readonly software:boolean;
  private dirty=true;
  private renderedAt=0;
  private readonly renderedPosition=new T.Vector3();
  private readonly renderedRotation=new T.Quaternion();

  constructor(private readonly canvas:HTMLCanvasElement,private readonly callbacks:Callbacks) {
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    const gl=this.renderer.getContext();
    const detail=gl.getExtension('WEBGL_debug_renderer_info');
    this.software=!!detail && /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(detail.UNMASKED_RENDERER_WEBGL)));
    this.renderer.setPixelRatio(this.software?.59:Math.min(window.devicePixelRatio,1.55));
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.04;
    this.renderer.shadowMap.enabled=!this.software;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate=false;
    this.renderer.shadowMap.needsUpdate=true;
    this.scene.background=new T.Color('#8997a4');
    if(!this.software) {
      const environment=new RoomEnvironment();
      const pmrem=new T.PMREMGenerator(this.renderer);
      this.scene.environment=pmrem.fromScene(environment,.035).texture;
      this.scene.environmentIntensity=.35;
      environment.dispose();
      pmrem.dispose();
    }
    T.DefaultLoadingManager.onLoad=()=>{ this.dirty=true; };
    this.camera.position.copy(bootPosition);
    this.camera.lookAt(bootLook);
    this.anglesFrom(this.camera.quaternion);
    this.camera.position.copy(introPosition);
    this.camera.lookAt(introLook);
    this.resetActors();
    faceToward(this.son,introPosition.x,introPosition.z);
    poseActor(this.son,'idle',0);
    this.resize();
    new ResizeObserver(()=>this.resize()).observe(canvas);
    this.bind();
    this.renderer.setAnimationLoop(()=>this.frame());
  }

  start() { this.enabled=true; this.dirty=true; }

  pause(value:boolean) {
    this.blocked=value;
    this.inputs.clear();
    this.lastPointer=undefined;
    if(value) this.unlock();
  }

  setReady(lessons:ReadonlySet<Lesson>) {
    if(this.done.size!==lessons.size || [...lessons].some((id)=>!this.done.has(id))) {
      this.renderer.shadowMap.needsUpdate=true;
      this.dirty=true;
    }
    this.done=new Set(lessons);
    this.house.setReady(this.done,this.station?.id);
  }

  open(lesson:Lesson) {
    const station=stations[lesson-1];
    this.clearVisit();
    this.cancelWalk();
    this.inputs.clear();
    this.station=station;
    this.unlock();
    this.setWorkPose(station);
    const adult=this.family.get(lesson)!;
    faceToward(adult,station.x,station.z);
    poseActor(adult,'work',0);
    this.son.root.position.set(station.x-station.front*1.33,0,station.z+station.front*.49);
    faceToward(this.son,station.x,station.z);
    poseActor(this.son,'work',0);
    this.house.setReady(this.done,lesson);
    this.hint='';
  }

  close() {
    if(this.station) {
      const station=this.station;
      this.player.set(station.x,1.53,station.approach);
      this.yaw=station.front===1?0:Math.PI;
      this.pitch=-.035;
    }
    this.station=undefined;
    this.clearVisit();
    this.workPose=undefined;
    this.applyFov();
    this.camera.updateProjectionMatrix();
    this.workshop.close();
    this.resetActors();
    this.house.setReady(this.done);
    this.dirty=true;
    this.hint='';
  }

  meet(lesson:Lesson,reward=false) {
    this.close();
    this.cancelWalk();
    this.inputs.clear();
    this.unlock();
    const station=stations[lesson-1];
    const adult=this.family.get(lesson)!;
    this.son.root.position.set(station.x,0,station.approach);
    faceToward(this.son,adult.root.position.x,adult.root.position.z);
    faceToward(adult,this.son.root.position.x,this.son.root.position.z);
    const prop=reward?keepsake(this.scene,lesson):undefined;
    this.visit={lesson,since:performance.now(),reward:prop,settled:false};
    this.setVisitPose();
    this.animateVisit(this.visit.since);
    this.dirty=true;
  }

  private clearVisit() {
    const prop=this.visit?.reward;
    if(prop) {
      disposeObjects(prop);
      prop.removeFromParent();
    }
    this.visit=undefined;
  }

  private resetActors() {
    this.son.root.position.set(this.player.x,0,this.player.z);
    poseActor(this.son,'idle',0);
    for(const {lesson,x,z} of relatives) {
      const adult=this.family.get(lesson)!;
      const station=stations[lesson-1];
      adult.root.position.set(x,0,z);
      faceToward(adult,station.x,station.z+station.front*.82);
      poseActor(adult,'idle',0);
    }
  }

  private setVisitPose() {
    if(!this.visit) return;
    const station=stations[this.visit.lesson-1];
    const adult=this.family.get(station.id)!;
    const middle=this.son.root.position.clone().add(adult.root.position).multiplyScalar(.5);
    const narrow=this.camera.aspect<.8;
    const distance=station.id===3?1.56:1.88;
    const position=middle.clone().add(new T.Vector3(station.front*.13,1.34,station.front*distance));
    const aim=middle.clone().add(new T.Vector3(0,1.02,0));
    const orient=new T.Matrix4().lookAt(position,aim,Y);
    this.camera.fov=narrow?66:53;
    this.camera.updateProjectionMatrix();
    this.workPose={position,rotation:new T.Quaternion().setFromRotationMatrix(orient)};
  }

  private animateVisit(now:number) {
    const visit=this.visit;
    if(!visit||visit.settled) return;
    const adult=this.family.get(visit.lesson)!;
    const elapsed=now-visit.since;
    if(!visit.reward) {
      poseActor(adult,elapsed<900?'talk':'idle',elapsed/1000);
      poseActor(this.son,'idle',elapsed/1000);
    } else {
      poseActor(adult,'give',elapsed/1000);
      poseActor(this.son,'receive',elapsed/1000);
      const p=T.MathUtils.smoothstep(elapsed,240,1010);
      const from=adult.arms[1].hand.getWorldPosition(new T.Vector3());
      const to=this.son.arms[0].hand.getWorldPosition(new T.Vector3());
      visit.reward.position.copy(from.lerp(to,p));
      visit.reward.position.y+=.073+Math.sin(p*Math.PI)*.085;
      visit.reward.rotation.y=adult.heading+.54;
    }
    visit.settled=elapsed>1100;
    this.dirty=true;
  }

  update(puzzle:Puzzle,work:Work,view:StationView) {
    this.workshop.show(this.house.zones.get(puzzle.lesson)!,puzzle,work,view);
    this.scene.updateMatrixWorld(true);
    if(this.station) this.renderer.shadowMap.needsUpdate=true;
    this.overlayTick=0;
    this.dirty=true;
  }

  use(key:string) {
    if(this.blocked || !this.enabled) return;
    if(key.startsWith('room-')) {
      const station=stations.find(({id})=>key==='room-'+id);
      if(station) this.go(station.id,true);
      return;
    }
    if(key==='lofi-postcard') { this.postcard(); return; }
    const target=this.workshop.targets.find(({key:id})=>key===id);
    if(target) this.callbacks.use(target.interaction);
  }

  go(lesson:Lesson,enter=false) {
    if(this.station||this.visit) this.close();
    const station=stations[lesson-1];
    if(Math.hypot(this.player.x-station.x,this.player.z-station.approach)<.43) {
      if(enter) this.callbacks.enter(lesson);
      return;
    }
    this.route=findRoute(this.player,{x:station.x,z:station.approach},[...this.house.obstacles,...this.peopleBarriers]);
    if(!this.route.length) { this.callbacks.toast('Move a little closer to the doorway first.'); return; }
    this.arrive=()=>{
      this.yaw=station.front===1?0:Math.PI;
      this.pitch=-.055;
      if(enter) this.callbacks.enter(lesson);
    };
    this.callbacks.toast('Walking to the '+station.room.toLowerCase()+'…');
  }

  lookMode() {
    if(this.enabled && !this.station && !this.visit && !this.blocked && this.canvas.requestPointerLock) {
      const result=this.canvas.requestPointerLock();
      if(result && typeof result.catch==='function') void result.catch(()=>this.callbacks.toast('Drag the scene to look around.'));
    }
  }

  press(key:string,pressed:boolean) {
    if(pressed && !this.blocked && !this.visit) { this.cancelWalk(); this.inputs.add(key); }
    else this.inputs.delete(key);
  }

  private anglesFrom(quaternion:T.Quaternion) {
    const euler=new T.Euler().setFromQuaternion(quaternion,'YXZ');
    this.yaw=euler.y;
    this.pitch=euler.x;
  }

  private unlock() {
    if(document.pointerLockElement===this.canvas) document.exitPointerLock();
  }

  private resize() {
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
    this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;
    if(this.visit) this.setVisitPose();
    else if(this.station) this.setWorkPose(this.station);
    else this.applyFov();
    this.camera.updateProjectionMatrix();
    this.dirty=true;
  }

  private applyFov() {
    this.camera.fov=this.camera.aspect<1?Math.min(82,fov+26*(1-this.camera.aspect)):fov;
  }

  private setWorkPose(station:Station) {
    const narrow=T.MathUtils.clamp((.85-this.camera.aspect)/.45,0,1);
    this.camera.fov=52+narrow*34;
    this.camera.updateProjectionMatrix();
    const position=new T.Vector3(station.x,Math.min(2.66,station.y+station.cameraHeight+narrow*.60),
      station.z+station.front*(station.cameraDistance+narrow*1.08));
    const aim=new T.Vector3(station.x,station.y+.038,station.z+station.front*.05);
    const orient=new T.Matrix4().lookAt(position,aim,Y);
    this.workPose={position,rotation:new T.Quaternion().setFromRotationMatrix(orient)};
  }

  private cancelWalk() { this.route=[]; this.arrive=undefined; }

  private moveCamera(dt:number) {
    if(this.workPose) {
      const rate=1-Math.exp(-dt*10);
      this.camera.position.lerp(this.workPose.position,rate);
      this.camera.quaternion.slerp(this.workPose.rotation,rate);
      return;
    }
    if(!this.enabled) return;
    if(this.camera.fov!==fov && this.camera.aspect>=1) { this.applyFov(); this.camera.updateProjectionMatrix(); }
    const left=this.inputs.has('a')||this.inputs.has('arrowleft');
    const right=this.inputs.has('d')||this.inputs.has('arrowright');
    const forward=this.inputs.has('w')||this.inputs.has('arrowup');
    const backward=this.inputs.has('s')||this.inputs.has('arrowdown');
    let dx=0,dz=0;
    const destination=this.route[0];
    if(destination && this.enabled && !this.blocked) {
      const x=destination.x-this.player.x,z=destination.z-this.player.z,len=Math.hypot(x,z);
      if(len<.065) {
        this.route.shift();
        if(!this.route.length) { const onArrival=this.arrive; this.arrive=undefined; onArrival?.(); }
      } else {
        const angle=Math.atan2(-x,-z);
        const shortest=Math.atan2(Math.sin(angle-this.yaw),Math.cos(angle-this.yaw));
        this.yaw+=shortest*(1-Math.exp(-dt*4.9));
        this.pitch*=Math.exp(-dt*3.2);
        const step=Math.min(2.69*dt,len);
        dx=x/len*step; dz=z/len*step;
      }
    } else if(this.enabled && !this.blocked) {
      const x=Number(right)-Number(left),z=Number(forward)-Number(backward);
      const scale=2.65*dt/Math.max(1,Math.hypot(x,z));
      dx=(x*Math.cos(this.yaw)-z*Math.sin(this.yaw))*scale;
      dz=(-x*Math.sin(this.yaw)-z*Math.cos(this.yaw))*scale;
    }
    const beforeX=this.player.x,beforeZ=this.player.z;
    if(dx || dz) {
      const microSteps=Math.ceil(Math.hypot(dx,dz)/.047);
      const barriers=[...this.house.obstacles,...this.peopleBarriers];
      for(let i=0;i<microSteps;i++) {
        const x=this.player.x+dx/microSteps,z=this.player.z+dz/microSteps;
        const moved=walkable(x,z,barriers)?{x,z}:slide(this.player,dx/microSteps,dz/microSteps,barriers);
        this.player.x=moved.x; this.player.z=moved.z;
      }
    }
    if(this.workPose) return;
    const shiftX=this.player.x-beforeX,shiftZ=this.player.z-beforeZ;
    const walking=Math.hypot(shiftX,shiftZ)>.001;
    this.son.root.position.set(this.player.x,0,this.player.z);
    if(walking) {
      faceToward(this.son,this.player.x+shiftX,this.player.z+shiftZ);
      poseActor(this.son,'walk',performance.now()/1000,Math.min(1,Math.hypot(shiftX,shiftZ)/(dt*2.65)));
      this.dirty=true;
    } else if(this.son.motion==='walk') {
      poseActor(this.son,'idle',0);
      this.dirty=true;
    }
    const offset=Math.min(1.90,.55+this.camera.aspect*.95);
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
    let trail=.0;
    for(let d=.12;d<=offset;d+=.085) {
      if(!walkable(this.player.x+sin*d,this.player.z+cos*d,this.house.obstacles)) break;
      trail=d;
    }
    const tilt=Math.sin(this.pitch);
    this.copy.set(this.player.x+sin*trail,1.94-tilt*.34,this.player.z+cos*trail);
    this.cameraFocus.set(this.player.x-sin*(.45+trail*.50),1.18+tilt*1.48,this.player.z-cos*(.45+trail*.50));
    this.smooth=1-Math.exp(-dt*11);
    const focus=new T.Matrix4().lookAt(this.copy,this.cameraFocus,Y);
    this.camera.position.lerp(this.copy,this.smooth);
    this.targetRotation.setFromRotationMatrix(focus);
    this.camera.quaternion.slerp(this.targetRotation,this.smooth);
  }

  private screen(position:T.Vector3) {
    const rel=this.copy.copy(position);
    rel.project(this.camera);
    if(!Number.isFinite(rel.x)||rel.z < -1 || rel.z > 1 || Math.abs(rel.x)>1.04 || Math.abs(rel.y)>1.05) return undefined;
    return {x:(rel.x+1)/2,y:(1-rel.y)/2};
  }

  private frame() {
    const now=performance.now();
    const dt=Math.min(.42,Math.max(.001,(now-this.last)/1000));
    this.last=now;
    this.moveCamera(dt);
    this.animateVisit(now);
    const cameraMoved=this.renderedPosition.distanceToSquared(this.camera.position)>1e-6 ||
      1-Math.abs(this.renderedRotation.dot(this.camera.quaternion))>4e-7;
    if((this.dirty || cameraMoved) && (!this.software || now-this.renderedAt>=52)) {
      this.renderer.render(this.scene,this.camera);
      this.renderedPosition.copy(this.camera.position);
      this.renderedRotation.copy(this.camera.quaternion);
      this.renderedAt=now;
      this.dirty=false;
    }
    if(now-this.overlayTick<42) return;
    this.overlayTick=now;
    const targets:Target[]=[];
    if(this.enabled && !this.blocked && this.station) {
      for(const target of this.workshop.targets) {
        const p=this.screen(target.mesh.getWorldPosition(new T.Vector3()));
        if(p) targets.push({key:target.key,label:target.label,...p,active:this.hint===target.key});
      }
    } else if(this.enabled && !this.blocked && !this.visit) {
      for(const location of stations) {
        if(Math.hypot(location.x-this.player.x,location.approach-this.player.z)>4.4) continue;
        if(!this.sameArea(location)) continue;
        const adult=this.family.get(location.id)!;
        const p=this.screen(adult.root.position.clone().add(new T.Vector3(0,adult.height+.10,0)));
        if(p) targets.push({key:'room-'+location.id,label:'Talk to '+location.adult,...p,active:true});
      }
      const fridge=this.house.fridge;
      if(Math.hypot(fridge.x-this.player.x,fridge.z-this.player.z)<3.6 && this.player.z<.75) {
        const p=this.screen(fridge.clone().add(new T.Vector3(.10,.08,.065)));
        if(p) targets.push({key:'lofi-postcard',label:'A postcard',...p,active:true});
      }
    }
    const hovered=this.workshop.targets.find(({key})=>key===this.hint);
    this.callbacks.frame(targets,hovered?.label??'');
  }

  private sameArea(station:Station) {
    if(station.id===1) return this.player.z>.78 && this.player.x<-.95;
    if(station.id===4) return this.player.z>.78 && this.player.x>.95;
    return this.player.z<.73;
  }

  private setRay(x:number,y:number) {
    if(document.pointerLockElement===this.canvas) this.aim.set(0,0);
    else {
      const rect=this.canvas.getBoundingClientRect();
      this.aim.set((x-rect.x)/rect.width*2-1,1-(y-rect.y)/rect.height*2);
    }
    this.ray.setFromCamera(this.aim,this.camera);
  }

  private hit(x:number,y:number):Hotspot|undefined {
    this.setRay(x,y);
    const hits=this.ray.intersectObjects(this.workshop.targets.map(({mesh})=>mesh),false);
    return this.workshop.targets.find(({mesh})=>mesh===hits[0]?.object);
  }

  private postcard() {
    const fridge=this.house.fridge;
    if(Math.hypot(fridge.x-this.player.x,fridge.z-this.player.z)<2.35) {
      this.callbacks.postcard();
      return;
    }
    this.route=findRoute(this.player,{x:-5.33,z:-3.23},this.house.obstacles);
    this.arrive=()=>this.callbacks.postcard();
  }

  private actionAt(x:number,y:number) {
    if(this.visit) return;
    if(this.station) {
      const target=this.hit(x,y);
      if(target) this.callbacks.use(target.interaction);
      return;
    }
    this.setRay(x,y);
    const fridge=this.ray.intersectObject(this.house.postcard,false)[0];
    if(fridge && fridge.distance<5 && this.player.z<.74) { this.postcard(); return; }
    const closest=stations.find((station)=>{
      if(!this.sameArea(station)) return false;
      const location=new T.Vector3(station.x,station.y+.23,station.z);
      const adult=this.family.get(station.id)!;
      const chest=adult.root.position.clone().add(new T.Vector3(0,adult.height*.64,0));
      return this.ray.ray.distanceToPoint(chest)<.32 && chest.distanceTo(this.camera.position)<4.8 ||
        this.ray.ray.distanceToPoint(location)<.53 && location.distanceTo(this.camera.position)<4.8;
    });
    if(closest) { this.go(closest.id,true); return; }
    const floor=this.ray.intersectObject(this.house.floor,false)[0];
    if(floor && floor.distance<6.8) {
      const {x,z}=floor.point;
      const barriers=[...this.house.obstacles,...this.peopleBarriers];
      if(walkable(x,z,barriers)) { this.arrive=undefined; this.route=findRoute(this.player,{x,z},barriers); }
    }
  }

  private scrub(x:number,y:number) {
    const node=this.hit(x,y);
    if(node?.interaction.kind==='act' && node.interaction.action.verb==='scrub' && this.lastScrub!==node.key) {
      this.lastScrub=node.key;
      this.callbacks.use(node.interaction);
    }
  }

  private bind() {
    window.addEventListener('keydown',(event)=>{
      if(!this.enabled || this.blocked || this.visit || event.altKey || event.ctrlKey || event.metaKey) return;
      const key=event.key.toLowerCase();
      if(moveKeys.has(key) && !this.station) { event.preventDefault(); this.press(key,true); }
      else if(key==='e' && !event.repeat) {
        event.preventDefault();
        if(this.station) this.actionAt(window.innerWidth/2,window.innerHeight/2);
        else {
          const near=stations.find((station)=>Math.hypot(station.x-this.player.x,station.approach-this.player.z)<1.18 && this.sameArea(station));
          if(near) this.go(near.id,true);
          else this.actionAt(window.innerWidth/2,window.innerHeight/2);
        }
      }
    });
    window.addEventListener('keyup',(event)=>this.inputs.delete(event.key.toLowerCase()));
    window.addEventListener('blur',()=>this.inputs.clear());
    document.addEventListener('pointerlockchange',()=>{ document.body.classList.toggle('look-locked',document.pointerLockElement===this.canvas); });
    this.canvas.addEventListener('pointerdown',(event)=>{
      if(!this.enabled || this.blocked || this.visit || event.button!==0 || !event.isPrimary) return;
      const node=this.station?this.hit(event.clientX,event.clientY):undefined;
      const scrub=node?.interaction.kind==='act' && node.interaction.action.verb==='scrub' ||
        this.workshop.targets.some(({key})=>key.startsWith('scrub-'));
      this.lastPointer={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,moved:false,scrub};
      this.canvas.setPointerCapture(event.pointerId);
      this.lastScrub='';
      if(scrub) this.scrub(event.clientX,event.clientY);
    });
    this.canvas.addEventListener('pointermove',(event)=>{
      if(!this.enabled || this.blocked || this.visit) return;
      if (this.station && !this.lastPointer && event.pointerType==='mouse') this.hint=this.hit(event.clientX,event.clientY)?.key??'';
      const track=this.lastPointer;
      if(this.station && track?.scrub) {
        const steps=Math.min(40,Math.max(1,Math.ceil(Math.hypot(event.clientX-track.x,event.clientY-track.y)/8)));
        for(let i=1;i<=steps;i++) this.scrub(track.x+(event.clientX-track.x)*i/steps,track.y+(event.clientY-track.y)*i/steps);
      }
      const locked=document.pointerLockElement===this.canvas;
      if(!this.station && ((track && track.id===event.pointerId) || locked)) {
        const scale=locked?.0022:.0040;
        if(locked || Math.hypot(event.clientX-(track?.startX??0),event.clientY-(track?.startY??0))>4) {
          this.cancelWalk();
          const dx=locked?event.movementX:event.clientX-track!.x,dy=locked?event.movementY:event.clientY-track!.y;
          this.yaw-=dx*scale;
          this.pitch=T.MathUtils.clamp(this.pitch-dy*scale,-1.28,1.16);
          if(track) track.moved=true;
        }
      }
      if(track) { track.x=event.clientX; track.y=event.clientY; }
    });
    this.canvas.addEventListener('pointerup',(event)=>{
      const track=this.lastPointer;
      this.lastPointer=undefined;
      this.lastScrub='';
      if(track?.id===event.pointerId && !track.moved && !track.scrub && !this.blocked) this.actionAt(event.clientX,event.clientY);
    });
    this.canvas.addEventListener('pointercancel',()=>{ this.lastPointer=undefined; this.lastScrub=''; });
  }
}
