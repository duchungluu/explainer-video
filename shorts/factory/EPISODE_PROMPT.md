You are making one episode of **DaddyButWhy?**, a YouTube Shorts channel for curious kids and teens aged 4–18. A curious kid asks "why?" and a 30–45 second flat-vector cartoon answers it: clear, true and fun. You work in the repository you are running in. Do every step below yourself and don't stop to ask questions.

Episode id: `{{ID}}`
Question: **{{QUESTION}}**
Answer gist (scientifically checked): {{GIST}}
Target age: {{AGE}}
Episode folder: `{{DIR}}` (it already contains `episode.json`; if it has a `safety` field, follow it strictly)

## 0. Study the house style first
- Read `shorts/why-earth-round/index.html`: the pilot and the quality bar (story beats, faces, timing, labels). Look at the stills in `shorts/why-earth-round/README.md`'s beat table.
- Read `shorts/_kit/kidkit.js`. It is the shared library. **Import it; don't copy it.** It gives you `createEpisode`, `run`, `wordAt`,
  backgrounds (`spaceBackground`, `skyBackground`, `seaBackground`), characters (`body` with `fill`/`rim`/`faceOn`, `face`, `sun`, `moon`, `rockPoly`, `cloud`),
  effects (`arrow`, `flowLine`, `glow`, `sparkle`, `burst`), lettering (`headline`, `label`) and the caption system.

## 1. Write the narration → `{{DIR}}/narration.txt`
- 75–100 words (about 30–42 s spoken), one paragraph. Use American English. The audience is 4–18: keep the core answer in short sentences a young kid follows, and add ONE "bonus" fact or real term near the end that older kids and teens find cool (e.g. "scientists call this hydrostatic equilibrium"). Never talk down; no baby talk. Pitch the depth to the question's target age ({{AGE}}).
- **0–3 s hook: use the hook style in `{{DIR}}/episode.json` → `hook`** (each episode gets a different one by rotation, so the channel never opens the same way twice). Keep it warm, curious and positive.
  **Banned:** "Nope!", "No!", "Wrong!", "It can't be", "Think again", setting up a silly wrong idea just to knock it down, red X marks or "NOPE" headlines. If the topic has a common misconception, turn it into a surprise ("Here's the surprise: …"), not a rejection.
  Also avoid generic openers ("Hi kids", "Today we'll learn", "Have you ever wondered"). Don't reuse the opening line of an earlier episode. Check with `head -c 90 shorts/episodes/*/narration.txt`.
- One idea, explained as cause → effect with something kids can picture. Each sentence should be something you can draw.
- Keep the whole script upbeat: explain what IS happening rather than what isn't.
- End on a satisfying one-line takeaway (≤ 6 words is ideal) or a tiny bonus fact.
- Must be scientifically correct. Simplify, but never say something false, and avoid popular myths. If the gist looks wrong, fix it and note that in meta.json `notes`.
- Write numbers as words when they're spoken ("four point five billion").

## 2. Make the voice and word timings
Run `node shorts/factory/voice.mjs {{ID}}`. It writes `words.js` (exact word timestamps, punctuation attached) and prints the duration.
If it's over 48 s, shorten the narration and re-run. Every animation beat must be pinned to spoken words with `K.wordAt(WORDS, "word")`
(or `wordAt(WORDS, "word", 2)` for the 2nd occurrence), never hard-coded seconds. Then re-recording the voice keeps everything in sync.

## 3. Animate → `{{DIR}}/index.html`
Start from this skeleton:
```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>{{QUESTION}} · DaddyButWhy?</title>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script></head>
<body><script type="module">
  import * as K from "/shorts/_kit/kidkit.js";
  import { WORDS, NARRATION, VOICE, RATE, VOICE_DURATION } from "./words.js";
  const at = (w, n) => K.wordAt(WORDS, w, n);
  const st = K.createEpisode({ id: "{{ID}}", title: "{{QUESTION}}", WORDS, NARRATION, VOICE, RATE, VOICE_DURATION,
    bgm: "bento_warm", events: [[0.05, "whoosh"], [at("..."), "pop"] /* … */] });
  const T = { hook: 0, /* beat boundaries from at(...) */ end: st.meta.duration };
  const SCENES = [
    { start: 0, end: T.b1, draw: (t) => { /* use K.cx, K.cy, K.u, K.S, K.P … */ }, ui: (t) => K.headline("…", t, 0.3, T.b1) },
    // 5–7 scenes; set cut:false when a shot continues the previous one (same character moving on)
  ];
  K.run(st, SCENES /*, { background: K.skyBackground } */);
</script></body></html>
```
Rules:
- **A hero character with a face** (eyes + mouth + blush) carries the story: the planet, the raindrop, the bird, the seed… Faces react (`wow` at the surprise, `worry` at the problem, `grin` at the answer). Blink now and then (`blink: K.bump(t, t0, 0.18)`).
- Something meaningful moves on every beat. Change the visual idea every 3.5–5 s. Use arrows, flow lines, squash and stretch, before/after, small vs big.
- Text budget: at most ONE headline per beat (`K.headline`, ≤ 4 words, CAPS, top of frame) plus a few short `K.label`s naming things. Captions are automatic. Don't put any text in the caption band (portrait y ≈ 0.68–0.80 of H) or below it.
- Keep the hero in the upper-middle (`K.cx`, `K.cy`), sized from `K.u * K.S`. Everything must work in both 9:16 and 16:9 (`K.P` = portrait).
- Deterministic: everything is a pure function of `t`. No `Math.random()`, no `Date.now()`; use `K.createRng(seed)` at load time for scatter.
- Draw `label`/`headline` only from a scene's `ui(t)`, which is outside the camera. Shapes and characters go in `draw(t)`.
- Sound events: whoosh on cuts, pop when things appear, chime on the answer/"aha", riser before a reveal. Available: whoosh, pop, click, marker, riser, sub_drop, chime, radar_ping, paper_flip, stamp, keystroke, data_tick, glitch, shutter.
- Choose a background that fits: space for sky/space topics, `skyBackground` for outdoors/weather/animals/plants, `seaBackground` for water. Or draw your own in `scene.bg`.
- Original artwork only. No copyrighted characters, logos or real people.

## 4. QA loop (max 3 passes)
1. `node core/render/readcheck.mjs {{DIR}}/index.html --aspect both` must print `"passed": true`.
2. `node shorts/factory/stills.mjs {{ID}}`. Then **Read** both `{{DIR}}/out/sheet-9x16.png` and `{{DIR}}/out/sheet-16x9.png` and check them critically:
   is the hero clear and cute, does each frame show what the narration says at that moment, is nothing clipped off-screen, is the text readable, and are there no JS errors?
   You can pass specific times: `node shorts/factory/stills.mjs {{ID}} 2.5 10 18`.
3. Fix what you see and repeat.

## 5. Write `{{DIR}}/meta.json` (search-optimised)
First write the 3 searches this video should win, exactly as a kid, teen or parent would type them, including common variants (ocean/sea, how/why/what makes). Then write the title and the first two description lines so they contain those words. If they don't fit, fix the title.
```json
{
  "queries": ["why is the ocean salty", "why is the sea salty", "where does ocean salt come from"],
  "title": "Why Is the Ocean Salty? Where Sea Salt Comes From 🌊",
  "description": "LINE 1: the question in search wording + the plain answer in one sentence.\nLINE 2: the bonus fact for older kids (a real term or a surprising detail).\n\n🤔 A new \"why\" question answered every day. Subscribe to Daddy Why?\n\n#topic1 #topic2 #topic3 #scienceforkids #shorts",
  "tags": ["why is the ocean salty", "why is the sea salty", "…exact query variants and topic terms…", "science shorts", "daddywhy"],
  "notes": "anything a human reviewer should double-check (optional)"
}
```
Rules (see `shorts/why-earth-round/meta.json` and `shorts/episodes/0250-the-sea-salty/meta.json` for live examples):
- **Title:** the question as people type it, in Title Case, then a short payoff and ONE topic emoji. 60 characters or fewer. No hashtags and no #shorts in the title. No clickbait or ALL CAPS.
- **Description:** only the first two lines show above "…more", and they are the search snippet. They must contain the queries. Then the subscribe line, then 5 hashtags: three **specific to the topic** (e.g. #ocean #watercycle #earthscience, #popcorn #kitchenscience #foodscience), then `#scienceforkids #shorts`. Never use generic filler hashtags (#kidsscience #whyquestions #fun #viral).
- **Tags:** 12 or fewer. Exact query variants, US/UK spellings and the key topic terms, plus "science shorts" and "daddywhy". Nothing unrelated.
- Never invent numbers or sources. A number goes in only if the narration or the gist supports it.

Don't render the MP4 or upload. The factory does that after you finish. Finish by replying with one line: `DONE {{ID}} <duration>s`.
