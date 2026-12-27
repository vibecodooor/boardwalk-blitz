import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const assets = {};
export async function loadAssets() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const textureLoader = new T.TextureLoader();
  const element = document.getElementById("pack");
  const files = JSON.parse(element.textContent);
  element.remove();
  await Promise.all(
    Object.entries(files).map(async ([name, data]) => {
      const key = name.split(".")[0];
      if (name.endsWith(".lod")) {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        assets[name] = new T.BufferAttribute(new Uint16Array(bytes.buffer), 1);
      } else if (name.endsWith(".glb")) {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        assets[key] = await loader.parseAsync(bytes.buffer, "");
      } else {
        const map = await textureLoader.loadAsync(
          "data:image/jpeg;base64," + data,
        );
        if (key.endsWith("-diff") || key === "sky")
          map.colorSpace = T.SRGBColorSpace;
        assets[key] = map;
      }
    }),
  );
}
export function surface(name, u, v, params = {}) {
  const maps = ["diff", "nor_gl", "arm"].map((channel) => {
    const texture = assets[name + "-" + channel].clone();
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(u, v);
    texture.anisotropy = 8;
    return texture;
  });
  return new T.MeshStandardMaterial({
    map: maps[0],
    normalMap: maps[1],
    aoMap: maps[2],
    roughnessMap: maps[2],
    ...params,
  });
}
