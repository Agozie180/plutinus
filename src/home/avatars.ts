import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import dracoWasm from '../../node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWrapper from '../../node_modules/three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url';
import dracoJS from '../../node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js?url';
import basisJS from '../../node_modules/three/examples/jsm/libs/basis/basis_transcoder.js?url';
import basisWasm from '../../node_modules/three/examples/jsm/libs/basis/basis_transcoder.wasm?url';
import type { Actor } from './people.ts';
import type { SpeechCue } from './speech.ts';

type AvatarConfig = { file: string; yaw?: number };
type Manifest = Partial<Record<Actor['person'], AvatarConfig>>;
const folder = import.meta.env.BASE_URL + 'house/family/';
const decoders: Record<string, string> = {
  'draco_decoder.wasm': dracoWasm,
  'draco_wasm_wrapper.js': dracoWrapper,
  'draco_decoder.js': dracoJS,
  'basis_transcoder.js': basisJS,
  'basis_transcoder.wasm': basisWasm,
};

export function avatarLibrary(renderer: T.WebGLRenderer) {
  const manager = new T.LoadingManager();
  manager.setURLModifier(url => decoders[url.split('/').at(-1)!] ?? url);
  const draco = new DRACOLoader(manager).setWorkerLimit(2);
  const ktx2 = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(renderer);
  const loader = new GLTFLoader(manager).setDRACOLoader(draco).setKTX2Loader(ktx2);
  const sources = new Map<string, Promise<T.Group>>();
  const manifest: Promise<Manifest> = fetch(folder + 'avatars.json')
    .then(response => response.ok ? response.json() : {})
    .catch(() => ({}));

  return async (actor: Actor, shadows: boolean) => {
    const entry = (await manifest)?.[actor.person];
    if (!entry?.file || !/^[\w.-]+\.glb$/i.test(entry.file)) return;
    try {
      const url = folder + entry.file;
      let source = sources.get(url);
      if (!source) {
        source = loader.loadAsync(url).then(gltf => gltf.scene);
        sources.set(url, source);
      }
      return buildAvatar(actor, clone(await source), entry.yaw ?? 0, shadows);
    } catch (error) {
      console.warn('Could not load the rigged avatar for ' + actor.name, error);
    }
  };
}

let weave: T.DataTexture | undefined;
let pores: T.DataTexture | undefined;
function detailMap(skin: boolean) {
  const cached = skin ? pores : weave;
  if (cached) return cached;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = x * Math.PI / 4, v = y * Math.PI / 4;
      const noise = Math.sin(x * 73.31 + y * 97.19);
      data[i] = 128 + (skin ? noise * 14 : Math.cos(u) * Math.sin(v) * 40);
      data[i + 1] = 128 + (skin ? Math.cos(noise * 31) * 14 : Math.sin(u) * Math.cos(v) * 40);
      data[i + 2] = 249;
      data[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.setScalar(skin ? 7 : 20);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  if (skin) pores = map;
  else weave = map;
  return map;
}

let strands: T.DataTexture | undefined;
function strandMap() {
  if (strands) return strands;
  const w = 64, h = 4;
  const height = Array.from({ length: w }, (_, x) => Math.sin(x * 2.1) * .5 + Math.sin(x * 5.3 + 1.7) * .35 + Math.sin(x * 11.7) * .15);
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const slope = (height[(x + 1) % w] - height[(x + w - 1) % w]) * .9;
      const length = Math.hypot(slope, 1);
      data[i] = 128 + (-slope / length) * 127;
      data[i + 1] = 128;
      data[i + 2] = 128 + (1 / length) * 127;
      data[i + 3] = 255;
    }
  }
  strands = new T.DataTexture(data, w, h);
  strands.wrapS = strands.wrapT = T.RepeatWrapping;
  strands.repeat.set(26, 1);
  strands.magFilter = T.LinearFilter;
  strands.minFilter = T.LinearMipmapLinearFilter;
  strands.generateMipmaps = true;
  strands.needsUpdate = true;
  return strands;
}

function surface(source: T.Material, meshName: string) {
  const label = (source.name + ' ' + meshName).toLowerCase();
  if (!(source instanceof T.MeshStandardMaterial)) return source;
  if (/hair|eyelash|eyebrow|beard|browcard/.test(label)) {
    const cards = source.clone();
    if (cards.map || cards.alphaMap || cards.alphaTest > 0) {
      cards.alphaTest = cards.alphaTest || .40;
      cards.transparent = false;
      cards.opacity = 1;
      cards.depthWrite = true;
      cards.side = T.DoubleSide;
    }
    const hair = new T.MeshPhysicalMaterial();
    T.MeshStandardMaterial.prototype.copy.call(hair, cards);
    hair.defines = { STANDARD: '', PHYSICAL: '' };
    hair.roughness = .6;
    hair.sheen = .7;
    hair.sheenRoughness = .45;
    hair.sheenColor.set('#8a7766');
    hair.envMapIntensity = .8;
    hair.normalMap ??= strandMap();
    hair.normalScale.set(.22, .22);
    return hair;
  }
  if (/eye/.test(label)) {
    // Keep the sclera from clipping into bloom so the iris and pupil stay readable.
    const eye = source.clone();
    eye.color.multiplyScalar(.78);
    eye.roughness = .38;
    eye.envMapIntensity = .25;
    return eye;
  }
  if (!/eye|teeth|tongue|outfit|cloth|shirt|fabric/.test(label) &&
      /skin|head|face|body|hand|ear/.test(label)) {
    const skin = new T.MeshPhysicalMaterial();
    T.MeshStandardMaterial.prototype.copy.call(skin, source);
    skin.defines = { STANDARD: '', PHYSICAL: '' };
    skin.roughness = .55;
    skin.metalness = 0;
    skin.metalnessMap = null;
    skin.sheen = .16;
    skin.sheenRoughness = .6;
    skin.sheenColor.set('#d98b73');
    skin.specularIntensity = .6;
    skin.envMapIntensity = .85;
    // Rocketbox uses one atlas for the entire face, not a separate glossy eye layer.
    skin.clearcoat = 0;
    skin.normalMap ??= detailMap(true);
    if (!source.normalMap) skin.normalScale.setScalar(.14);
    return skin;
  }
  if (/outfit|cloth|shirt|fabric|dress|pants|trouser|denim|jean|jacket|sweater|skirt/.test(label)) {
    const cloth = source.clone();
    cloth.roughness = Math.max(.8, source.roughness);
    cloth.metalness = 0;
    cloth.normalMap ??= detailMap(false);
    if (!source.normalMap) cloth.normalScale.setScalar(.28);
    return cloth;
  }
  return source;
}

function key(name: string) {
  return name.toLowerCase().replace(/^(?:mixamorig[:_.]?|bip01[\s_]+)/, '').replace(/[^a-z0-9]/g, '');
}

type Segment = { bone: T.Bone; rest: T.Quaternion; axis: T.Vector3; start: T.Object3D; end: T.Object3D };
type Aim = { bone: T.Bone; rest: T.Quaternion; basis: T.Quaternion };
type Morph = { values: number[]; index: number; name: string };
export type Avatar = {
  frame(time: number, dt: number, lookAt?: T.Vector3, speech?: SpeechCue, blink?: boolean): void;
  hands: readonly T.Bone[];
};

function buildAvatar(actor: Actor, model: T.Object3D, yaw: number, shadows: boolean): Avatar {
  const bones = new Map<string, T.Bone>();
  const blink: Morph[] = [], mouth: Morph[] = [];
  const materials = new Map<T.Material, Map<string, T.Material>>();
  let skinned = false;

  model.traverse(node => {
    if (node instanceof T.Bone) bones.set(key(node.name), node);
    if (!(node instanceof T.Mesh)) return;
    if (node instanceof T.SkinnedMesh) {
      skinned = true;
      // Bounds of a bind-pose mesh can clip waving hands or feet.
      node.frustumCulled = false;
    }
    const name = node.name.toLowerCase();
    const material = (source: T.Material) => {
      let byName = materials.get(source);
      if (!byName) materials.set(source, byName = new Map());
      if (!byName.has(name)) byName.set(name, surface(source, name));
      return byName.get(name)!;
    };
    node.material = Array.isArray(node.material) ? node.material.map(material) : material(node.material);
    node.castShadow = shadows;
    node.receiveShadow = true;
    const values = node.morphTargetInfluences;
    if (!values) return;
    for (const [target, index] of Object.entries(node.morphTargetDictionary ?? {})) {
      const name = key(target);
      const track = { values, index, name };
      if (/^eyeblink(left|right|l|r)?$|^blink(left|right|l|r)?$/.test(name)) blink.push(track);
      if (/^viseme|^jawopen$/.test(name)) mouth.push(track);
    }
  });

  const find = (...names: string[]) => names.map(name => bones.get(key(name))).find(Boolean);
  const required = (...names: string[]) => {
    const bone = find(...names);
    if (!bone) throw new Error('Missing humanoid bone ' + names[0]);
    return bone;
  };
  if (!skinned) throw new Error('The GLB has no skinned meshes.');

  const pivot = new T.Group();
  pivot.name = 'avatar-' + actor.person;
  pivot.rotation.y = T.MathUtils.degToRad(Number.isFinite(yaw) ? yaw : 0);
  pivot.add(model);
  // Refresh the skin's bind transforms before reading the model's upright bounds.
  pivot.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(pivot);
  const height = bounds.max.y - bounds.min.y;
  if (height <= 0 || !Number.isFinite(height)) throw new Error('The avatar has invalid bounds.');
  const center = bounds.getCenter(new T.Vector3());
  const scale = actor.height / height;
  pivot.scale.setScalar(scale);
  pivot.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  pivot.updateMatrixWorld(true);

  const aim = (bone: T.Bone): Aim => ({
    bone, rest: bone.quaternion.clone(),
    basis: bone.parent!.getWorldQuaternion(new T.Quaternion()),
  });
  const chest = aim(required('Spine2', 'UpperChest', 'Chest', 'Spine1', 'Spine'));
  const head = aim(required('Head'));
  const eyes = [
    find('LeftEye', 'eye.L', 'EyeLeft', 'LEye'),
    find('RightEye', 'eye.R', 'EyeRight', 'REye'),
  ].filter((bone): bone is T.Bone => !!bone).map(aim);

  // Rocketbox animates the face with joints rather than morph targets. Use
  // each pair's rest spacing so lid travel scales with the individual model.
  const lids = [] as { bone: T.Bone; rest: T.Vector3; travel: T.Vector3 }[];
  if (!blink.length) for (const side of ['L', 'R']) {
    const top = find(side + 'EyeBlinkTop'), bottom = find(side + 'EyeBlinkBottom');
    if (!top || !bottom || top.parent !== bottom.parent) continue;
    const gap = bottom.position.clone().sub(top.position);
    lids.push({ bone: top, rest: top.position.clone(), travel: gap.clone().multiplyScalar(.76) },
      { bone: bottom, rest: bottom.position.clone(), travel: gap.multiplyScalar(-.24) });
  }
  const jawBone = !mouth.length && find('MJaw');
  const jaw = jawBone ? aim(jawBone) : undefined;
  let jawAngle = 0;

  const segments: Segment[] = [];
  const segment = (bone: T.Bone, child: T.Bone, start: T.Object3D, end: T.Object3D) => {
    const restPoint = bone.parent!.worldToLocal(child.getWorldPosition(new T.Vector3()));
    const restOrigin = bone.parent!.worldToLocal(bone.getWorldPosition(new T.Vector3()));
    segments.push({ bone, rest: bone.quaternion.clone(), axis: restPoint.sub(restOrigin).normalize(), start, end });
  };

  const leftArm = required('LeftArm', 'LeftUpperArm', 'upper_arm.L', 'L UpperArm');
  const rightArm = required('RightArm', 'RightUpperArm', 'upper_arm.R', 'R UpperArm');
  // The procedural rig indexes by world X in the forward-facing pose.
  const sides = leftArm.getWorldPosition(new T.Vector3()).x > rightArm.getWorldPosition(new T.Vector3()).x ?
    ['Right', 'Left'] : ['Left', 'Right'];
  const hands = sides.map((side, index) => {
    const suffix = side[0];
    const upper = side === 'Left' ? leftArm : rightArm;
    const forearm = required(side + 'ForeArm', side + 'LowerArm', 'forearm.' + suffix, suffix + ' Forearm');
    const hand = required(side + 'Hand', 'hand.' + suffix, suffix + ' Hand');
    const thigh = required(side + 'UpLeg', side + 'UpperLeg', 'thigh.' + suffix, suffix + ' Thigh');
    const shin = required(side + 'Leg', side + 'LowerLeg', 'shin.' + suffix, suffix + ' Calf');
    const foot = required(side + 'Foot', 'foot.' + suffix, suffix + ' Foot');
    const driverArm = actor.arms[index];
    const driverLeg = actor.legs[index];
    segment(upper, forearm, driverArm.shoulder, driverArm.elbow);
    segment(forearm, hand, driverArm.elbow, driverArm.hand);
    segment(thigh, shin, driverLeg.hip, driverLeg.knee);
    segment(shin, foot, driverLeg.knee, driverLeg.ankle);
    return hand;
  });

  const position = new T.Vector3(), end = new T.Vector3(), direction = new T.Vector3();
  const inverse = new T.Quaternion(), rotation = new T.Quaternion(), delta = new T.Quaternion();
  const euler = new T.Euler(0, 0, 0, 'YXZ');
  const currentGaze = new T.Vector2(), gazeTarget = new T.Vector2();
  const applyAim = (binding: Aim, offset: T.Quaternion) => {
    rotation.copy(binding.basis).invert().multiply(offset).multiply(binding.basis);
    binding.bone.quaternion.copy(rotation).multiply(binding.rest);
  };
  const hasVisemes = mouth.some(target => target.name !== 'jawopen');
  let blinkAt = 0, blinkDuration = .15;
  const frame: Avatar['frame'] = (time, dt, lookAt, speech, blinking = true) => {
    actor.rig.updateWorldMatrix(true, true);
    applyAim(chest, actor.chest.quaternion);
    const worldYaw = actor.root.rotation.y;
    let yaw = 0, pitch = 0;
    if (lookAt) {
      direction.copy(lookAt).sub(actor.head.getWorldPosition(position));
      const heading = Math.atan2(direction.x, direction.z) - worldYaw;
      yaw = T.MathUtils.clamp(Math.atan2(Math.sin(heading), Math.cos(heading)), -.62, .62);
      pitch = T.MathUtils.clamp(-Math.atan2(direction.y, Math.hypot(direction.x, direction.z)), -.34, .34);
    }
    currentGaze.lerp(gazeTarget.set(yaw, pitch), 1 - Math.exp(-dt * 8));
    euler.set(currentGaze.y * .72, currentGaze.x * .76, 0);
    delta.copy(actor.head.quaternion).multiply(rotation.setFromEuler(euler));
    applyAim(head, delta);
    delta.setFromEuler(euler.set(currentGaze.y * .27, currentGaze.x * .30, 0));
    for (const eye of eyes) applyAim(eye, delta);
    for (const { bone, rest, axis, start, end: stop } of segments) {
      direction.copy(stop.getWorldPosition(end)).sub(start.getWorldPosition(position)).normalize();
      bone.parent!.getWorldQuaternion(inverse).invert();
      direction.applyQuaternion(inverse);
      bone.quaternion.copy(rotation.setFromUnitVectors(axis, direction)).multiply(rest);
    }
    if (!blinkAt || time > blinkAt + blinkDuration) {
      blinkAt = time + 2 + Math.random() * 4;
      blinkDuration = .13 + Math.random() * .055;
    }
    const closure = blinking && time >= blinkAt ? Math.sin(Math.PI * (time - blinkAt) / blinkDuration) : 0;
    for (const { values, index } of blink) values[index] = Math.max(0, closure);
    for (const { bone, rest, travel } of lids) bone.position.copy(rest).addScaledVector(travel, closure);
    const blend = 1 - Math.exp(-dt * 28);
    if (jaw) {
      const opening = !speech || speech.shape === 'pp' ? 0 :
        speech.strength * (/^(aa|oh|e)$/.test(speech.shape) ? .17 : .065);
      jawAngle = T.MathUtils.lerp(jawAngle, opening, blend);
      applyAim(jaw, delta.setFromEuler(euler.set(jawAngle, 0, 0)));
    }
    for (const { values, index, name } of mouth) {
      const active = speech && (name === 'viseme' + speech.shape || !hasVisemes && name === 'jawopen');
      values[index] = T.MathUtils.lerp(values[index], active ? speech.strength : 0, blend);
    }
  };

  actor.root.add(pivot);
  frame(performance.now() / 1000, 1);
  actor.rig.visible = false;
  return { frame, hands };
}
