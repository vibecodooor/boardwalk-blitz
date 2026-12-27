import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { simplify, prune, meshopt, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const cache = process.argv[2] || "node_modules/.cache/boardwalk";
await mkdir(cache, { recursive: true });
await mkdir("assets", { recursive: true });
async function source(file, url) {
  const path = join(cache, file);
  try {
    return await readFile(path);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const response = await fetch(url);
  if (!response.ok) throw Error(url + " " + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(path, bytes);
  return bytes;
}
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
import { cast } from "./cast.js";
const models = {
  ...Object.fromEntries(cast.slice(6).map(([name]) => [name, [0.062, 768]])),
  "man-in-t-shirt": [0.26, 2048],
  "female-athlete": [0.085, 1024],
  woman: [0.08, 1024],
  man: [0.08, 1024],
  "man-base-character": [0.08, 1024],
  "woman-in-sweater": [0.07, 1024],
  "park-bench": [1, 512],
  "lifeguard-tower": [1, 1024],
  bicycle: [1, 512],
};
for (const [name, [ratio, size]] of Object.entries(models)) {
  const slug = ratio < 1 ? name + "-rigged" : name;
  const url =
    "https://grab3d.com/dl/" +
    slug +
    "/" +
    slug +
    (name === "bicycle" ? "-light" : "") +
    ".glb";
  const doc = await io.readBinary(await source(name + ".glb", url));
  const root = doc.getRoot();
  for (const a of root.listAnimations())
    if (a.getName() !== "walk") a.dispose();
  for (const m of root.listMaterials()) {
    m.setDoubleSided(false);
    if (size < 2048)
      m.setMetallicRoughnessTexture(null)
        .setRoughnessFactor(0.82)
        .setMetallicFactor(0);
  }
  await doc.transform(prune());
  if (ratio < 1)
    await doc.transform(
      weld(),
      simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.009 }),
    );
  for (const t of root.listTextures()) {
    const color = root
      .listMaterials()
      .some((m) => m.getBaseColorTexture() === t);
    const max = color ? size : size / 2;
    const jpeg = await sharp(t.getImage())
      .resize(max, max, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: color ? 88 : 82 })
      .toBuffer();
    t.setImage(jpeg).setMimeType("image/jpeg");
  }
  await doc.transform(
    meshopt({ encoder: MeshoptEncoder, level: "medium", quantizePosition: 15 }),
  );
  await io.write("assets/" + name + ".glb", doc);
  console.log(
    name,
    root
      .listMeshes()[0]
      .listPrimitives()[0]
      .getAttribute("POSITION")
      .getCount(),
  );
}
const ph = "https://dl.polyhaven.org/file/ph-assets/";
for (const [name, key] of Object.entries({
  brown_planks_04: "deck",
  palm_tree_bark: "bark",
  damp_beach_sand: "sand",
  concrete_pavement_02: "concrete",
})) {
  for (const channel of ["diff", "nor_gl", "arm"]) {
    const file = name + "_" + channel;
    const bytes = await source(
      file + ".jpg",
      ph + "Textures/jpg/1k/" + name + "/" + file + "_1k.jpg",
    );
    await sharp(bytes)
      .resize(key === "deck" ? 1024 : 512)
      .jpeg({ quality: 88 })
      .toFile("assets/" + key + "-" + channel + ".jpg");
  }
}
const sky = await source(
  "sky-full.jpg",
  ph + "HDRIs/extra/Tonemapped%20JPG/kloppenheim_06_puresky.jpg",
);
await sharp(sky).resize(4096).jpeg({ quality: 92 }).toFile("assets/sky.jpg");
