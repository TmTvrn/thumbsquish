// A contact sheet from one page load: node tools/sheet.mjs out.png cols cell '[{"t":0,"label":"x"},...]' "query" [gpu]
import { chromium } from "/home/user/bubble-trouble/node_modules/playwright/index.mjs";
import { pathToFileURL } from "node:url";
import { writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
const [out, cols, cell, list, q = "", gpu] = process.argv.slice(2), shots = JSON.parse(list), [w, h = w] = cell.split("x").map(Number);
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", ...(gpu ? ["--enable-unsafe-webgpu", "--use-webgpu-adapter=swiftshader", "--enable-features=Vulkan"] : [])];
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args }), p = await b.newPage({ viewport: { width: w, height: h } });
p.on("console", (m) => { const t = m.text(); if (!/ReadPixels|No available|not available/.test(t)) console.log(m.type(), t.slice(0, 900)); }); p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto(pathToFileURL("/home/user/thumbsquish/dist/index.html").href + "?still=1&" + q); await p.waitForFunction(() => window.__ready, null, { timeout: 110000 }); console.log(JSON.stringify(await p.evaluate(() => window.__ready)));
const dir = mkdtempSync("/tmp/claude-0/s/908408837463/scratchpad/sheet-"), files = [];
for (const [i, s] of shots.entries()) { await p.evaluate((o) => window.__shot(o), s); const f = `${dir}/${i}.png`; await p.screenshot({ path: f }); files.push([f, s.label || ""]); }
await b.close(); writeFileSync(dir + "/l.json", JSON.stringify(files));
execFileSync("python3", ["-c", `
import json,sys
from PIL import Image,ImageDraw,ImageFont
F=json.load(open(sys.argv[1]));c=int(sys.argv[2]);im=[Image.open(f).convert('RGB') for f,_ in F];w,h=im[0].size;r=(len(im)+c-1)//c
o=Image.new('RGB',(w*c,h*r),(128,128,128))
for i,(m,(f,l)) in enumerate(zip(im,F)):
  o.paste(m,(i%c*w,i//c*h))
  if l: ImageDraw.Draw(o).text((i%c*w+10,i//c*h+8),l,fill=(20,19,15),font=ImageFont.load_default(max(13,w//28)))
o.save(sys.argv[3])`, dir + "/l.json", cols, out]);
