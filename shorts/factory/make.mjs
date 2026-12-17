#!/usr/bin/env node
// Create one episode end-to-end with Claude Code in headless mode: script → voice → animation → QA → meta.json.
//   node shorts/factory/make.mjs <id> [--model opus] [--max-turns 120]
// Claude follows shorts/factory/EPISODE_PROMPT.md; the transcript goes to <episode>/out/make.log.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { FACTORY, REPO, loadBank, arg, episodeDir, getQuestion, updateQuestion, run, rel, env } from "./lib.mjs";
import { hookFor } from "./hooks.mjs";

const q = getQuestion(process.argv[2]);
const dir = episodeDir(q);
fs.mkdirSync(path.join(dir, "out"), { recursive: true });
const epFile = path.join(dir, "episode.json");
if (!fs.existsSync(epFile)) fs.writeFileSync(epFile, JSON.stringify({ id: q.id, question: q.question, gist: q.gist, age: q.age, category: q.category, hook: hookFor(loadBank().questions.filter((x) => x.status !== "todo").length) }, null, 2) + "\n");

const prompt = fs.readFileSync(path.join(FACTORY, "EPISODE_PROMPT.md"), "utf8")
  .replaceAll("{{ID}}", q.id).replaceAll("{{QUESTION}}", q.question).replaceAll("{{GIST}}", q.gist || "")
  .replaceAll("{{AGE}}", q.age || "4-10").replaceAll("{{DIR}}", rel(dir));

const allowed = ["Read", "Write", "Edit", "Glob", "Grep",
  "Bash(node shorts/factory/*)", "Bash(node core/render/readcheck.mjs *)", "Bash(ls *)", "Bash(cat *)"];
const log = fs.createWriteStream(path.join(dir, "out", "make.log"));
console.log(`making ${q.id}: "${q.question}" (log: ${rel(path.join(dir, "out", "make.log"))})`);
const code = await new Promise((resolve) => {
  const p = spawn("claude", ["-p", prompt, "--model", arg("--model", "opus"), "--max-turns", arg("--max-turns", "120"),
    "--allowedTools", allowed.join(","), "--output-format", "text"], { cwd: REPO, env: env(), stdio: ["ignore", "pipe", "pipe"] });
  p.stdout.pipe(log, { end: false });
  p.stderr.pipe(log, { end: false });
  p.stdout.on("data", (d) => process.stdout.write(d));
  p.on("close", resolve);
});
log.end();
if (code !== 0) throw new Error(`claude exited ${code} - see ${rel(path.join(dir, "out", "make.log"))}`);

for (const f of ["narration.txt", "words.js", "index.html", "meta.json"]) {
  if (!fs.existsSync(path.join(dir, f))) throw new Error(`episode is missing ${f} - see make.log`);
}
run(process.execPath, [path.join(REPO, "core/render/readcheck.mjs"), rel(path.join(dir, "index.html")), "--aspect", "both"]);
updateQuestion(q.id, { status: "made", folder: rel(dir) });
console.log(`made ${q.id}`);
