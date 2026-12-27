import * as T from "three";

import { gravity } from "./court.js";
// Semi-implicit Euler integrates one small step ahead of the ideal parabola.
const acceleration = gravity * 0.005;
export function trajectory(origin, aim, hoop, npc) {
  const swimming = npc?.fall?.outcome === "water" && !hoop;
  const end = hoop
    ? hoop.center.clone()
    : swimming
      ? npc.head().clone()
      : aim.clone();
  const range = Math.hypot(end.x - origin.x, end.z - origin.z);
  const flight = hoop
    ? Math.sqrt((range * 1.68 + 2 * (end.y - origin.y)) / gravity)
    : swimming
      ? Math.max(0.46, range / 16)
      : Math.max(0.15, end.distanceTo(origin) / 25);
  if (npc && !hoop && !swimming) {
    const head = npc.head(),
      high = end.y >= head.y - 0.135;
    const center = high ? head : npc.root.position;
    end.x = center.x + npc.velocity.x * flight;
    end.z = center.z + npc.velocity.z * flight;
    end.y = high ? head.y : T.MathUtils.clamp(end.y, 0.4, head.y - 0.29);
  }
  const v = end.sub(origin).divideScalar(flight);
  v.y += (gravity * flight) / 2 + acceleration;
  return { v, flight, range };
}
export function shotPreview(scene) {
  const count = 21;
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      toneMapped: false,
    }),
    count,
  );
  dots.frustumCulled = false;
  dots.visible = false;
  scene.add(dots);
  const matrix = new T.Matrix4(),
    point = new T.Vector3();
  return function preview(path, time) {
    dots.visible = Boolean(path);
    if (!path) return;
    const { origin, v, flight, hoop } = path;
    dots.material.color.set(hoop ? 0x77ffda : 0xffe6aa);
    for (let i = 0; i < count; i++) {
      const fraction = (i + ((time * 5) % 1)) / count,
        t = fraction * flight;
      point.copy(origin).addScaledVector(v, t);
      point.y -= gravity * t * t * 0.5 + acceleration * t;
      const r = 0.017 + fraction * 0.024;
      matrix.makeScale(r, r, r).setPosition(point);
      dots.setMatrixAt(i, matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
}
