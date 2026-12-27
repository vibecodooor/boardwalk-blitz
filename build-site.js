import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const html = readFileSync("dist/Boardwalk Blitz.html", "utf8");
mkdirSync("dist/client", { recursive: true });
writeFileSync(
  "dist/client/index.html",
  html.replace('<html lang="en">', '<html lang="en" data-sprints>'),
);
await build({
  entryPoints: ["worker.js"],
  bundle: true,
  format: "esm",
  outfile: "dist/server/index.js",
});
