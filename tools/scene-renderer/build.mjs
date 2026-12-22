// Bundles the scene renderer with esbuild into .scene-build/ (used by `make scenes`).
import { build } from "esbuild";

const common = { bundle: true, logLevel: "warning", legalComments: "none" };

await build({
  ...common,
  entryPoints: ["tools/scene-renderer/page.ts"],
  outfile: ".scene-build/page.js",
  format: "iife",
  platform: "browser",
  target: "chrome120",
});
for (const name of ["render", "encode"]) {
  await build({
    ...common,
    entryPoints: [`tools/scene-renderer/${name}.ts`],
    outfile: `.scene-build/${name}.mjs`,
    format: "esm",
    platform: "node",
    target: "node22",
    packages: "external",
  });
}
