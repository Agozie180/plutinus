import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

export function houseEffects(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const composer = new EffectComposer(renderer);
  const ssao = new SSAOPass(scene, camera, 1, 1, 8);
  ssao.kernelRadius = 4;
  ssao.minDistance = .004;
  ssao.maxDistance = .064;
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), .16, .38, 1.4);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(ssao);
  composer.addPass(bloom);
  composer.addPass(new SMAAPass());
  composer.addPass(new OutputPass());

  let width = 1, height = 1, quality = 2, slowFrames = 0;
  let previousProjection = 0;
  const size = () => {
    composer.setPixelRatio(Math.min(renderer.getPixelRatio(), quality === 2 ? 1.5 : 1));
    composer.setSize(width, height);
    const scale = composer.renderer.getPixelRatio();
    ssao.setSize(Math.max(1, Math.floor(width * Math.min(.5, scale))), Math.max(1, Math.floor(height * Math.min(.5, scale))));
    previousProjection = camera.projectionMatrix.elements[5];
  };
  return {
    resize(w: number, h: number) {
      width = w;
      height = h;
      size();
    },
    render(dt: number) {
      if (dt < .12) slowFrames = dt > .020 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
      if (slowFrames >= 90 && quality > 0) {
        quality--;
        slowFrames = 0;
        ssao.enabled = quality === 2;
        bloom.enabled = quality > 0;
        size();
      }
      if (!quality) {
        renderer.render(scene, camera);
        return;
      }
      if (camera.projectionMatrix.elements[5] !== previousProjection) {
        ssao.setSize(ssao.width, ssao.height);
        previousProjection = camera.projectionMatrix.elements[5];
      }
      composer.render(dt);
    },
  };
}
