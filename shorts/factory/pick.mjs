#!/usr/bin/env node
// Reserve the next N questions (rotating categories) and create their episode folders with episode.json.
// Prints one line per episode: <id>\t<question>\t<age>\t<gist>. Used by the daily run to hand work to agents.
//   node shorts/factory/pick.mjs [--count 6]
import fs from "node:fs";
import path from "node:path";
import { arg, loadBank, saveBank, pickNext, episodeDir, rel } from "./lib.mjs";

const count = Number(arg("--count", "6"));
const bank = loadBank();
const picked = [];
for (let i = 0; i < count; i++) {
  const q = pickNext(bank);
  if (!q) break;
  q.status = "picked"; // so pickNext moves on to other categories
  picked.push(q);
}
for (const q of picked) {
  q.status = "todo";
  const dir = episodeDir(q);
  fs.mkdirSync(path.join(dir, "out"), { recursive: true });
  fs.writeFileSync(path.join(dir, "episode.json"), JSON.stringify({ id: q.id, question: q.question, gist: q.gist, age: q.age, category: q.category }, null, 2) + "\n");
  console.log([q.id, q.question, q.age, q.gist, rel(dir)].join("\t"));
}
saveBank(bank); // statuses restored to todo; nothing else changes
