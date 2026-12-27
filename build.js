import { build } from "esbuild";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier, MeshoptDecoder } from "meshoptimizer";
import {
  readFileSync as read,
  writeFileSync,
  mkdirSync,
  readdirSync,
} from "node:fs";

const bundle = await build({
  entryPoints: ["game.js"],
  loader: { ".wav": "binary" },
  bundle: true,
  minify: true,
  write: false,
  legalComments: "inline",
});
const licenses =
  ["three", "@fontsource/anton", "@fontsource/barlow-condensed"]
    .map((name) => read("node_modules/" + name + "/LICENSE", "utf8"))
    .join("\n") + read("node_modules/meshoptimizer/LICENSE.md", "utf8");
const files = Object.fromEntries(
  readdirSync("assets")
    .sort()
    .map((name) => [name, read("assets/" + name, "base64")]),
);
// Reuse the full rig, weights, textures and vertex buffers at every distance.
// Only triangle indices differ. No mesh simplification runs on the phone.
await Promise.all([MeshoptSimplifier.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
for (const name of Object.keys(files)) {
  if (!name.endsWith(".glb") || name === "man-in-t-shirt.glb") continue;
  const root = (
    await io.readBinary(Buffer.from(files[name], "base64"))
  ).getRoot();
  if (!root.listSkins().length) continue;
  const prim = root.listMeshes()[0].listPrimitives()[0],
    pos = prim.getAttribute("POSITION");
  if (pos.getCount() > 65535)
    throw new Error(name + " needs 32-bit LOD indices");
  const vertices = Float32Array.from(pos.getArray());
  const uv = prim.getAttribute("TEXCOORD_0");
  const texcoords = new Float32Array(pos.getCount() * 2),
    pair = [];
  for (let i = 0; i < pos.getCount(); i++)
    texcoords.set(uv.getElement(i, pair), i * 2);
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(prim.getIndices().getArray()),
    vertices,
    3,
    texcoords,
    2,
    [0.24, 0.24],
    null,
    15000,
    0.013,
    ["Prune", "Permissive"],
  );
  const data = Uint16Array.from(indices);
  files[name.replace(".glb", ".lod")] = Buffer.from(data.buffer).toString(
    "base64",
  );
}
const html = read("index.html", "utf8")
  .replace(/FONT\((.*?)\)/g, (_, name) =>
    read("node_modules/@fontsource/" + name + ".woff2", "base64"),
  )
  .replace(
    "<!--game-->",
    () =>
      '<script id="pack" type="application/json">' +
      JSON.stringify(files) +
      "</script><script>" +
      bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") +
      "</script>",
  );
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/Boardwalk Blitz.html",
  html + "\n<!--\n" + licenses + "\n-->",
);
