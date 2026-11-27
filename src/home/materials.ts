import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const surfaces = new Map<string, T.MeshStandardMaterial>();
const boxes = new Map<string, T.BufferGeometry>();

export function paint(color: T.ColorRepresentation, roughness = .68, metalness = 0) {
  const key = [color, roughness, metalness].join(':');
  let material = surfaces.get(key);
  if (!material) {
    material = new T.MeshStandardMaterial({ color, roughness, metalness });
    surfaces.set(key, material);
  }
  return material;
}

export function texture(path: string, repeatX = 1, repeatY = 1, color = true) {
  const map = new T.TextureLoader().load('/house/' + path);
  map.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 6;
  return map;
}

export function block(parent: T.Object3D, material: T.Material, w: number, h: number, d: number,
  x: number, y: number, z: number, radius = 0) {
  const key = [w, h, d, radius].join(':');
  let geometry = boxes.get(key);
  if (!geometry) {
    geometry = radius ? new RoundedBoxGeometry(w,h,d,2,radius) : new T.BoxGeometry(w,h,d);
    geometry.userData.cached = true;
    boxes.set(key, geometry);
  }
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x,y,z);
  mesh.castShadow = h > .045;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function round(parent: T.Object3D, material: T.Material, top: number, bottom: number, height: number,
  x: number, y: number, z: number, segments = 24) {
  const mesh = new T.Mesh(new T.CylinderGeometry(top,bottom,height,segments), material);
  mesh.position.set(x,y,z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function orb(parent: T.Object3D, material: T.Material, x: number, y: number, z: number,
  rx: number, ry: number, rz: number) {
  const mesh = new T.Mesh(new T.SphereGeometry(1,16,10), material);
  mesh.position.set(x,y,z);
  mesh.scale.set(rx,ry,rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function rod(parent: T.Object3D, material: T.Material, from: T.Vector3, to: T.Vector3, radius: number) {
  const middle = from.clone().add(to).multiplyScalar(.5);
  const mesh = round(parent,material,radius,radius,from.distanceTo(to),middle.x,middle.y,middle.z,12);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.clone().sub(from).normalize());
  return mesh;
}

export function torus(parent: T.Object3D, material: T.Material, radius: number, thickness: number,
  x: number,y: number,z: number, horizontal = false) {
  const mesh = new T.Mesh(new T.TorusGeometry(radius,thickness,10,40),material);
  mesh.position.set(x,y,z);
  if (horizontal) mesh.rotation.x = -Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function disposeObjects(root: T.Group) {
  root.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    if (!object.geometry.userData.cached) object.geometry.dispose();
    if (!Array.isArray(object.material) && object.material.userData.disposable) {
      (object.material as T.MeshBasicMaterial).map?.dispose();
      object.material.dispose();
    }
  });
  root.clear();
}

export function flatLabel(parent: T.Object3D, text: string, width: number, x: number, y: number, z: number,
  options: { color?: string; background?: string; flat?: boolean; rotation?: number } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.fillStyle = options.background ?? '#ddd2b9';
  context.fillRect(0,0,512,128);
  context.fillStyle = options.color ?? '#342c25';
  context.font = '600 53px Georgia';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text,256,67,477);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map });
  material.userData.disposable = true;
  const label = new T.Mesh(new T.PlaneGeometry(width,width / 4),material);
  label.position.set(x,y,z);
  if (options.flat) {
    label.rotation.x = -Math.PI / 2;
    label.rotation.z = options.rotation ?? 0;
  }
  parent.add(label);
  return label;
}
