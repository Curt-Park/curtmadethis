// The sunlight that the ground throws back up. The ground alone, as sun and shadows lie on it, is photographed from straight above; everything
// that stands on it is lit from below by that photo, so the shade beside a bright square is brighter than the shade in a narrow street.
import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, OrthographicCamera, WebGLRenderTarget } from "./vendor/three.js";
import { BOUNCE } from "./materials.js";

/** What the photo shows is on this layer, as well as on the usual one. */
export const GROUND = 1;
const DOTS = 512, HIGH = 9000;

export class Bounce {
  constructor(renderer, scene) {
    Object.assign(this, { renderer, scene });
    this.photo = new WebGLRenderTarget(DOTS, DOTS, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 1, HIGH * 2);
    this.camera.layers.set(GROUND);
    this.camera.up.set(0, 0, -1);
  }

  forget() { BOUNCE.bounceArea.value.w = 0; this.key = null; }

  /** Takes a new photo where the visitor looks, if the light has changed or the view has moved on. */
  update({ x, y, z }, distance, isStale) {
    const size = 1000 * 2 ** Math.min(3, Math.max(0, Math.ceil(Math.log2(distance / 450)))), step = size / 8, left = Math.round(x / step) * step - size / 2, top = Math.round(z / step) * step - size / 2;
    const key = `${left}/${top}/${size}`;
    if (key === this.key && !isStale) return;
    this.key = key;
    const { camera, renderer, photo } = this, half = size / 2;
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
    camera.updateProjectionMatrix();
    camera.position.set(left + half, y + HIGH, top + half);
    camera.lookAt(left + half, y, top + half);
    BOUNCE.posing.value = 1;
    renderer.setRenderTarget(photo);
    renderer.render(this.scene, camera);
    BOUNCE.posing.value = 0;
    renderer.setRenderTarget(null);
    BOUNCE.bounce.value = photo.texture;
    BOUNCE.bounceArea.value.set(left, top, 1 / size, 1);
  }
}
