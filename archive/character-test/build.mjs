// One self-contained page: node build.mjs -> dist/index.html
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const r = await build({ entryPoints: ["src/main.js"], bundle: true, minify: true, format: "esm", target: "es2022", write: false, loader: { ".bin": "binary" }, logLevel: "warning", legalComments: "none" });
const js = r.outputFiles[0].text.replaceAll("</script", "<\\/script");
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", readFileSync("src/index.html", "utf8").replace("<!--SCRIPT-->", () => `<script type="module">${js}</script>`));
console.log(`dist/index.html ${(readFileSync("dist/index.html").length / 1024).toFixed(0)} KB`);
