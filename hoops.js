import * as T from "three";
import { group, mesh, box, rod, tube, batch, tau, paint } from "./art.js";

import { locations, rimHeight } from "./court.js";

const radius = 0.305,
  ballRadius = 0.131;
const orange = 0xf05423,
  ink = 0x143439,
  ivory = 0xffedd2;
function makeBasket(scene, [x, z], i) {
  const post = group(scene),
    s = x < 0 ? -1 : 1;
  const foot = s < 0 ? -3.31 : 5.84;
  tube(post, ink, foot, 1.66, z - 0.95, 0.081, 0.099, 3.32, 14);
  tube(post, ink, foot, 0.63, z - 0.95, 0.14, 0.14, 1.26);
  for (const y of [0.23, 1.1, 3.19])
    tube(post, orange, foot, y, z - 0.95, 0.146, 0.146, 0.037);
  rod(post, ink, [foot, 2.18, z - 0.95], [x, 3.27, z - 0.62], 0.06);
  rod(post, ink, [foot, 3.26, z - 0.95], [x, 3.27, z - 0.62], 0.075);
  const panel = paint(768, 448, (c, w, h) => {
    c.fillStyle = "#153845d4";
    c.fillRect(0, 0, w, h);
    const gloss = c.createLinearGradient(0, 0, w, h);
    for (const [x, a] of [
      [0, 0.23],
      [0.28, 0.06],
      [0.29, 0.19],
      [0.32, 0.19],
      [0.33, 0.06],
      [0.37, 0.04],
      [0.38, 0.14],
      [0.46, 0.13],
      [0.47, 0],
      [1, 0.1],
    ])
      gloss.addColorStop(x, "rgba(183,225,249," + a + ")");
    c.fillStyle = gloss;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#f8ead2";
    c.lineWidth = 11;
    c.strokeRect(15, 15, w - 30, h - 30);
    c.strokeStyle = "#f76132";
    c.lineWidth = 16;
    c.strokeRect(w / 2 - 125, h - 262, 250, 176);
    c.fillStyle = "#fff4d8";
    c.font = "italic 76px Anton";
    c.fillText("0" + (i + 1), 52, 110);
    c.fillStyle = "#58ddcc";
    c.font = "italic 48px Anton";
    c.fillText("BAY CITY", w - 198, 86);
    c.fillRect(48, h - 66, 124, 11);
    c.fillRect(w - 172, h - 66, 124, 11);
  });
  mesh(
    scene,
    new T.PlaneGeometry(1.9, 1.11),
    new T.MeshBasicMaterial({
      map: panel,
      side: T.DoubleSide,
      transparent: true,
    }),
    x,
    3.4,
    z - 0.52,
  ).castShadow = false;
  box(post, ink, x, 3.966, z - 0.516, 1.94, 0.035, 0.073);
  for (const sign of [-1, 1])
    box(post, ink, x + sign * 0.963, 3.4, z - 0.52, 0.03, 1.14, 0.074);
  box(post, ink, x, 2.833, z - 0.515, 1.94, 0.062, 0.105);
  box(post, orange, x, rimHeight, z - 0.4, 0.13, 0.07, 0.22);
  const rim = mesh(
    scene,
    new T.TorusGeometry(radius, 0.025, 9, 48),
    new T.MeshStandardMaterial({ color: orange, emissive: 0xb53200 }),
    x,
    rimHeight,
    z,
  );
  rim.rotation.x = Math.PI / 2;
  const net = group(scene);
  for (let j = 0; j < 12; j++) {
    const at = (k, level) => {
      const theta = ((j + k) * tau) / 12,
        r = radius - level * 0.024;
      return [r * Math.cos(theta), -0.105 * level, r * Math.sin(theta)];
    };
    for (let k = 0; k < 5; k++)
      for (const turn of [-1, 1]) {
        const f = (k % 2) / 2;
        rod(
          net,
          k === 0 ? orange : ivory,
          at(f, k),
          at(f + turn * 0.5, k + 1),
          0.009,
          0.009,
          4,
        );
      }
  }
  batch(net);
  net.position.set(x, rimHeight, z);
  return {
    index: i,
    center: new T.Vector3(x, rimHeight, z),
    net,
    rim,
    age: 10,
  };
}

function markings(scene, [x, z], i) {
  const stripes = paint(1024, 1024, (ctx, w, h) => {
    const u = ((x + 3.48) * w) / 9.73;
    ctx.strokeStyle = "#fff2c8";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(u, 66, 796, 0, Math.PI);
    ctx.stroke();
    ctx.strokeRect(u - 164, 48, 328, 431);
    ctx.beginPath();
    ctx.arc(u, 479, 164, 0, Math.PI);
    ctx.stroke();
    ctx.setLineDash([25, 15]);
    ctx.beginPath();
    ctx.arc(u, 479, 164, Math.PI, tau);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#f39850";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(u, 66, 818, 0, Math.PI);
    ctx.stroke();
    ctx.save();
    ctx.translate(u + (x < 0 ? 516 : -530), 540);
    ctx.rotate(x < 0 ? -0.76 : 0.76);
    ctx.fillStyle = "#ffefc0";
    ctx.font = "italic 81px Anton";
    ctx.textAlign = "center";
    ctx.fillText("PIER  0" + (i + 1), 0, 0);
    ctx.restore();
    ctx.globalCompositeOperation = "destination-out";
    for (let k = 0; k < 19000; k++) {
      ctx.fillStyle = "rgba(0,0,0," + Math.random() + ")";
      ctx.fillRect(
        Math.random() * w,
        Math.random() * h,
        2 + Math.random() * 12,
        1 + Math.random() * 2,
      );
    }
  });
  const lines = mesh(
    scene,
    new T.PlaneGeometry(9.73, 9.73),
    new T.MeshLambertMaterial({
      map: stripes,
      transparent: true,
      opacity: 0.53,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    1.385,
    0.002,
    z + 4.24,
  );
  lines.castShadow = false;
  lines.rotation.x = -Math.PI / 2;
}
export function baskets(scene) {
  locations.forEach((loc, i) => markings(scene, loc, i));
  const court = group(scene);
  const hoops = locations.map((loc, i) => makeBasket(court, loc, i));
  // Net geometry is already merged in net-local coordinates.
  for (const hoop of hoops) scene.add(hoop.net);
  batch(court);
  const point = new T.Vector3();
  function target(ray, cam) {
    let nearest = Infinity,
      best = null;
    for (const hoop of hoops) {
      const d = cam.position.distanceTo(hoop.center);
      if (
        d < 3.25 ||
        d > 21 ||
        d >= nearest ||
        cam.position.z < hoop.center.z + 0.95
      )
        continue;
      ray.closestPointToPoint(hoop.center, point);
      const tolerance = T.MathUtils.clamp(d * 0.038, 0.4, 0.72);
      if (point.distanceTo(hoop.center) < tolerance) {
        nearest = d;
        best = hoop;
      }
    }
    return best;
  }
  const normal = new T.Vector3();
  function collide(ball, previous, scored) {
    const p = ball.obj.position,
      v = ball.v;
    for (const hoop of hoops) {
      const { x, z } = hoop.center;
      if (
        ball.scored === hoop ||
        Math.abs(p.z - z) > 1 ||
        Math.abs(p.x - x) > 1.12 ||
        p.y < 2.6 ||
        p.y > 4.18
      )
        continue;
      const front = z - 0.52 + ballRadius;
      if (
        previous.z > front &&
        p.z <= front &&
        p.y > 2.8 &&
        p.y < 4.08 &&
        Math.abs(p.x - x) < 1.02
      ) {
        p.z = front;
        v.z *= -0.69;
        ball.bank = true;
      }
      const dx = p.x - x,
        dz = p.z - z,
        r = Math.hypot(dx, dz);
      if (previous.y > rimHeight && p.y <= rimHeight && r < radius - 0.09) {
        ball.scored = hoop;
        hoop.age = 0;
        v.x *= 0.22;
        v.z *= 0.22;
        scored(hoop, ball);
        return;
      }
      if (!r) continue;
      normal.set(dx * (1 - radius / r), p.y - rimHeight, dz * (1 - radius / r));
      const distance = normal.length();
      if (distance < ballRadius + 0.025 && v.dot(normal) < 0) {
        normal.normalize();
        p.addScaledVector(normal, ballRadius + 0.025 - distance);
        v.reflect(normal).multiplyScalar(0.71);
      }
    }
  }
  function tick(dt) {
    for (const hoop of hoops) {
      hoop.age += dt;
      const energy = Math.exp(-hoop.age * 4.8);
      hoop.net.scale.y = 1 + 0.39 * energy * Math.sin(hoop.age * 18);
      hoop.net.rotation.x = 0.52 * energy * Math.sin(hoop.age * 23);
      hoop.rim.material.emissiveIntensity = 1 + 9 * energy;
    }
  }
  return {
    count: hoops.length,
    target,
    collide,
    tick,
    reset() {
      for (const h of hoops) {
        h.age = 10;
        h.rim.material.emissive.set(0xb53200);
      }
      tick(0);
    },
  };
}
