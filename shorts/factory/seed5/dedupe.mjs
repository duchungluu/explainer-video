// Compare the owner's 500 questions with the bank: print each with its closest bank question and a similarity score.
import fs from "node:fs";
const bank = JSON.parse(fs.readFileSync("shorts/questions.json", "utf8")).questions;
const STOP = new Set("why do does did is are can cant dont doesnt the a an of in on to my i we me you it its how what which when where there their they so some more than and or if into from at for with be this that most up out have has get".split(" "));
const words = (s) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w)).map((w) => w.replace(/(ies)$/, "y").replace(/(es|s)$/, ""));
const items = []; let cat = null;
for (const line of fs.readFileSync("shorts/factory/seed5/questions500.txt", "utf8").split(/\r?\n/)) {
  if (line.startsWith("## ")) { cat = line.slice(3).split(/\s+/)[0]; continue; }
  if (!line.trim() || line.startsWith("#")) continue;
  items.push({ cat, q: line.trim().replace(/[’]/g, "'") });
}
const out = items.map((it, i) => {
  const a = new Set(words(it.q)); let best = null, bs = 0;
  for (const b of bank) { const B = new Set(words(b.question)); const inter = [...a].filter((w) => B.has(w)).length; const s = inter / Math.max(1, Math.min(a.size, B.size)) * (2 * inter / (a.size + B.size)); if (s > bs) { bs = s; best = b; } }
  return { i: i + 1, ...it, score: +bs.toFixed(2), match: best?.question, matchId: best?.id, matchStatus: best?.status };
});
fs.writeFileSync("shorts/factory/seed5/dedupe.json", JSON.stringify(out, null, 1));
console.log(`items: ${items.length}`);
for (const o of out.filter((o) => o.score >= 0.3).sort((x, y) => y.score - x.score)) console.log(`${o.score}\t${o.i}\t${o.q}\t=>\t${o.match}\t[${o.matchStatus}]`);
