// Shared helpers for the DaddyButWhy? episode factory (macOS first; also runs on Windows/Linux).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const FACTORY = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(FACTORY, "../..");
export const BANK = path.join(REPO, "shorts/questions.json");
export const EPISODES = path.join(REPO, "shorts/episodes");
export const DEFAULT_VOICE = process.env.DW_VOICE || "en-US-AvaNeural";
export const DEFAULT_RATE = process.env.DW_RATE || "+4%";

export const arg = (flag, def = null) => {
  const i = process.argv.indexOf(flag);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
};
export const has = (flag) => process.argv.includes(flag);

// Python with edge-tts/numpy/scipy/pillow: $PYTHON, else the repo venv, else python3.
export function python() {
  if (process.env.PYTHON) return process.env.PYTHON;
  for (const p of [".venv/bin/python", ".venv/Scripts/python.exe"]) if (fs.existsSync(path.join(REPO, p))) return path.join(REPO, p);
  return "python3";
}

// Child processes get the venv python as $PYTHON (core/build-film.mjs uses it) and Homebrew on PATH.
export function env() {
  const extra = ["/opt/homebrew/bin", "/usr/local/bin"].filter((p) => fs.existsSync(p));
  return { ...process.env, PYTHON: python(), PATH: [...extra, process.env.PATH].join(path.delimiter) };
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: REPO, stdio: "inherit", env: env(), ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 3).join(" ")} … exited ${r.status}`);
  return r;
}

export function loadBank() {
  return JSON.parse(fs.readFileSync(BANK, "utf8"));
}
export function saveBank(bank) {
  bank.questions.sort((a, b) => a.n - b.n);
  fs.writeFileSync(BANK, JSON.stringify(bank, null, 1) + "\n");
}
export function getQuestion(id) {
  const q = loadBank().questions.find((x) => x.id === id || String(x.n) === String(id));
  if (!q) throw new Error(`no question "${id}" in ${BANK}`);
  return q;
}
export function updateQuestion(id, patch) {
  const bank = loadBank();
  const q = bank.questions.find((x) => x.id === id);
  Object.assign(q, patch, { updated: new Date().toISOString() });
  saveBank(bank);
  return q;
}

// Episode folder: the bank's "folder" (pilot) or shorts/episodes/<id>.
export function episodeDir(q) {
  return path.join(REPO, q.folder || path.join("shorts/episodes", q.id));
}
export const rel = (p) => path.relative(REPO, p).split(path.sep).join("/");

// Pick the next question: the category with the fewest finished episodes first, then the lowest number.
export function pickNext(bank) {
  const done = {};
  for (const q of bank.questions) if (q.status !== "todo") done[q.category] = (done[q.category] || 0) + 1;
  const todo = bank.questions.filter((q) => q.status === "todo");
  todo.sort((a, b) => (done[a.category] || 0) - (done[b.category] || 0) || a.n - b.n);
  return todo[0] || null;
}
