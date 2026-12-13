/** Tapered tubes, for stems and roots. */
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import { lerp } from './math.ts';
import { must } from './must.ts';

/** A tube and the curve it follows. */
export interface Tube {
  geo: TubeGeometry;
  curve: CatmullRomCurve3;
}

/** A tube along `points` whose radius shrinks to `endScale` of `radius` at the far end. */
export function taperTube(
  points: Array<Vector3>,
  radius: number,
  segs: number,
  radial: number,
  endScale: number,
): Tube {
  const curve = new CatmullRomCurve3(points);
  const geo = new TubeGeometry(curve, segs, radius, radial, false);
  const pos = must(geo.attributes.position);
  const centre = new Vector3();
  const v = new Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, centre);
    const k = lerp(1, endScale, i / segs);
    for (let j = 0; j <= radial; j++) {
      const id = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, id).sub(centre).multiplyScalar(k).add(centre);
      pos.setXYZ(id, v.x, v.y, v.z);
    }
  }
  return { geo, curve };
}
