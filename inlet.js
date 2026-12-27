import * as T from "three";
import { paint } from "./art.js";
import { Water } from "three/addons/objects/Water.js";

export const dockEdge = -3.48,
  seaLevel = -0.54;
export function inlet(scene, sound) {
  const n = 256,
    pixels = new Uint8Array(n * n * 4);
  // Integer wave vectors tile at the edges. Sum their slope components
  // so short ripples break up the reflection of the longer swells.
  const waves = Array.from({ length: 24 }, (_, i) => {
    const theta = i * 2.39996,
      frequency = 5 + i * 2.8;
    const dx = Math.round(Math.cos(theta) * frequency);
    const dz = Math.round(Math.sin(theta) * frequency * 0.84);
    return { dx, dz, weight: (8 - i * 0.225) / Math.hypot(dx, dz) };
  });
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2 * Math.PI,
        v = (y / n) * 2 * Math.PI;
      let a = 0,
        b = 0;
      for (const { dx, dz, weight } of waves) {
        const slope = weight * Math.sin(dx * u + dz * v + dx * dz);
        a += dx * slope;
        b += dz * slope;
      }
      pixels.set([128 + a, 128 + b, 250, 255], 4 * (y * n + x));
    }
  const normals = new T.DataTexture(pixels, n, n);
  normals.wrapS = normals.wrapT = T.RepeatWrapping;
  normals.magFilter = T.LinearFilter;
  normals.generateMipmaps = true;
  normals.minFilter = T.LinearMipmapLinearFilter;
  normals.needsUpdate = true;
  const touch =
    navigator.maxTouchPoints > 0 || matchMedia("(any-pointer:coarse)").matches;
  const sea = new Water(new T.PlaneGeometry(120, 180), {
    waterNormals: normals,
    textureWidth: touch ? 384 : 512,
    textureHeight: touch ? 256 : 320,
    distortionScale: 0.53,
    sunColor: 0xffe6ba,
    sunDirection: new T.Vector3(-0.111, 0.19, -1).normalize(),
    waterColor: 0x088b94,
    fog: true,
  });
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(dockEdge - 60, seaLevel, -31);
  sea.material.uniforms.size.value = 10;
  scene.add(sea);
  if (touch) {
    // Keep ripples moving at display rate. Reuse a stationary reflection
    // briefly, and redraw immediately when the camera moves or turns.
    const reflect = sea.onBeforeRender;
    const view = new T.Matrix4();
    let updated = -Infinity;
    sea.onBeforeRender = function (renderer, scene, camera, ...args) {
      const now = performance.now();
      if (now - updated < 45 && view.equals(camera.matrixWorld)) return;
      updated = now;
      view.copy(camera.matrixWorld);
      reflect.call(this, renderer, scene, camera, ...args);
    };
  }
  const froth = paint(256, 256, (c) => {
    for (let i = 0; i < 650; i++) {
      const radius = 7 + Math.random() * 117;
      const x = 128 + Math.sin(i * 2.39) * radius,
        y = 128 + Math.cos(i * 2.39) * radius;
      c.beginPath();
      c.arc(x, y, 1 + Math.random() * 4.4, 0, Math.PI * 2);
      c.fillStyle = "rgba(223,255,255," + 0.42 * (1 - radius / 140) + ")";
      c.fill();
    }
  });
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({
      color: 0xbce7ed,
      transparent: true,
      opacity: 0.81,
    }),
    640,
  );
  drops.frustumCulled = false;
  drops.count = 0;
  scene.add(drops);
  const spray = [],
    rings = [];
  const ring = new T.RingGeometry(0.945, 1, 64);
  const foam = new T.MeshBasicMaterial({
    color: 0xc2ffff,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  function splash(p, large) {
    sound("splash", large ? 1 : 0.48);
    const radius = large ? 1 : 0.4;
    for (let i = 0; i < (large ? 210 : 41); i++) {
      const a = i * 2.4,
        speed = (0.27 + Math.random() * 1.82) * radius;
      spray.push({
        x: p.x,
        z: p.z,
        vx: speed * Math.cos(a),
        vz: speed * Math.sin(a),
        vy: (1.32 + Math.random() * 3.65) * radius,
        t: 0,
        r: (0.005 + Math.random() ** 2 * 0.024) * radius,
      });
    }
    wake(p, radius, true);
  }
  function wake(p, radius, burst = false) {
    const mesh = new T.Mesh(ring, foam.clone());
    mesh.position.set(p.x, seaLevel + 0.018, p.z);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    const mist = new T.Mesh(
      new T.PlaneGeometry(2.35, 2.35),
      new T.MeshBasicMaterial({
        map: froth,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    mist.rotation.x = -Math.PI / 2;
    mist.position.copy(mesh.position);
    scene.add(mist);
    rings.push({ mesh, mist, t: 0, radius, burst });
  }
  const matrix = new T.Matrix4();
  function tick(time, dt) {
    sea.material.uniforms.time.value = time * 0.13;
    drops.count = 0;
    for (let i = spray.length - 1; i >= 0; i--) {
      const d = spray[i],
        t = (d.t += dt),
        y = t * (d.vy - 5 * t);
      if (y < 0) {
        spray.splice(i, 1);
        continue;
      }
      if (drops.count >= 640) continue;
      matrix
        .makeScale(d.r, d.r * (1.15 + 0.34 * Math.abs(d.vy - 10 * t)), d.r)
        .setPosition(d.x + d.vx * t, seaLevel + y, d.z + d.vz * t);
      drops.setMatrixAt(drops.count++, matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt;
      r.mesh.scale.setScalar((0.12 + r.t * 1.72) * r.radius);
      r.mesh.material.opacity =
        Math.max(0, 0.72 - r.t * 0.63) * Math.min(1, r.radius * 1.33);
      r.mist.scale.setScalar(r.radius * (0.53 + 1.39 * r.t));
      r.mist.material.opacity =
        Math.max(0, 1 - r.t * 0.89) * (r.burst ? 1.18 : 0.45);
      if (r.t > 1.12) {
        r.mist.removeFromParent();
        r.mist.geometry.dispose();
        r.mist.material.dispose();
        scene.remove(r.mesh);
        r.mesh.material.dispose();
        rings.splice(i, 1);
      }
    }
  }
  return {
    splash,
    wake,
    tick,
    reset() {
      spray.length = 0;
      tick(0, 2);
    },
  };
}
