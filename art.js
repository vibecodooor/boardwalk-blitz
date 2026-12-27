import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const tau = Math.PI * 2;
export function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  parent.add(node);
  node.position.set(x, y, z);
  return node;
}
const materials = new Map();
export function mesh(parent, geo, color, x, y, z) {
  if (!color.isMaterial && !materials.has(color))
    materials.set(color, new T.MeshLambertMaterial({ color }));
  const obj = new T.Mesh(geo, color.isMaterial ? color : materials.get(color));
  obj.position.set(x, y, z);
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
const cube = new T.BoxGeometry(),
  globe = new T.SphereGeometry(1, 12, 9);
export function box(parent, color, x, y, z, w, h, d) {
  const obj = mesh(parent, cube, color, x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}
export function oval(parent, color, x, y, z, w, h = w, d = w) {
  const obj = mesh(parent, globe, color, x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}
export function tube(parent, color, x, y, z, top, bottom, h, n = 12) {
  return mesh(
    parent,
    new T.CylinderGeometry(top, bottom, h, n),
    color,
    x,
    y,
    z,
  );
}
export function rod(parent, color, a, b, r, end = r, n = 8) {
  const p = new T.Vector3(...a),
    q = new T.Vector3(...b),
    mid = p.clone().lerp(q, 0.5);
  const obj = tube(parent, color, ...mid.toArray(), end, r, p.distanceTo(q), n);
  obj.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    q.sub(p).normalize(),
  );
  return obj;
}
export function paint(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function sign(parent, words, color, bg, x, y, z, w, h, angle = 0) {
  const tex = paint(768, 192, (c, width, height) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, width, height);
    }
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "italic 158px Anton, sans-serif";
    c.fillText(words, width / 2, height * 0.54, width * 0.93);
  });
  const obj = mesh(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    x,
    y,
    z,
  );
  obj.rotation.y = angle;
  obj.castShadow = false;
  return obj;
}
export function batch(root) {
  root.updateMatrixWorld(true);
  const parts = [],
    remove = [];
  const visit = (obj) => {
    if (!obj.isMesh || obj.material.map || !obj.material.isMeshLambertMaterial)
      return;
    const geo = obj.geometry.index
      ? obj.geometry.toNonIndexed()
      : obj.geometry.clone();
    geo.applyMatrix4(obj.matrixWorld);
    geo.deleteAttribute("uv");
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      obj.material.color.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
    remove.push(obj);
  };
  root.traverse(visit);
  for (const obj of remove) obj.removeFromParent();
  mesh(
    root,
    mergeGeometries(parts),
    new T.MeshLambertMaterial({ vertexColors: true }),
    0,
    0,
    0,
  );
}
