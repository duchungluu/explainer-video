#!/usr/bin/env node
// Mark an episode written by an agent as made (after its readcheck passes), so render/upload pick it up.
//   node shorts/factory/mark-made.mjs <id>
import fs from "node:fs";
import path from "node:path";
import { REPO, episodeDir, getQuestion, updateQuestion, run, rel } from "./lib.mjs";

const q = getQuestion(process.argv[2]);
const dir = episodeDir(q);
for (const f of ["narration.txt", "words.js", "index.html", "meta.json"]) {
  if (!fs.existsSync(path.join(dir, f))) throw new Error(`${q.id} is missing ${f}`);
}
run(process.execPath, [path.join(REPO, "core/render/readcheck.mjs"), rel(path.join(dir, "index.html")), "--aspect", "both"], { stdio: "pipe" });
updateQuestion(q.id, { status: "made", folder: rel(dir) });
console.log(`made: ${q.id}`);
