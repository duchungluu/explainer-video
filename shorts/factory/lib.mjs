// Shared helpers for the DaddyButWhy? episode factory (macOS first; also runs on Windows/Linux).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const FACTORY = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(FACTORY, "../..");
export const BANK = path.join(REPO, "shorts/questions.json");
export const EPISODES = path.join(REPO, "shorts/episodes");

export const arg = (flag, def = null) => {
  const i = process.argv.indexOf(flag);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
};
export const has = (flag) => process.argv.includes(flag);

// Language track: DW_LANG=vi (or --lang vi) works on the Vietnamese channel. Each track has its own voice,
// episode folder, channel and per-question state. English state lives on the question itself; any other
// language lives under q[lang] = { status, videoId, privacy, folder, video } so the tracks never collide.
export const LANG = (arg("--lang") || process.env.DW_LANG || "en").toLowerCase();
export const PROFILES = {
  en: { voice: "en-US-AvaNeural", rate: "+4%", episodes: "shorts/episodes", channelFile: "channel.json", language: "en" },
  vi: { voice: "vi-VN-HoaiMyNeural", rate: "+0%", episodes: "shorts/episodes-vi", channelFile: "channel-vi.json", language: "vi" },
};
if (!PROFILES[LANG]) throw new Error(`unknown DW_LANG "${LANG}" (have: ${Object.keys(PROFILES).join(", ")})`);
export const PROFILE = PROFILES[LANG];
process.env.DW_LANG = LANG; // tools/youtube/lib.mjs reads this to pick the channel token
export const DEFAULT_VOICE = process.env.DW_VOICE || PROFILE.voice;
export const DEFAULT_RATE = process.env.DW_RATE || PROFILE.rate;

// Python with edge-tts/numpy/scipy/pillow: $PYTHON, else the repo venv, else python3.
export function python() {
  if (process.env.PYTHON) return process.env.PYTHON;
  for (const p of [".venv/bin/python", ".venv/Scripts/python.exe"]) if (fs.existsSync(path.join(REPO, p))) return path.join(REPO, p);
  return "python3";
}

// Child processes get the venv python as $PYTHON (core/build-film.mjs uses it) and Homebrew on PATH.
export function env() {
  const extra = ["/opt/homebrew/bin", "/usr/local/bin"].filter((p) => fs.existsSync(p));
  // Windows PC without a system ffmpeg: use the one bundled with Remotion in the sibling cozy-fireplace project.
  const home = process.env.HOME || process.env.USERPROFILE || "";
  const remotion = path.join(home, "projects/cozy-fireplace/node_modules/@remotion/compositor-win32-x64-msvc");
  if (process.platform === "win32" && fs.existsSync(path.join(remotion, "ffmpeg.exe"))) extra.push(remotion);
  return { ...process.env, PYTHON: python(), PYTHONIOENCODING: "utf-8", DW_LANG: LANG, PATH: [...extra, process.env.PATH].join(path.delimiter) };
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
// The question as seen by the current language track (status/videoId/privacy/folder/video are per language).
// q.en keeps the English state so other tracks can find the source episode.
export function view(q) {
  if (LANG === "en") return q;
  const s = q[LANG] || {};
  return { ...q, status: s.status || "todo", videoId: s.videoId, privacy: s.privacy, folder: s.folder, video: s.video, uploadedTo: s.uploadedTo,
    en: { status: q.status, videoId: q.videoId, folder: q.folder || (q.status !== "todo" ? path.join("shorts/episodes", q.id) : undefined) } };
}
export function getQuestion(id) {
  const q = loadBank().questions.find((x) => x.id === id || String(x.n) === String(id));
  if (!q) throw new Error(`no question "${id}" in ${BANK}`);
  return view(q);
}
export function updateQuestion(id, patch) {
  const bank = loadBank();
  const q = bank.questions.find((x) => x.id === id);
  const updated = new Date().toISOString();
  if (LANG === "en") Object.assign(q, patch, { updated });
  else q[LANG] = { ...q[LANG], ...patch, updated };
  saveBank(bank);
  return view(q);
}

// Episode folder: the bank's "folder" (pilot) or <track episodes>/<id> (shorts/episodes, shorts/episodes-vi).
export function episodeDir(q) {
  return path.join(REPO, q.folder || path.join(PROFILE.episodes, q.id));
}
export const rel = (p) => path.relative(REPO, p).split(path.sep).join("/");

// Pick the next question: the category with the fewest finished episodes first, then the lowest number.
export function pickNext(bank) {
  const done = {};
  for (const q of bank.questions) if (q.status !== "todo") done[q.category] = (done[q.category] || 0) + 1;
  // skip questions already reserved (their episode folder exists), e.g. by an extra batch still in progress
  const todo = bank.questions.filter((q) => q.status === "todo" && !fs.existsSync(path.join(REPO, PROFILE.episodes, q.id, "episode.json")));
  // Owner-prioritised questions first (higher priority, then their list order "seq"); the rest rotate categories.
  todo.sort((a, b) => (b.priority || 0) - (a.priority || 0) || (a.seq ?? 1e9) - (b.seq ?? 1e9)
    || (done[a.category] || 0) - (done[b.category] || 0) || a.n - b.n);
  return todo[0] || null;
}
