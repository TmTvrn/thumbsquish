// node tools/shot.mjs out.png "query" [size] [gpu]
import { chromium } from "/home/user/bubble-trouble/node_modules/playwright/index.mjs";
import { pathToFileURL } from "node:url";
const [out, q = "", size = "640", gpu] = process.argv.slice(2), [w, h = w] = size.split("x").map(Number);
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", ...(gpu ? ["--enable-unsafe-webgpu", "--use-webgpu-adapter=swiftshader", "--enable-features=Vulkan"] : [])];
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args }), p = await b.newPage({ viewport: { width: w, height: h } });
p.on("console", (m) => { if (m.type() !== "log" || m.text().startsWith("!")) console.log(m.type(), m.text().slice(0, 1500)); }); p.on("pageerror", (e) => console.log("pageerror", e.message, (e.stack || "").slice(0, 600)));
const t = Date.now(); await p.goto(pathToFileURL("/home/user/thumbsquish/dist/index.html").href + "?" + q);
await p.waitForFunction(() => window.__ready, null, { timeout: 110000 }).catch((e) => console.log("timeout")); console.log(JSON.stringify(await p.evaluate(() => window.__ready)), Date.now() - t + "ms");
await p.waitForTimeout(300); await p.screenshot({ path: out }); await b.close();
