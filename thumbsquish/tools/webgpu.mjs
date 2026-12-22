// Runs the page's real WebGPU path where the browser cannot present a WebGPU canvas (headless software Vulkan): the canvas's
// texture is swapped for an ordinary one, which is read back. node tools/webgpu.mjs out.png "query" size
import { chromium } from "/home/user/bubble-trouble/node_modules/playwright/index.mjs";
import { writeFileSync } from "node:fs";
const [out, q = "", size = "640"] = process.argv.slice(2), n = +size;
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--use-webgpu-adapter=swiftshader"] });
const p = await b.newPage({ viewport: { width: n, height: n } }); p.on("console", (m) => console.log(m.type(), m.text().slice(0, 1500))); p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.addInitScript(() => {
	const P = GPUCanvasContext.prototype; let cfg, tex, key;
	P.configure = function (c) { cfg = c; tex = null; }; P.unconfigure = function () {};
	P.getCurrentTexture = function () { const k = this.canvas.width + "x" + this.canvas.height; if (!tex || k !== key) { key = k; tex = cfg.device.createTexture({ size: [this.canvas.width, this.canvas.height], format: cfg.format, usage: 17 }); } return tex; };
	window.__read = async () => { const d = cfg.device, w = tex.width, h = tex.height, bpr = Math.ceil((w * 4) / 256) * 256, buf = d.createBuffer({ size: bpr * h, usage: 9 }), e = d.createCommandEncoder(); e.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: bpr }, [w, h]); d.queue.submit([e.finish()]); await buf.mapAsync(1); const a = new Uint8Array(buf.getMappedRange()), c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), im = x.createImageData(w, h), sw = cfg.format.startsWith("bgra"); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = j * bpr + i * 4, o = (j * w + i) * 4; im.data[o] = a[s + (sw ? 2 : 0)]; im.data[o + 1] = a[s + 1]; im.data[o + 2] = a[s + (sw ? 0 : 2)]; im.data[o + 3] = 255; } x.putImageData(im, 0, 0); return c.toDataURL("image/png").split(",")[1]; };
});
const t = Date.now(); await p.goto("file:///home/user/thumbsquish/dist/index.html?still=1&" + q); await p.waitForFunction(() => window.__ready, null, { timeout: 100000 });
console.log(p.url().split("?")[1], JSON.stringify(await p.evaluate(() => window.__ready)), Date.now() - t, "ms"); const d = await p.evaluate(() => window.__read()); writeFileSync(out, Buffer.from(d, "base64")); await b.close();
