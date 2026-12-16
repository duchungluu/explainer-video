#!/usr/bin/env node
// Build/extend the DaddyButWhy? question bank (shorts/questions.json) with Claude Code in headless mode.
// 20 kid-science categories x 50 = 1000 "why" questions, each with a one-line, scientifically correct answer gist.
// Re-runnable: keeps existing questions (and their status), only tops categories up to --per (default 50).
//   node shorts/factory/gen-questions.mjs [--per 50] [--parallel 4] [--model sonnet]
//   node shorts/factory/gen-questions.mjs --import shorts/factory/seed   (merge pre-written batches, no Claude calls)
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BANK = path.resolve(HERE, "../questions.json");
const arg = (f, d) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : d; };
const PER = Number(arg("--per", 50));
const PARALLEL = Number(arg("--parallel", 4));
const MODEL = arg("--model", "sonnet");

export const CATEGORIES = [
  ["space", "Space, planets, stars, the Moon and the Sun"],
  ["earth", "Planet Earth, day and night, the sky"],
  ["weather", "Weather: rain, snow, wind, clouds, rainbows, thunder"],
  ["animals", "Land animals and pets"],
  ["birds", "Birds, flying and feathers"],
  ["ocean", "Oceans, water, fish and sea creatures"],
  ["plants", "Plants, trees, flowers and seeds"],
  ["body", "The human body: eyes, ears, teeth, bones, sneezes, hiccups"],
  ["brain", "Sleep, dreams, feelings, yawning, memory"],
  ["food", "Food and cooking: why bread rises, popcorn pops, onions make you cry"],
  ["light", "Light, colour, shadows, mirrors"],
  ["sound", "Sound, echoes, music"],
  ["forces", "Forces and motion: gravity, floating, friction, balance"],
  ["electricity", "Electricity, magnets, static, batteries"],
  ["materials", "Everyday materials: ice, glass, rubber, metal, bubbles, soap"],
  ["dinosaurs", "Dinosaurs, fossils and long ago"],
  ["bugs", "Insects, spiders and tiny creatures"],
  ["rocks", "Rocks, volcanoes, earthquakes, mountains, sand"],
  ["machines", "Machines and vehicles: planes, boats, cars, rockets, bikes"],
  ["home", "Everyday mysteries at home: why bathtub fingers wrinkle, why the kettle whistles"],
];

const norm = (q) => q.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
const slugify = (q) => norm(q).replace(/^why ((do|does|is|are|can|cant|dont|doesnt|did|isnt|arent)\b )?/, "").split(" ").slice(0, 7).join("-");

function loadBank() {
  return fs.existsSync(BANK) ? JSON.parse(fs.readFileSync(BANK, "utf8")) : { version: 1, questions: [] };
}
function saveBank(bank) {
  bank.questions.sort((a, b) => a.n - b.n);
  fs.writeFileSync(BANK, JSON.stringify(bank, null, 1) + "\n");
}

function runClaude(prompt) {
  return new Promise((resolve, reject) => {
    const p = spawn("claude", ["-p", prompt, "--model", MODEL, "--output-format", "text", "--max-turns", "1"], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`claude exited ${code}: ${err.slice(0, 400)}`))));
  });
}

function promptFor([key, desc], need, existing) {
  return `You are writing the question list for "DaddyButWhy?", a YouTube Shorts channel where a curious kid asks "why?" and a 30-40 second cartoon answers it for curious kids and teens aged 4-18.

Category: ${desc}
Write exactly ${need} NEW questions for this category. Rules:
- Every question starts with "Why" and is something a real 4-18 year old would ask. Mix simple questions for young kids with deeper ones that teens find fascinating.
- Answerable correctly and simply in about 80 spoken words with one clear visual idea (no long lists, no "it's complicated").
- Prefer surprising, intriguing questions with a satisfying "aha" (e.g. "Why don't birds fall off branches when they sleep?").
- No scary, violent, medical-advice, religious or political topics. Nothing about specific brands or people.
- Do not repeat or rephrase any of these existing questions:
${existing.map((q) => "  - " + q).join("\n") || "  (none yet)"}

For each, give a one-sentence answer gist that is scientifically correct (this guides the script writer).
Output ONLY a JSON array, no prose, no code fence: [{"q":"Why ...?","gist":"...","age":"4-6|6-8|8-10|10-14|14-18"}]`;
}

function parseArray(text) {
  const s = text.indexOf("["), e = text.lastIndexOf("]");
  if (s < 0 || e < 0) throw new Error("no JSON array in reply");
  return JSON.parse(text.slice(s, e + 1));
}

function addItems(bank, cat, items, limit) {
  const seen = new Set(bank.questions.map((q) => norm(q.question)));
  let added = 0;
  for (const it of items) {
    if (added >= limit) break;
    if (!it?.q || !/^why\b/i.test(it.q.trim())) continue;
    const k = norm(it.q);
    if (seen.has(k)) continue;
    seen.add(k);
    const n = bank.questions.reduce((m, q) => Math.max(m, q.n), 0) + 1;
    bank.questions.push({ n, id: `${String(n).padStart(4, "0")}-${slugify(it.q)}`, question: it.q.trim(), gist: it.gist, age: it.age, category: cat, status: "todo" });
    added++;
  }
  return added;
}

async function fillCategory(cat, bank) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const mine = bank.questions.filter((q) => q.category === cat[0]);
    const need = PER - mine.length;
    if (need <= 0) return;
    const ask = Math.min(need + 5, 55); // ask for a few extra to survive de-duplication
    try {
      const items = parseArray(await runClaude(promptFor(cat, ask, mine.map((q) => q.question))));
      const added = addItems(bank, cat[0], items, need);
      saveBank(bank);
      console.log(`${cat[0]}: +${added} (now ${mine.length + added}/${PER})`);
    } catch (e) {
      console.log(`${cat[0]}: attempt ${attempt + 1} failed: ${e.message}`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bank = loadBank();
  if (!bank.questions.some((q) => q.id === "0000-earth-round")) {
    bank.questions.push({ n: 0, id: "0000-earth-round", question: "Why is the Earth round?", gist: "Gravity pulls everything toward the middle equally from every side, so big things squish into balls.", age: "4-6", category: "space", status: "rendered", folder: "shorts/why-earth-round" });
  }
  const importDir = arg("--import", null);
  if (importDir) {
    // Add pre-written batches (<category>.json arrays of {q, gist, age}) instead of calling Claude.
    for (const [key] of CATEGORIES) {
      const f = path.join(importDir, `${key}.json`);
      if (!fs.existsSync(f)) continue;
      const have = bank.questions.filter((q) => q.category === key).length;
      console.log(`${key}: imported +${addItems(bank, key, JSON.parse(fs.readFileSync(f, "utf8")), PER - have)}`);
    }
  }
  const queue = importDir ? [] : [...CATEGORIES];
  // Categories run in parallel; each writes to the shared in-memory bank and saves after every batch.
  await Promise.all(Array.from({ length: PARALLEL }, async () => { while (queue.length) await fillCategory(queue.shift(), bank); }));
  saveBank(bank);
  const counts = Object.fromEntries(CATEGORIES.map(([k]) => [k, bank.questions.filter((q) => q.category === k).length]));
  console.log(`bank: ${bank.questions.length} questions`, counts);
}
