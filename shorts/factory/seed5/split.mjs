// Drop duplicates found by review, then split the rest into 5 chunks with the bank's questions attached for a second check.
import fs from "node:fs";
const DUP = new Set([2,6,9,12,13,21,24,27,30,32,44,48,50,56,61,64,103,125,126,127,128,140,142,154,167,169,174,222,225,226,231,235,257,286,306,359,381,382,391,
  8,310,406,77,99,116,122,270,91,145,148,171,250,258,269,304,314,411,5,18,34,93,152,188,190,254,300,1,25,130,308,374,311,333,409,
  11,17,28,43,179,234,322,344,383,38,244,248,413,318,352,14,97,129,165,133,163,193,331,349,402,436,490,3,69,76,79,223,228,240,312,399,418,
  386,85,124,176,233,329,367,192,62,137,4,22,51,74,232,354,356,384,388,407,414,438,113,351,366,63,168,263,275,325,335,342,355,390,421,109,146,284,357,372]);
const all = JSON.parse(fs.readFileSync("shorts/factory/seed5/dedupe.json", "utf8"));
const keep = all.filter((o) => !DUP.has(o.i));
const bank = JSON.parse(fs.readFileSync("shorts/questions.json", "utf8")).questions.map((q) => `${q.category}: ${q.question}`);
fs.writeFileSync("shorts/factory/seed5/bank-questions.txt", bank.join("\n") + "\n");
const per = Math.ceil(keep.length / 5);
for (let c = 0; c < 5; c++) {
  const part = keep.slice(c * per, (c + 1) * per).map(({ i, cat, q }) => ({ i, cat, q }));
  fs.writeFileSync(`shorts/factory/seed5/chunk${c + 1}.json`, JSON.stringify(part, null, 1));
}
console.log(`dup by review: ${DUP.size}, remaining: ${keep.length}, chunks of ~${per}`);
