// Runs the page as a visitor would and reports what happens: node tools/live.mjs out-prefix "query" [gpu] [WxH] [touch]
import { chromium } from "/home/user/bubble-trouble/node_modules/playwright/index.mjs";
import { pathToFileURL } from "node:url";
const [out, q = "", gpu, wh = "700x700", touch] = process.argv.slice(2), [width, height] = wh.split("x").map(Number);
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", ...(gpu === "gpu" ? ["--enable-unsafe-webgpu", "--use-webgpu-adapter=swiftshader", "--enable-features=Vulkan"] : [])];
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args }), c = await b.newContext({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: touch ? 2 : 1, reducedMotion: q.includes("reduce") ? "reduce" : "no-preference" }), p = await c.newPage();
const net = []; p.on("request", (r) => { if (!/^(file|data|blob):/.test(r.url())) net.push(r.url()); });
p.on("console", (m) => { const t = m.text(); if (!/ReadPixels/.test(t)) console.log(m.type(), t.slice(0, 700)); }); p.on("pageerror", (e) => console.log("pageerror", e.message));
const t0 = Date.now(); await p.goto(pathToFileURL("/home/user/thumbsquish/dist/index.html").href + "?" + q); await p.waitForFunction(() => window.__ready, null, { timeout: 110000 }); console.log("ready", Date.now() - t0, "ms");
const st = () => p.evaluate(() => { const { live: l, st: s, info } = window.__live; return { t: +s.t.toFixed(2), play: s.play, twos: s.twos, spin: s.spin, yaw: +s.yaw.toFixed(2), pitch: +s.pitch.toFixed(2), poke: +l.poke.toFixed(3), look: +l.look.toFixed(2), fright: +l.fright.toFixed(2), ...info() }; });
await p.waitForTimeout(3000); console.log("run", JSON.stringify(await st()));
await p.mouse.move(width * 0.85, height * 0.2); await p.waitForTimeout(1500); console.log("look", JSON.stringify(await st())); await p.screenshot({ path: out + "-look.png" });
await p.mouse.move(width * 0.5, height * 0.72); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150); console.log("poke", JSON.stringify(await st())); await p.screenshot({ path: out + "-poke.png" });
await p.mouse.down(); await p.mouse.move(width * 0.7, height * 0.8, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400); console.log("drag", JSON.stringify(await st()));
await p.keyboard.press("t"); await p.keyboard.press("s"); await p.keyboard.press(" "); await p.waitForTimeout(500); console.log("keys", JSON.stringify(await st()));
for (const id of ["play", "twos", "spin"]) await p.click("#" + id); await p.waitForTimeout(300); console.log("buttons", JSON.stringify(await st()), await p.evaluate(() => [...document.querySelectorAll("button")].map((e) => e.textContent + ":" + e.getAttribute("aria-pressed") + ":" + Math.round(e.getBoundingClientRect().height)).join(" ")));
await p.screenshot({ path: out + "-end.png" }); console.log("network", net.length); await b.close();
