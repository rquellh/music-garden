/** The rings on the ground: where a seed would go (hover), and which plant is selected. */
import { AdditiveBlending, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { Scene } from 'three';

function ring(
  inner: number,
  outer: number,
  segments: number,
  color: number,
  opacity: number,
): Mesh<RingGeometry, MeshBasicMaterial> {
  const mesh = new Mesh(
    new RingGeometry(inner, outer, segments).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
    }),
  );
  mesh.visible = false;
  return mesh;
}

export interface Rings {
  hover: Mesh<RingGeometry, MeshBasicMaterial>;
  selected: Mesh<RingGeometry, MeshBasicMaterial>;
}

export function addRings(scene: Scene): Rings {
  const hover = ring(0.3, 0.38, 48, 0xff_c4_6b, 0.85);
  scene.add(hover);
  const selected = ring(0.5, 0.56, 56, 0xff_f0_d8, 0.75);
  scene.add(selected);
  return { hover, selected };
}
