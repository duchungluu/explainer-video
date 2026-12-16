#!/usr/bin/env node
// Contact sheets for eyeballing an episode without rendering video.
//   node shorts/factory/stills.mjs <id> [t1 t2 …]   → <episode>/out/sheet-9x16.png and sheet-16x9.png
import fs from "node:fs";
import path from "node:path";
import { REPO, episodeDir, getQuestion, python, run, rel } from "./lib.mjs";
import { startStaticServer, REPO_ROOT } from "../../core/render/server.mjs";
import { launchHeadlessBrowser, resolveTargetUrl } from "../../core/render/browser.mjs";

const q = getQuestion(process.argv[2]);
const dir = episodeDir(q);
const outDir = path.join(dir, "out", "stills");
fs.mkdirSync(outDir, { recursive: true });
let times = process.argv.slice(3).map(Number).filter((n) => !Number.isNaN(n));

const b = await launchHeadlessBrowser();
const r = resolveTargetUrl(path.join(dir, "index.html"), "", REPO_ROOT);
const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: r.extraMount });
try {
  for (const aspect of ["9:16", "16:9"]) {
    const [w, h] = aspect === "9:16" ? [1080, 1920] : [1920, 1080];
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${srv.baseUrl}${r.urlPath}?aspect=${aspect}&capture=1`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.READY === true, null, { timeout: 15000 });
    if (!times.length) {
      const dur = await page.evaluate(() => window.DUR);
      times = Array.from({ length: 10 }, (_, k) => +(0.6 + (k * (dur - 1.2)) / 9).toFixed(2));
    }
    const files = [];
    for (const t of times) {
      await page.evaluate((t) => window.seekTo(t), t);
      const f = path.join(outDir, `${aspect.replace(":", "x")}_${t.toFixed(2).padStart(6, "0")}.png`);
      await page.screenshot({ path: f });
      files.push(f);
    }
    await ctx.close();
    if (errors.length) console.log(`PAGE ERRORS (${aspect}):\n  ` + errors.join("\n  "));
    const sheet = path.join(dir, "out", `sheet-${aspect.replace(":", "x")}.png`);
    const tw = aspect === "9:16" ? 270 : 384, th = aspect === "9:16" ? 480 : 216;
    run(python(), ["-c", `
import sys
from PIL import Image, ImageDraw
fs=sys.argv[4:]; tw,th,cols=int(sys.argv[2]),int(sys.argv[3]),5
rows=(len(fs)+cols-1)//cols; S=Image.new('RGB',(tw*cols,(th+24)*rows),'black'); d=ImageDraw.Draw(S)
for i,f in enumerate(fs):
    x,y=(i%cols)*tw,(i//cols)*(th+24); S.paste(Image.open(f).resize((tw,th)),(x,y+24)); d.text((x+6,y+4),f.rsplit('_',1)[1][:-4]+'s',fill='white')
S.save(sys.argv[1])`, sheet, String(tw), String(th), ...files]);
    console.log(`sheet: ${rel(sheet)}  (times: ${times.join(", ")})`);
  }
} finally {
  await b.close();
  await srv.close();
}
