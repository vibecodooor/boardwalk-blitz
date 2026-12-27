import * as T from "three";
import { group, mesh, oval, box, rod, paint, batch, tau } from "./art.js";
import { seaLevel } from "./inlet.js";

const sunward = new T.Vector3(-0.05, 0.144, -1).normalize();

function sunlight(scene) {
  const corona = paint(512, 512, (c) => {
    const radial = c.createRadialGradient(256, 256, 0, 256, 256, 256);
    for (const [at, color] of [
      [0, "#fffde8"],
      [0.064, "#fff8e4"],
      [0.068, "#ffa144"],
      [0.13, "#db6125"],
      [0.29, "#973010"],
      [0.57, "#450c07"],
      [1, "#000000"],
    ])
      radial.addColorStop(at, color);
    c.fillStyle = radial;
    c.fillRect(0, 0, 512, 512);
  });
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: corona,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  halo.renderOrder = -5;
  halo.scale.setScalar(103);
  scene.add(halo);
  return (camera) =>
    halo.position.copy(camera.position).addScaledVector(sunward, 174);
}
function seagulls(scene) {
  const verts = [];
  const face = (a, b, c) => verts.push(...a, ...b, ...c);
  face([0, 0, -0.31], [-0.061, 0, 0.03], [0.061, 0, 0.03]);
  face([-0.061, 0, 0.03], [0, 0, 0.245], [0.061, 0, 0.03]);
  for (const s of [-1, 1]) {
    const elbow = [s * 0.33, 0.064, -0.096],
      trailing = [s * 0.37, 0.06, 0.065];
    face([0, 0, -0.12], [0, 0, 0.115], elbow);
    face(elbow, [0, 0, 0.115], trailing);
    face(elbow, trailing, [s * 0.76, -0.04, 0.126]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  const mat = new T.MeshBasicMaterial({ color: 0x44333c, side: T.DoubleSide });
  const time = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tide = time;
    shader.vertexShader =
      "uniform float tide;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      float seed=instanceMatrix[3].z*.3;
      float flap=sin(tide*7.+seed)*smoothstep(.0,.75,sin(seed+tide*1.6));
      transformed.y+=abs(position.x)*(.15+.49*flap);
    `,
      );
  };
  const flock = new T.InstancedMesh(geo, mat, 11),
    obj = new T.Object3D();
  flock.frustumCulled = false;
  scene.add(flock);
  return (t) => {
    time.value = t;
    for (let i = 0; i < flock.count; i++) {
      const a = t * 0.142 + i * 0.087 + Math.floor(i / 6) * 1.6,
        r = 21 + 4 * Math.sin(i * 9.14);
      obj.position.set(
        -11 + r * Math.sin(a),
        7.6 + Math.sin(i * 24 + t * 0.4) * 1.45,
        -36 + r * Math.cos(a) - i * 1.7,
      );
      obj.rotation.set(
        0.05,
        Math.atan2(-Math.cos(a), Math.sin(a)),
        0.18 * Math.sin(a * 4 + i),
        "YXZ",
      );
      obj.scale.setScalar(0.81 + 0.24 * Math.cos(i));
      obj.updateMatrix();
      flock.setMatrixAt(i, obj.matrix);
    }
    flock.instanceMatrix.needsUpdate = true;
  };
}

function wheel(scene) {
  const stand = group(scene),
    spin = group(scene);
  const height = 16,
    r = 13,
    steel = 0x493949;
  const light = new T.MeshBasicMaterial({ color: new T.Color(4, 1.35, 0.49) });
  const makeRing = (radius, color, z, thickness) => {
    mesh(spin, new T.TorusGeometry(radius, thickness, 5, 80), color, 0, 0, z);
  };
  for (const s of [-1, 1]) {
    for (const x of [-7, 7])
      rod(stand, steel, [x, 0, s * 2.7], [0, height, s * 1.51], 0.26, 0.19);
    makeRing(r, steel, s * 0.85, 0.14);
    makeRing(r - 0.86, 0xe6a062, s * 0.85, 0.082);
  }
  makeRing(r - 0.05, light, 0.98, 0.061);
  box(stand, 0xb36a52, 0, 0.61, 0, 35, 1.52, 10);
  box(stand, steel, 0, 1.48, 0, 35.6, 0.24, 10.2);
  rod(stand, steel, [0, height, -2], [0, height, 2], 1.28);
  oval(stand, light, 0, height, 2.1, 0.94, 0.94, 0.18);
  const count = 22;
  const cabin = group(scene);
  box(cabin, 0xbf4730, 0, -0.61, 0, 1.58, 0.79, 1.95);
  box(cabin, 0x293443, 0, 0.01, 0, 1.56, 0.64, 1.94);
  box(cabin, 0xfee1b3, 0, 0.45, 0, 1.71, 0.19, 2.04);
  batch(cabin);
  const car = cabin.children[0];
  const cars = new T.InstancedMesh(car.geometry, car.material, count);
  cabin.removeFromParent();
  const axis = group(scene);
  axis.add(spin, cars, stand);
  const matrix = new T.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count,
      b = a + tau / count;
    const point = (angle, d, z) => [
      d * Math.cos(angle),
      d * Math.sin(angle),
      z,
    ];
    rod(spin, 0x754533, [0, 0, 0.6], point(a, r, 0.84), 0.065);
    rod(spin, steel, point(a, r, 0.83), point(b, r - 0.86, 0.83), 0.065);
    rod(spin, steel, point(a, r, 0.83), point(a, r, -0.83), 0.075);
  }
  batch(spin);
  batch(stand);
  axis.position.set(-21, -0.34, -77);
  axis.scale.setScalar(0.91);
  axis.rotation.y = 0.34;
  spin.position.y = height;
  return (time) => {
    const turn = time * 0.051;
    spin.rotation.z = turn;
    for (let i = 0; i < count; i++) {
      const a = turn + (i * tau) / count;
      matrix
        .makeRotationZ(0.043 * Math.sin(time * 1.64 + i * 0.7))
        .setPosition(r * Math.cos(a), height + r * Math.sin(a), 0);
      cars.setMatrixAt(i, matrix);
    }
    cars.instanceMatrix.needsUpdate = true;
  };
}

function launch(scene) {
  const boat = group(scene);
  const navy = 0x183342,
    white = 0xf7e5ce,
    edge = 0xc47144;
  oval(boat, navy, 0, 0.14, 0, 0.93, 0.49, 2.78);
  oval(boat, white, 0, 0.31, 0, 0.956, 0.39, 2.86);
  oval(boat, edge, 0, 0.51, 0, 0.91, 0.23, 2.66);
  oval(boat, white, 0, 0.54, 0, 0.88, 0.25, 2.57);
  box(boat, white, 0, 0.84, 0.18, 1.36, 0.41, 2.28);
  box(boat, navy, 0, 1.19, 0.16, 1.27, 0.39, 1.99);
  box(boat, white, 0, 1.43, 0.13, 1.54, 0.12, 2.23);
  rod(boat, white, [0, 1.45, 0.08], [0, 2.06, -0.07], 0.029);
  box(boat, 0xda4838, 0, 1.95, -0.31, 0.026, 0.23, 0.49);
  for (const s of [-1, 1]) {
    for (const z of [-0.8, 0.34, 1.18])
      rod(
        boat,
        white,
        [s * 0.638, 0.94, z],
        [s * 0.638, 1.43, z - 0.13],
        0.033,
      );
    rod(boat, navy, [s * 0.78, 0.69, 0.76], [s * 0.56, 0.86, 2.13], 0.026);
  }
  batch(boat);
  const wake = group(boat);
  for (let j = 0; j < 90; j++) {
    const t = j / 90,
      s = j % 2 ? 1 : -1;
    oval(
      wake,
      0xe1ffff,
      s * (0.52 + 1.02 * t + 0.13 * Math.cos(j)),
      0.016,
      -0.75 - t * 5,
      0.09 + 0.068 * Math.sin(j),
      0.024,
      0.26,
    );
  }
  batch(wake);
  wake.children[0].material.transparent = true;
  wake.children[0].material.opacity = 0.55;
  wake.children[0].castShadow = false;
  return (t) => {
    const a = 0.1 * t + 0.69;
    boat.position.set(
      -8.57 + 2.18 * Math.sin(a),
      seaLevel + 0.035 * Math.sin(t * 2.4),
      -16 + 17 * Math.cos(a),
    );
    boat.rotation.set(
      0.033 * Math.sin(t * 2.4),
      Math.atan2(2.18 * Math.cos(a), -17 * Math.sin(a)),
      0.029 * Math.sin(t),
      "YXZ",
    );
    wake.scale.z = 1 + 0.09 * Math.sin(t * 4);
  };
}
export function marina(scene) {
  const sun = sunlight(scene),
    birds = seagulls(scene),
    ride = wheel(scene),
    boat = launch(scene);
  return (t, camera) => {
    sun(camera);
    birds(t);
    ride(t);
    boat(t);
  };
}
