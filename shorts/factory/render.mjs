#!/usr/bin/env node
// Render an episode to a 1080x1920 Short (voice re-synthesised with the pinned voice/rate, mixed to -14 LUFS).
//   node shorts/factory/render.mjs <id> [--aspect 9:16|16:9]
import fs from "node:fs";
import path from "node:path";
import { REPO, arg, episodeDir, getQuestion, updateQuestion, run, rel } from "./lib.mjs";

const q = getQuestion(process.argv[2]);
const dir = episodeDir(q);
const aspect = arg("--aspect", "9:16");
const out = path.join(dir, "out", `${q.id}-${aspect.replace(":", "x")}.mp4`);
run(process.execPath, [path.join(REPO, "core/render/readcheck.mjs"), rel(path.join(dir, "index.html")), "--aspect", "both"]);
run(process.execPath, [path.join(REPO, "core/build-film.mjs"), rel(path.join(dir, "index.html")), "--aspect", aspect, "--fps", "30",
  "--out", rel(out), "--poster", rel(path.join(dir, "out", "poster.webp"))]);
if (!fs.existsSync(out)) throw new Error("render produced no file");
if (aspect === "9:16") updateQuestion(q.id, { status: q.status === "published" ? "published" : "rendered", video: rel(out) });
console.log(`rendered: ${rel(out)} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`);
