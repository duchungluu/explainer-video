#!/usr/bin/env node
// Reserve the next N questions (rotating categories) and create their episode folders with episode.json.
// Prints one line per episode: <id>\t<question>\t<age>\t<gist>. Used by the daily run to hand work to agents.
//   node shorts/factory/pick.mjs [--count 6]          DW_LANG=vi … [--id <id>] reserves translations instead
import fs from "node:fs";
import path from "node:path";
import { REPO, LANG, PROFILE, arg, loadBank, saveBank, pickNext, episodeDir, rel, view } from "./lib.mjs";
import { hookFor } from "./hooks.mjs";

const count = Number(arg("--count", "6"));
const bank = loadBank();

// Non-English tracks translate finished English episodes (same visuals, new narration/labels/metadata),
// oldest published first. Prints <id>\t<question>\t<age>\t<english folder>\t<episode folder>.
if (LANG !== "en") {
  const rank = { published: 0, rendered: 1, made: 2 };
  const todo = bank.questions.map(view)
    // only kit-based episodes (the hand-built pilot shorts/why-earth-round has its own font/loop code)
    .filter((q) => q.status === "todo" && q.en.status in rank && q.en.folder && (!arg("--id") || q.id === arg("--id")))
    .filter((q) => { try { return fs.readFileSync(path.join(REPO, q.en.folder, "index.html"), "utf8").includes("/shorts/_kit/kidkit.js"); } catch { return false; } })
    .sort((a, b) => rank[a.en.status] - rank[b.en.status] || String(a.updated).localeCompare(String(b.updated)) || a.n - b.n)
    .slice(0, count);
  for (const q of todo) {
    const dir = episodeDir(q);
    fs.mkdirSync(path.join(dir, "out"), { recursive: true });
    const src = (() => { try { return JSON.parse(fs.readFileSync(path.join(REPO, q.en.folder, "episode.json"), "utf8")); } catch { return {}; } })();
    fs.writeFileSync(path.join(dir, "episode.json"), JSON.stringify({
      id: q.id, lang: LANG, source: q.en.folder, sourceVideoId: q.en.videoId || null,
      question: q.question, gist: q.gist, age: q.age, category: q.category, hook: src.hook || null,
      voice: PROFILE.voice, rate: PROFILE.rate,
    }, null, 2) + "\n");
    console.log([q.id, q.question, q.age, q.en.folder, rel(dir)].join("\t"));
  }
  process.exit(0);
}
const picked = [];
const made = bank.questions.filter((q) => q.status !== "todo").length; // running episode count → hook rotation
// --ns 1,2,52 reserves those exact question numbers (in that order) instead of rotating categories.
const ns = arg("--ns") ? arg("--ns").split(",").map(Number) : null;
for (let i = 0; i < (ns ? ns.length : count); i++) {
  const q = ns ? bank.questions.find((x) => x.n === ns[i] && x.status === "todo") : pickNext(bank);
  if (ns && !q) { console.error(`skip n=${ns[i]}: not todo`); continue; }
  if (!q) break;
  q.status = "picked"; // so pickNext moves on to other categories
  picked.push(q);
}
for (const [i, q] of picked.entries()) {
  q.status = "todo";
  const dir = episodeDir(q);
  fs.mkdirSync(path.join(dir, "out"), { recursive: true });
  fs.writeFileSync(path.join(dir, "episode.json"), JSON.stringify({ id: q.id, question: q.question, gist: q.gist, age: q.age, category: q.category, hook: hookFor(made + i), ...(q.note ? { safety: q.note } : {}) }, null, 2) + "\n");
  console.log([q.id, q.question, q.age, q.gist, rel(dir)].join("\t"));
}
saveBank(bank); // statuses restored to todo; nothing else changes
