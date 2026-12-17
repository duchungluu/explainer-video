#!/usr/bin/env node
// List episodes of the current language track by status (DW_LANG=vi for the Vietnamese channel).
//   node shorts/factory/status.mjs [made|rendered|published|todo]   → one id per line (no arg = counts)
import { loadBank, view, LANG } from "./lib.mjs";

const want = process.argv[2];
const qs = loadBank().questions.map(view);
if (want) for (const q of qs) { if (q.status === want && !(want === "rendered" && q.videoId)) console.log(q.id); }
else {
  const c = {};
  for (const q of qs) c[q.status] = (c[q.status] || 0) + 1;
  console.log(`${LANG}: ${JSON.stringify(c)}`);
}
