#!/usr/bin/env node
// The batch runner: take the next question(s) from the bank and make → render → upload each one.
//   node shorts/factory/next.mjs [--count 1] [--privacy public|unlisted|private] [--id <id>] [--no-upload]
// Picks the category with the fewest finished episodes first so the channel mixes topics.
// Stops at the first failure (the question stays in its last good status, so a re-run resumes it).
import { arg, has, loadBank, pickNext, run, REPO } from "./lib.mjs";
import path from "node:path";

const count = Number(arg("--count", "1"));
const privacy = arg("--privacy", "private");
const node = process.execPath;
const step = (script, ...a) => run(node, [path.join(REPO, "shorts/factory", script), ...a]);

for (let k = 0; k < count; k++) {
  const bank = loadBank();
  const q = arg("--id") ? bank.questions.find((x) => x.id === arg("--id")) : resumeOrNext(bank);
  if (!q) { console.log("bank is empty - nothing left to make"); break; }
  console.log(`\n=== [${k + 1}/${count}] ${q.id}: ${q.question} (status: ${q.status}) ===`);
  if (q.status === "todo") step("make.mjs", q.id);
  if (["todo", "made"].includes(q.status) || !q.video) step("render.mjs", q.id);
  if (!has("--no-upload")) step("upload.mjs", q.id, "--privacy", privacy);
  if (arg("--id")) break;
}

// Finish a half-done episode before starting a new one.
function resumeOrNext(bank) {
  return bank.questions.find((q) => q.status === "made" || (q.status === "rendered" && !has("--no-upload"))) || pickNext(bank);
}
