import { dockEdge, seaLevel } from "./inlet.js";
import * as T from "three";
import {
  group,
  mesh,
  box,
  oval,
  tube,
  rod,
  paint,
  sign,
  batch,
  tau,
} from "./art.js";
import { assets, surface } from "./assets.js";

let seed = 231;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function ground(scene, material, x, y, z, width, depth) {
  const g = mesh(scene, new T.PlaneGeometry(width, depth), material, x, y, z);
  g.rotation.x = -Math.PI / 2;
  g.castShadow = false;
  return g;
}
function prop(scene, name, x, y, z, angle, size) {
  const obj = assets[name].scene.clone(true);
  const bounds = new T.Box3().setFromObject(obj);
  const factor = size / (bounds.max.y - bounds.min.y);
  const center = bounds.getCenter(new T.Vector3());
  const base = group(scene, x, y, z);
  base.rotation.y = angle;
  base.scale.setScalar(factor);
  obj.position.set(-center.x, -bounds.min.y, -center.z);
  base.add(obj);
  obj.traverse((o) => {
    if (o.isMesh) o.receiveShadow = o.castShadow = true;
  });
}
export function beach(scene) {
  const sky = assets.sky;
  sky.mapping = T.EquirectangularReflectionMapping;
  scene.background = scene.environment = sky;
  scene.backgroundRotation.y = scene.environmentRotation.y = 1.96;
  scene.environmentIntensity = 0.68;
  scene.backgroundIntensity = 0.81;
  scene.fog = new T.FogExp2(0xffceac, 0.0108);
  scene.add(new T.HemisphereLight(0xcde1ff, 0xffd5bd, 0.39));
  const sun = new T.DirectionalLight(0xffbf86, 4.93);
  const dir = new T.Vector3(-0.25, 0.44, -1).normalize();
  const basis = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().lookAt(dir, new T.Vector3(), sun.up),
  );
  const inverse = basis.clone().invert();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    bottom: -13,
    top: 13,
    near: 1,
    far: 80,
  });
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const world = group(scene);
  boulevard(scene, world);
  beachClub(world);
  const breeze = palms(scene, world);
  batch(world);
  const deck = surface("deck", 4, 36, {
    color: 0xffe6ce,
    roughness: 0.86,
    normalScale: new T.Vector2(0.45, 0.45),
  });
  deck.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      roughnessFactor=.37+.51*roughnessFactor;
    `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
      outgoingLight-=.44*reflectedLight.directSpecular;
      #include <opaque_fragment>
    `,
      );
  };
  ground(scene, deck, (6.25 + dockEdge) / 2, 0, -32, 6.25 - dockEdge, 90);
  box(scene, 0x714734, dockEdge + 0.065, -0.45, -32, 0.13, 0.895, 90);
  ground(scene, surface("sand", 8, 40), -22, seaLevel + 0.19, -32, 18, 90);

  ground(scene, surface("concrete", 7, 42), 12, -0.015, -32, 12, 90);
  for (let i = 0; i < 5; i++) {
    prop(scene, "park-bench", 5.61, 0, -5 - i * 10, -Math.PI / 2, 0.88);
    if (i % 2 === 0) prop(scene, "bicycle", 5.32, 0, -6.8 - i * 10, -1, 1.12);
  }
  prop(scene, "lifeguard-tower", -16, -0.35, -25, 0.64, 5.25);
  // Snap the moving footprint in light space to keep deck shadows stable.
  return function trackSun(position, time) {
    breeze.value = time;
    const p = sun.target.position.copy(position).applyQuaternion(inverse);
    const dx = 30 / sun.shadow.mapSize.x,
      dy = 26 / sun.shadow.mapSize.y;
    p.x = Math.round(p.x / dx) * dx;
    p.y = Math.round(p.y / dy) * dy;
    p.applyQuaternion(basis);
    sun.position.copy(p).addScaledVector(dir, 40);
  };
}

function palms(scene, world) {
  const bark = surface("bark", 1, 5, { color: 0xb8a084, roughness: 0.98 });
  const leaves = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.71,
  });
  const breeze = { value: 0 };
  const sway = (shader) => {
    shader.uniforms.breeze = breeze;
    shader.vertexShader =
      "uniform float breeze;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      float wind=breeze*1.41+modelMatrix[3].z*.18;
      float weight=dot(position.xz,position.xz)*.006;
      transformed.x+=weight*(sin(wind)+.32*sin(wind*2.7+position.z));
      transformed.y+=weight*.51*sin(wind*1.74+position.x);
    `,
      );
  };
  leaves.onBeforeCompile = sway;
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = sway;
  function canopy(count, segments) {
    const positions = [],
      colors = [],
      indices = [];
    function strip(a, b, c, d, color) {
      const o = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      for (const shade of [0.58, 0.86, 1, 0.7])
        colors.push(color.r * shade, color.g * shade, color.b * shade);
      indices.push(o, o + 1, o + 2, o + 2, o + 3, o);
    }
    for (let i = 0; i < count; i++) {
      const phase = i * 2.399 + rand() * 0.21,
        spread = i / count;
      const len = 2.1 + rand() + 0.85 * Math.sin(spread * Math.PI),
        arc = 2.7 - spread * 3.3,
        drop = 1 + rand() * 1.7;
      const x = Math.cos(phase),
        z = Math.sin(phase);
      const mid = (t, off = 0, sag = 0) => [
        x * t * len + z * off,
        arc * Math.sin(t * 1.6) - drop * t * t - sag,
        z * t * len - x * off,
      ];
      const base = new T.Color().setHSL(
        0.18 + rand() * 0.08,
        0.37 + rand() * 0.34,
        0.11 + rand() * 0.15,
      );
      if (spread > 0.86) base.setHSL(0.1, 0.45, 0.16);
      for (let j = 0; j < segments; j++) {
        const t = j / segments,
          dt = 1 / segments;
        strip(
          mid(t, -0.026),
          mid(t, 0.026),
          mid(t + dt, 0.02),
          mid(t + dt, -0.02),
          base.clone().multiplyScalar(1.55),
        );
        for (const s of [-1, 1]) {
          const w =
            (0.14 + 0.52 * Math.sin(Math.PI * t)) * (0.8 + rand() * 0.36);
          const advance = 0.075 + 0.06 * rand(),
            fall = w * (0.4 + rand() * 0.7);
          const c = base.clone().multiplyScalar(0.62 + rand() * 0.83);
          const a = mid(t),
            b = mid(t + dt * 1.17);
          const l = mid(t + advance * 0.42, w * 0.59 * s, fall * 0.24),
            r = mid(t + advance * 0.42 + dt * 0.83, w * 0.61 * s, fall * 0.26);
          strip(a, b, r, l, c);
          strip(
            l,
            r,
            mid(t + advance + dt * 0.15, w * s, fall),
            mid(t + advance, w * s, fall),
            c,
          );
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  const canopies = [canopy(28, 38), canopy(23, 32), canopy(19, 15)];
  function palm(x, z, height, tilt, scale = 1) {
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(x, -0.45, z),
      new T.Vector3(x + tilt * 0.28, height * 0.62, z + 0.45),
      new T.Vector3(x + tilt, height, z),
    );
    const stem = new T.TubeGeometry(curve, 22, 0.171 * scale, 12, false);
    const uv = stem.getAttribute("uv");
    for (let j = 0; j < uv.count; j++) {
      const t = uv.getX(j),
        vertex = new T.Vector3().fromBufferAttribute(
          stem.attributes.position,
          j,
        );
      vertex.lerp(
        curve.getPointAt(t),
        -0.72 * Math.pow(1 - t, 6) - 0.12 * Math.sin(t * 16),
      );
      stem.attributes.position.setXYZ(j, ...vertex.toArray());
      uv.setXY(j, uv.getY(j), t);
    }
    mesh(scene, stem, bark, 0, 0, 0);
    const obj = mesh(
      scene,
      canopies[z < -24 ? 2 : Math.floor(rand() * 2)],
      leaves,
      x + tilt,
      height,
      z,
    );
    obj.customDepthMaterial = depth;
    obj.rotation.y = rand() * tau;
    obj.scale.setScalar(scale);
    oval(
      world,
      0x4d4021,
      x + tilt,
      height - 0.08,
      z,
      0.4 * scale,
      0.55 * scale,
      0.4 * scale,
    );
  }
  for (let i = -1; i < 10; i++) {
    const h = 5.1 + rand() * 3.8;
    palm(-13.8, -2.5 - i * 7.2, h, rand() * 2.2 - 1.25, 1.08);
    palm(6.75, -0.7 - i * 7.15, 5.25 + rand() * 3, -0.25 - rand() * 1.1);
    if (i % 2)
      palm(-20.5, -4 - i * 5.2, 4.6 + rand() * 3, rand() * 2.7 - 1.35, 0.86);
  }
  for (let i = 0; i < 6; i++)
    palm(-6.3 - i * 4, -50 - rand() * 9, 5 + rand() * 7, rand() * 2 - 1);
  const fronds = canopy(17, 11);
  for (let i = 0; i < 64; i++) {
    const shrub = mesh(
      scene,
      fronds,
      leaves,
      i % 2 ? 6.95 : -13.6,
      i % 2 ? 0.54 : 0.04,
      4 - Math.floor(i / 2) * 1.8,
    );
    shrub.customDepthMaterial = depth;
    shrub.scale.set(0.21 + rand() * 0.14, 0.38 + rand() * 0.21, 0.33);
    shrub.rotation.y = rand() * tau;
  }
  return breeze;
}
function boulevard(scene, world) {
  const stone = 0xe7d7bb,
    iron = 0x2d3b39;
  const glass = new T.MeshStandardMaterial({
    color: 0x273945,
    metalness: 0.63,
    roughness: 0.16,
    envMapIntensity: 2,
  });
  const gold = new T.MeshBasicMaterial({ color: new T.Color(3, 1.48, 0.5) });
  const shopNames = [
    "SALT & LIME",
    "MIRAMAR",
    "PALM SOCIAL",
    "OCEAN GRILL",
    "HAVANA",
    "ISLA SUR",
    "SUNDOWN",
  ];
  for (let i = 0; i < shopNames.length; i++) {
    const facade = group(world, 9.3, 0, -1 - (i === 6 ? -1 : i) * 11.9);
    facade.rotation.y = -Math.PI / 2;
    const floors = [4, 6, 3, 7, 4, 5, 5][i],
      h = floors * 3.1 + 4;
    const color = [0xe9a380, 0x90bfb8, 0xdda79c, 0xeee4cc][i % 4];
    box(facade, color, 0, h * 0.5, -4.5, 11.86, h, 9);
    // Break up the blank end walls facing down the promenade.
    for (const s of [-1, 1]) {
      for (let k = 0; k < floors; k++) {
        const y = 5.56 + k * 3.1;
        for (let j = 0; j < 3; j++) {
          const z = -1.52 - 2.85 * j;
          box(facade, 0x514842, s * 5.94, y, z, 0.08, 2.38, 1.9);
          box(
            facade,
            (i + j * 3 + k * 5) % 9 === 0 ? 0xffbe78 : 0x344354,
            s * 6,
            y,
            z,
            0.06,
            2.17,
            1.72,
          );
          box(facade, stone, s * 6.06, y, z, 0.12, 2.21, 0.06);
          box(facade, stone, s * 6.08, y - 1.18, z, 0.36, 0.15, 2.1);
        }
      }
    }
    box(facade, 0x352a25, 0, 1.9, 0.05, 11.65, 3.8, 0.14);
    box(facade, glass, 0, 1.62, 0.14, 11.62, 3.09, 0.05);
    for (let k = 0; k < 11; k++)
      box(facade, iron, -5.75 + k * 1.15, 1.62, 0.2, 0.05, 3.09, 0.1);
    for (let k = 0; k < floors; k++) {
      const y = 4 + k * 3.1;
      box(facade, stone, 0, y, 0.75, 12, 0.23, 1.98);
      box(facade, 0x89796c, 0, y - 0.14, 0.75, 11.9, 0.07, 1.91);
      box(facade, glass, 0, y + 1.54, 0.07, 11.52, 2.77, 0.04);
      for (let j = 0; j < 5; j++) {
        box(facade, stone, j * 2.84 - 5.68, y + 1.53, 0.3, 0.28, 3.06, 0.9);
        box(facade, iron, j * 2.84 - 5.68, y + 0.59, 1.68, 0.04, 1.06, 0.04);
      }
      for (const dy of [0.31, 0.59, 0.9, 1.1])
        box(facade, iron, 0, y + dy, 1.68, 11.67, 0.028, 0.03);
    }
    box(facade, stone, 0, h, 0.28, 12, 0.36, 0.95);
    box(facade, stone, 0, h + 0.5, 0.2, 11.7, 0.1, 0.79);
    for (let j = 0; j < 3; j++) {
      const x = j * 3.86 - 3.86;
      box(facade, stone, x - 1.92, 1.94, 0.37, 0.31, 3.86, 0.91);
      box(facade, iron, x, 2.96, 1.22, 3.58, 0.08, 2.23).rotation.x = 0.22;
      box(facade, i % 2 ? 0xa94435 : 0x195954, x, 2.67, 2.27, 3.6, 0.27, 0.12);
      for (const dx of [-1.25, 0, 1.25])
        oval(facade, gold, x + dx, 2.72, 1.72, 0.067);
    }
    for (let j = 0; j < 3; j++) {
      const stall = group(facade, -3.86 + 3.86 * j, 0.04, 0.32);
      box(stall, 0x243b3d, 0, 1.56, 0, 3.54, 2.77, 0.07);
      for (let k = 0; k < 6; k++) {
        const window = group(stall, 0.58 * k - 1.42, 0, 0.057);
        const hue = [0x554039, 0x865533, 0x4c4946, 0x282e2d][(j + k + i) % 4];
        box(window, hue, 0, 1.71, 0, 0.52, 1.93, 0.026);
        box(window, 0xf6bc7e, 0, 2.6, 0.03, 0.45, 0.06, 0.02);
        box(window, 0x211f20, 0, 1.5, 0.03, 0.56, 0.052, 0.04);
        box(window, 0xb98553, 0, 0.86, 0.04, 0.41, 0.38, 0.07);
      }
      for (const dx of [-1.57, 1.57]) {
        const table = group(stall, dx, 0.027, 1.2);
        tube(table, 0x553928, 0, 0.77, 0, 0.38, 0.38, 0.042);
        tube(table, iron, 0, 0.39, 0, 0.034, 0.045, 0.78);
        tube(table, iron, 0, 0.02, 0, 0.19, 0.27, 0.04);
      }
    }
    const blade = group(facade, 4.74, 4.18, 1.36);
    blade.rotation.y = Math.PI / 2;
    box(blade, iron, 0, 0, 0, 3.54, 0.85, 0.19);
    box(blade, 0xad8756, 0, 0, 0.105, 3.42, 0.755, 0.035);
    box(blade, 0x142c31, 0, 0, 0.132, 3.37, 0.7, 0.027);
    sign(blade, shopNames[i], "#ffe7b0", null, 0, 0, 0.15, 3.08, 0.46);
  }
  box(world, stone, 6.98, 0.17, -24, 1.15, 0.42, 69);
  box(world, 0x483a2d, 6.99, 0.39, -24, 0.96, 0.04, 69);
  for (let j = 0; j < 19; j++) {
    const z = 5 - j * 3.5;
    box(world, 0xc0ad8e, 6.18, 0.012, z, 0.16, 0.026, 3.47);
    box(world, 0xb49772, dockEdge + 0.075, 0.012, z, 0.15, 0.023, 3.49);
    if (j % 2 === 0)
      tube(world, 0x60432d, dockEdge - 0.13, -0.41, z, 0.103, 0.119, 1.08);
  }
  for (let j = 0; j < 6; j++) {
    const lamp = group(world, 5.93, 0, -2.42 - j * 10);
    tube(lamp, iron, 0, 2.06, 0, 0.056, 0.091, 4.16);
    tube(lamp, iron, 0, 0.36, 0, 0.114, 0.187, 0.74);
    tube(lamp, iron, 0, 4.19, 0, 0.28, 0.09, 0.26);
    tube(lamp, gold, 0, 4.46, 0, 0.315, 0.261, 0.31);
    tube(lamp, iron, 0, 4.69, 0, 0.055, 0.41, 0.19);
    oval(lamp, iron, 0, 4.83, 0, 0.054, 0.126, 0.054);
  }
  for (let i = 0; i < 11; i++) {
    const x = i * 7 - 44;
    if (x < 3) continue;
    box(world, 0xf5c6a5, x, 1.32, -57, 8, 3.62, 6);
    box(world, 0x925941, x, 3.37, -57, 8.2, 0.53, 6.4);
    for (let j = 0; j < 4; j++)
      box(world, 0x464042, x - 2.7 + j * 1.64, 1.42, -53.9, 1.34, 2.4, 0.15);
  }
  const skyline = group(world);
  // A second waterfront beyond the marina, and a city block behind spawn.
  for (const z of [-112, 30]) {
    const facing = z > 0 ? -1 : 1;
    for (let i = 0; i < 14; i++) {
      const x = -45 + i * 7.6;
      const tower = group(skyline, x, -1, z - facing * rand() * 6);
      if (z > 0) tower.rotation.y = Math.PI;
      const h =
        z < 0 && Math.abs(x) < 21
          ? 3 + rand() * 5
          : 7 + rand() * (z > 0 ? 14 : 23);
      const stone = [0xd4b89c, 0xa7babd, 0xc0ad9d, 0xf5cdb1][i % 4];
      box(tower, stone, 0, h / 2, 0, 7.3, h, 6.6);
      box(tower, 0xad9986, 0.8, h + 0.47, 0, 4, 0.94, 4.2);
      for (let y = 2; y < h - 1; y += 2.72) {
        box(tower, 0x596572, 0, y, 3.35, 6.87, 1.98, 0.16);
        box(tower, stone, 0, y - 0.96, 3.42, 7.29, 0.22, 0.52);
        if ((i + Math.floor(y)) % 3 === 0)
          box(tower, 0xf4ac69, 1.5, y, 3.46, 1.78, 1.62, 0.08);
      }
      for (const x of [-2.49, -0.48, 1.55])
        box(tower, stone, x, h / 2, 3.52, 0.17, h, 0.21);
    }
  }
  box(world, stone, 1.3, -0.17, 18, 10, 0.33, 11);
  for (const end of [-1, 1]) {
    const pier = group(world, 1.34, 0, end === 1 ? 11 : -51);
    if (end === 1) pier.rotation.y = Math.PI;
    for (const x of [-4.26, 4.26]) {
      box(pier, stone, x, 2.4, 0, 0.62, 4.8, 0.66);
      box(pier, iron, x, 1, 0, 0.68, 2, 0.73);
      oval(pier, gold, x, 5.15, 0, 0.26);
    }
    box(pier, iron, 0, 4.1, 0, 9.95, 1.25, 0.4);
    for (const y of [3.56, 4.64])
      box(pier, 0xe89b62, 0, y, 0.23, 9.95, 0.055, 0.05);
    sign(
      pier,
      "BAY CITY   •   MARINA",
      "#ffdcb0",
      null,
      0,
      4.14,
      0.24,
      6.86,
      0.87,
    );
  }
  for (let i = 0; i < 7; i++) {
    const sailboat = group(world, -5.7 - i * 1.06, seaLevel, -31 - rand() * 21);
    sailboat.rotation.y = rand() * 2;
    tube(sailboat, 0xf4eee4, 0, 0.34, 0, 1.23, 0.7, 0.84, 14).scale.z = 3.46;
    box(sailboat, 0xdedacc, 0, 0.92, 0, 1.84, 0.44, 3.6);
    box(sailboat, 0x28383d, 0, 1.27, 0, 1.58, 0.36, 2.84);
    box(sailboat, 0xfef5e8, 0, 1.49, 0, 1.76, 0.12, 3);
    rod(sailboat, 0xafaba2, [0, 1, 0], [0, 10 + i * 0.21, 0], 0.047);
    for (const sign of [-1, 1])
      rod(sailboat, iron, [0, 0.82, sign * 3.48], [0, 9 + i * 0.21, 0], 0.012);
  }
  for (let i = 0; i < 32; i++) {
    const x = (i % 16) * 7 - 48,
      z = -74 - rand() * 25 - Math.floor(i / 16) * 15;
    if (x < 7 && x > -39) continue;
    const floors = Math.floor(3 + rand() * 8),
      w = 4.2 + rand() * 5.6,
      h = floors * 2.26;
    const tower = group(skyline, x, -1, z);
    tower.rotation.y = rand() * 0.6 - 0.3;
    const wall = [0xbea796, 0xecc8a5, 0xcfd6d3, 0x98afb6][i % 4];
    box(tower, wall, 0, h / 2, 0, w, h, 7);
    box(tower, 0x958c81, 0, h + 0.68, 0, w * 0.5, 1.36, 4);
    for (let k = 0; k < floors; k++) {
      const y = k * 2.26 + 1.14;
      box(
        tower,
        [0x325062, 0x637275, 0x574c49][k % 3],
        0,
        y,
        3.53,
        w * 0.96,
        1.87,
        0.1,
      );
      box(tower, wall, 0, y - 0.95, 3.71, w + 0.2, 0.21, 1.83);
      if (rand() > 0.45)
        box(tower, 0xffd18c, rand() * w * 0.49, y, 3.61, 0.91, 1.76, 0.08);
    }
    for (let b = 0; b < 5; b++)
      box(tower, wall, b * w * 0.238 - w * 0.48, h / 2, 3.61, 0.17, h, 0.23);
    if (i % 3 === 0) rod(tower, iron, [0, h, 0], [0, h + 4, 0], 0.07);
  }
}
function beachClub(world) {
  for (let i = 0; i < 15; i++) {
    const umbrella = group(world, -14.9 - rand() * 8, -0.31, 1 - i * 3.75);
    tube(umbrella, 0xc59c71, 0, 1.25, 0, 0.026, 0.032, 2.55);
    const color = [0x087d78, 0xc34f36, 0xe5a137][i % 3];
    for (let j = 0; j < 12; j++) {
      const section = new T.CylinderGeometry(
        0.026,
        1.38,
        0.56,
        1,
        1,
        true,
        (j * tau) / 12,
        tau / 12,
      );
      mesh(umbrella, section, j % 2 ? 0xf8e8d1 : color, 0, 2.15, 0);
      const a = ((j + 0.5) * tau) / 12;
      box(
        umbrella,
        j % 2 ? 0xf8e8d1 : color,
        Math.sin(a) * 1.33,
        1.79,
        Math.cos(a) * 1.33,
        0.719,
        0.17,
        0.025,
      ).rotation.y = a;
    }
    for (const s of [-1, 1]) {
      box(umbrella, 0xead8b8, 0.58 * s, 0.28, 0, 0.58, 0.087, 1.86);
      box(
        umbrella,
        0xf0dfcb,
        0.58 * s,
        0.47,
        -0.66,
        0.58,
        0.078,
        0.69,
      ).rotation.x = 0.54;
    }
  }
}
