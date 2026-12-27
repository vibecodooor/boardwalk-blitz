import * as T from "three";
import { Water } from "three/addons/objects/Water.js";

export const dockEdge = -3.48,
  seaLevel = -0.54;
export function inlet(scene, sound) {
  const n = 256,
    pixels = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2 * Math.PI,
        v = (y / n) * 2 * Math.PI;
      let a = 0,
        b = 0;
      for (let j = 1; j <= 9; j++) {
        const phase = (j * 2 + 1) * u + (j * j + 5) * v + j * 92;
        a += Math.sin(phase) * 5;
        b += Math.cos(phase) * 8;
      }
      pixels.set([128 + a, 128 + b, 250, 255], 4 * (y * n + x));
    }
  const normals = new T.DataTexture(pixels, n, n);
  normals.wrapS = normals.wrapT = T.RepeatWrapping;
  normals.magFilter = normals.minFilter = T.LinearFilter;
  normals.needsUpdate = true;
  const touch =
    navigator.maxTouchPoints > 0 || matchMedia("(any-pointer:coarse)").matches;
  const sea = new Water(new T.PlaneGeometry(120, 180), {
    waterNormals: normals,
    textureWidth: touch ? 384 : 512,
    textureHeight: touch ? 256 : 320,
    distortionScale: 2,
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
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({
      color: 0xbce7ed,
      transparent: true,
      opacity: 0.81,
    }),
    320,
  );
  drops.frustumCulled = false;
  drops.count = 0;
  scene.add(drops);
  const spray = [],
    rings = [];
  const ring = new T.RingGeometry(0.87, 1, 48);
  const foam = new T.MeshBasicMaterial({
    color: 0xc2ffff,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  function splash(p, large) {
    sound("splash", large ? 1 : 0.48);
    const radius = large ? 1 : 0.4;
    for (let i = 0; i < (large ? 88 : 21); i++) {
      const a = i * 2.4,
        speed = (0.25 + Math.random() * 1.54) * radius;
      spray.push({
        x: p.x,
        z: p.z,
        vx: speed * Math.cos(a),
        vz: speed * Math.sin(a),
        vy: (2 + Math.random() * 3) * radius,
        t: 0,
        r: (0.014 + Math.random() * 0.04) * radius,
      });
    }
    const mesh = new T.Mesh(ring, foam.clone());
    mesh.position.set(p.x, seaLevel + 0.018, p.z);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    rings.push({ mesh, t: 0, radius });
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
      if (drops.count >= 320) continue;
      matrix
        .makeScale(d.r, d.r * 1.77, d.r)
        .setPosition(d.x + d.vx * t, seaLevel + y, d.z + d.vz * t);
      drops.setMatrixAt(drops.count++, matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt;
      r.mesh.scale.setScalar((0.12 + r.t * 1.72) * r.radius);
      r.mesh.material.opacity = Math.max(0, 0.84 - r.t * 0.75);
      if (r.t > 1.12) {
        scene.remove(r.mesh);
        r.mesh.material.dispose();
        rings.splice(i, 1);
      }
    }
  }
  return {
    splash,
    tick,
    reset() {
      spray.length = 0;
      tick(0, 2);
    },
  };
}
