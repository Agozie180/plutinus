import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Lesson, Puzzle, newWork } from '../puzzles.ts';
import { buildHouse, stations, type Station } from './house.ts';
import { findRoute, slide, walkable, type Ground } from './navigation.ts';
import { Workroom, type Hotspot, type Interaction, type StationView } from './workroom.ts';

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
const fov=55;
const moveKeys=new Set(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown']);
const Y=new T.Vector3(0,1,0);

export class HouseExperience {
  private readonly renderer:T.WebGLRenderer;
  private readonly scene=new T.Scene();
  private readonly camera=new T.PerspectiveCamera(fov,1,.035,42);
  private readonly house=buildHouse(this.scene);
  private readonly workshop=new Workroom();
  private readonly ray=new T.Raycaster();
  private readonly inputs=new Set<string>();
  private readonly aim=new T.Vector2();
  private readonly copy=new T.Vector3();
  private readonly targetRotation=new T.Quaternion();
  private readonly player=bootPosition.clone();
  private yaw=0;
  private pitch=0;
  private workPose?: { position:T.Vector3; rotation:T.Quaternion };
  private station?:Station;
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
    this.resize();
    new ResizeObserver(()=>this.resize()).observe(canvas);
    this.bind();
    this.renderer.setAnimationLoop(()=>this.frame());
  }

  start() { this.enabled=true; }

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
    this.cancelWalk();
    this.inputs.clear();
    this.station=station;
    this.unlock();
    this.setWorkPose(station);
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
    this.workPose=undefined;
    this.applyFov();
    this.camera.updateProjectionMatrix();
    this.workshop.close();
    this.house.setReady(this.done);
    this.dirty=true;
    this.hint='';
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
    if(this.station) this.close();
    const station=stations[lesson-1];
    if(Math.hypot(this.player.x-station.x,this.player.z-station.approach)<.43) {
      if(enter) this.callbacks.enter(lesson);
      return;
    }
    this.route=findRoute(this.player,{x:station.x,z:station.approach},this.house.obstacles);
    if(!this.route.length) { this.callbacks.toast('Move a little closer to the doorway first.'); return; }
    this.arrive=()=>{
      this.yaw=station.front===1?0:Math.PI;
      this.pitch=-.055;
      if(enter) this.callbacks.enter(lesson);
    };
    this.callbacks.toast('Walking to the '+station.room.toLowerCase()+'…');
  }

  lookMode() {
    if(this.enabled && !this.station && !this.blocked && this.canvas.requestPointerLock) {
      const result=this.canvas.requestPointerLock();
      if(result && typeof result.catch==='function') void result.catch(()=>this.callbacks.toast('Drag the scene to look around.'));
    }
  }

  press(key:string,pressed:boolean) {
    if(pressed && !this.blocked) { this.cancelWalk(); this.inputs.add(key); }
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
    if(this.station) this.setWorkPose(this.station);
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
    if(dx || dz) {
      const microSteps=Math.ceil(Math.hypot(dx,dz)/.047);
      for(let i=0;i<microSteps;i++) {
        const x=this.player.x+dx/microSteps,z=this.player.z+dz/microSteps;
        const moved=walkable(x,z,this.house.obstacles)?{x,z}:slide(this.player,dx/microSteps,dz/microSteps,this.house.obstacles);
        this.player.x=moved.x; this.player.z=moved.z;
      }
    }
    const wobble=(dx||dz) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches?Math.sin(performance.now()/104)*.018:0;
    this.copy.copy(this.player); this.copy.y+=wobble;
    this.smooth=1-Math.exp(-dt*11);
    this.camera.position.lerp(this.copy,this.smooth);
    this.targetRotation.setFromEuler(new T.Euler(this.pitch,this.yaw,0,'YXZ'));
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
    } else if(this.enabled && !this.blocked) {
      for(const location of stations) {
        if(Math.hypot(location.x-this.player.x,location.approach-this.player.z)>4.4) continue;
        if(!this.sameArea(location)) continue;
        const p=this.screen(new T.Vector3(location.x,location.y+.32,location.z));
        if(p) targets.push({key:'room-'+location.id,label:location.room,...p,active:true});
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
      return this.ray.ray.distanceToPoint(location)<.53 && location.distanceTo(this.camera.position)<4.8;
    });
    if(closest) { this.go(closest.id,true); return; }
    const floor=this.ray.intersectObject(this.house.floor,false)[0];
    if(floor && floor.distance<6.8) {
      const {x,z}=floor.point;
      if(walkable(x,z,this.house.obstacles)) { this.arrive=undefined; this.route=findRoute(this.player,{x,z},this.house.obstacles); }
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
      if(!this.enabled || this.blocked || event.altKey || event.ctrlKey || event.metaKey) return;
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
      if(!this.enabled || this.blocked || event.button!==0 || !event.isPrimary) return;
      const node=this.station?this.hit(event.clientX,event.clientY):undefined;
      const scrub=node?.interaction.kind==='act' && node.interaction.action.verb==='scrub' ||
        this.workshop.targets.some(({key})=>key.startsWith('scrub-'));
      this.lastPointer={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,moved:false,scrub};
      this.canvas.setPointerCapture(event.pointerId);
      this.lastScrub='';
      if(scrub) this.scrub(event.clientX,event.clientY);
    });
    this.canvas.addEventListener('pointermove',(event)=>{
      if(!this.enabled || this.blocked) return;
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
