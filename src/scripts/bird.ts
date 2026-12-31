import { AnimationMixer, DoubleSide, Group, Mesh, MeshLambertMaterial, SRGBColorSpace, TextureLoader, type Material } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface BirdFiles { model: string; skins: Record<string, string> }

/** The stork, looking along +z, its wings about one unit across. */
export function createBird(files: BirdFiles) {
  const bird = new Group(), loader = new TextureLoader(); bird.rotation.order = "YXZ";
  let mixer: AnimationMixer | undefined;
  new GLTFLoader().load(files.model, ({ scene: stork, animations }) => {
    stork.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      if (/pCube1/.test(m.name) || /pCube1/.test(m.parent?.name ?? "")) m.visible = false; // the bundle in its beak
      const skin = loader.load(files.skins[(m.material as Material).name.at(-1)!]); skin.flipY = false; skin.colorSpace = SRGBColorSpace;
      m.material = new MeshLambertMaterial({ map: skin, side: DoubleSide }); m.frustumCulled = false;
    });
    const turned = new Group(); stork.position.set(1.26, 0.2, 0); turned.add(stork); turned.rotation.y = Math.PI; turned.scale.setScalar(0.42); bird.add(turned);
    if (animations[0]) { mixer = new AnimationMixer(stork); mixer.clipAction(animations[0]).play(); mixer.update(0.3); }
  });
  return { bird, flap(dt: number) { mixer?.update(dt); } };
}
