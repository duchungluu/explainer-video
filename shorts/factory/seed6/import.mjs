// Merge the owner's question lists into the bank (2026-12-18).
//   priority 2: the space series 1-300 in the owner's numbering (1-20 = space section of seed5, 21-100 = seed6 out5-6, 101-300 = seed6 out1-4)
//   priority 1: the rest of seed5 (the 500 list), in list order
// Bank duplicates (marked "dup" by review) are skipped; cross-list repeats keep the lower sequence number.
//   node shorts/factory/seed6/import.mjs [--dry-run]
import fs from "node:fs";
const BANK = "shorts/questions.json";
const bank = JSON.parse(fs.readFileSync(BANK, "utf8"));
const CATS = new Set("space earth weather animals birds ocean plants body brain food light sound forces electricity materials dinosaurs bugs rocks machines home".split(" "));
const AGES = new Set(["4-6", "6-8", "8-10", "10-14", "14-18"]);
const KEEP = new Set(["seed5:107"]); // reviewer override: "keep leaves in winter" is a different angle from the bank's pine-tree question
const norm = (q) => q.toLowerCase().replace(/[’']/g, "").replace(/[“”"]/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
const slugify = (q) => norm(q).replace(/^(why|how|what|where|which|when|is|are|do|does|did|can|could|should|would|if)( (do|does|is|are|can|cant|dont|doesnt|did|isnt|arent|would|could|makes|happens|whats|you))?\b ?/, "").split(" ").slice(0, 7).join("-");
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const cands = [];
// reviewer-written gist for the kept override (its reviewer had marked it a duplicate, so it had none)
const PATCH = { "seed5:107": { cat: "plants", age: "6-8", gist: "Evergreens like pines have tough, narrow, waxy needles that resist freezing and drying out, so they keep them through winter, while broad thin leaves would be damaged and are dropped." } };
for (let c = 1; c <= 5; c++) for (const it of read(`shorts/factory/seed5/out${c}.json`).map((x) => ({ ...x, ...PATCH[`seed5:${x.i}`] })))
  cands.push({ ...it, key: `seed5:${it.i}`, priority: it.i <= 20 ? 2 : 1, seq: it.i <= 20 ? it.i : 1000 + it.i });
for (let c = 1; c <= 6; c++) for (const it of read(`shorts/factory/seed6/out${c}.json`))
  cands.push({ ...it, key: `seed6:${it.i}`, priority: 2, seq: it.i });
const bankSeen = new Set(bank.questions.map((q) => norm(q.question)));
const dups = [], bad = [], drop = new Set();
// cross-list repeats: exact text, or flagged sameOther/same500 → keep the lowest seq
const byNorm = new Map();
for (const c of cands) { const k = norm(c.q); if (byNorm.has(k)) { const o = byNorm.get(k); const lose = o.seq <= c.seq ? c : o; drop.add(lose.key); byNorm.set(k, lose === c ? o : c); } else byNorm.set(k, c); }
for (const c of cands) {
  const other = c.sameOther || c.same500; if (!other) continue;
  const o = byNorm.get(norm(other)); if (!o || o === c) continue;
  drop.add((o.seq <= c.seq ? c : o).key);
}
let n = bank.questions.reduce((m, q) => Math.max(m, q.n), 0);
const added = [];
for (const c of cands.sort((a, b) => b.priority - a.priority || a.seq - b.seq)) {
  if (drop.has(c.key)) { dups.push(`${c.key} ${c.q} => repeat in another owner list`); continue; }
  if (c.dup && !KEEP.has(c.key)) { dups.push(`${c.key} ${c.q} => ${c.dup}`); continue; }
  if (!c.gist || !CATS.has(c.cat) || !AGES.has(c.age)) { bad.push(`${c.key} ${JSON.stringify(c)}`); continue; }
  const q = c.q.replace(/’/g, "'").replace(/[“”]/g, '"').trim();
  if (bankSeen.has(norm(q))) { dups.push(`${c.key} ${q} => exact`); continue; }
  bankSeen.add(norm(q));
  n++;
  added.push({ n, id: `${String(n).padStart(4, "0")}-${slugify(q)}`, question: q, gist: c.gist.trim(), age: c.age, category: c.cat, status: "todo",
    source: "owner-2026-12-18", priority: c.priority, seq: c.seq, ...(c.note ? { note: c.note } : {}) });
}
const p2 = added.filter((a) => a.priority === 2).length;
console.log(`add ${added.length} (space first: ${p2}, then ${added.length - p2}), skipped duplicates ${dups.length}, invalid ${bad.length}`);
bad.forEach((b) => console.log("INVALID", b));
const ids = new Set(); for (const a of added) { if (ids.has(a.id)) console.log("DUPLICATE ID", a.id); ids.add(a.id); }
fs.writeFileSync("shorts/factory/seed6/import-report.txt", [`added ${added.length}`, ...added.map((a) => `p${a.priority}#${a.seq}\t${a.id}\t${a.age}\t${a.category}\t${a.question}\t${a.gist}`), "", `skipped ${dups.length}`, ...dups].join("\n") + "\n");
if (!process.argv.includes("--dry-run")) {
  bank.questions.push(...added);
  bank.questions.sort((a, b) => a.n - b.n);
  fs.writeFileSync(BANK, JSON.stringify(bank, null, 1) + "\n");
  console.log(`bank now ${bank.questions.length} questions`);
}
