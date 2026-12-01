import {
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type Texture,
  type WebGLRenderer,
} from "three";

interface SoftBox {
  position: readonly [number, number, number];
  size: readonly [number, number];
  color: string;
  /** Emissive strength; values above 1 are bright enough to give metal sharp highlights. */
  intensity: number;
}

const BACKGROUND = "#05070a";

/** Soft boxes of the studio. They are only seen in reflections, never on screen. */
const SOFT_BOXES: readonly SoftBox[] = [
  { position: [0, 6, 0], size: [14, 14], color: "#ffffff", intensity: 5 }, // top
  { position: [-7, 1, 1], size: [10, 7], color: "#eef3f8", intensity: 3 }, // left
  { position: [7, 1, -1], size: [10, 7], color: "#ffffff", intensity: 3.5 }, // right
  { position: [-3, 2, 6], size: [0.8, 9], color: "#ffffff", intensity: 7 }, // thin strip
  { position: [4, 0, 6], size: [0.6, 7], color: "#dfe8f2", intensity: 5 }, // thin strip
  { position: [0, -6, 0], size: [12, 12], color: "#8fa0b0", intensity: 0.8 }, // soft bottom
];

/**
 * Bakes the studio into a prefiltered environment map right now, in the same call.
 * The result is ready before the first frame is drawn, so no frame can come out dark.
 * The caller owns the texture's render target and must dispose it.
 */
export function createStudioEnvironment(renderer: WebGLRenderer): { texture: Texture; dispose: () => void } {
  const scene = new Scene();
  scene.background = new Color(BACKGROUND);
  const geometry = new PlaneGeometry(1, 1);
  const materials: MeshBasicMaterial[] = [];

  for (const box of SOFT_BOXES) {
    const color = new Color(box.color).multiplyScalar(box.intensity);
    const material = new MeshBasicMaterial({ color, side: DoubleSide, toneMapped: false });
    materials.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...box.position);
    mesh.scale.set(box.size[0], box.size[1], 1);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  }

  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.04, 0.1, 100);
  generator.dispose();
  geometry.dispose();
  for (const material of materials) material.dispose();

  return { texture: target.texture, dispose: () => target.dispose() };
}
