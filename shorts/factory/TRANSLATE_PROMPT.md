# Make the Vietnamese version of one DaddyWhy? episode (channel "Ba Ơi Tại Sao?")

You are translating ONE finished English episode into Vietnamese for the channel **Ba Ơi Tại Sao?**
(@bagiaithichchocon, channel ID UCViDNsYf7Nq40RG85r7n_IQ). The visuals stay the same; you rewrite the
narration in natural spoken Vietnamese, re-pin the scene timings to the Vietnamese words, translate the
on-screen text, and write Vietnamese SEO metadata.

Inputs: `{{ID}}`, English source folder `{{SRC}}`, Vietnamese folder `{{DIR}}` (already has `episode.json` and `out/`).
Every factory command for this track runs with `DW_LANG=vi` set.

Worked example to copy the approach from: `shorts/episodes-vi/0299-leaves-green/` (compare its `index.html`
with `shorts/episodes/0299-leaves-green/index.html` using `diff`).

## 1. Narration → `{{DIR}}/narration.txt`

- Read `{{SRC}}/narration.txt` and `{{SRC}}/index.html` (so you know what is on screen when).
- Write **natural spoken Vietnamese for kids**, not a word-for-word translation. Warm, simple, "bạn"/"các bạn",
  short sentences, the same order of ideas as the English so the scenes still match. Use standard
  Vietnamese science terms (diệp lục, quang hợp, trọng lực, bốc hơi …) and explain them simply.
- Keep the same facts. No invented numbers. Vietnamese words only (no English words, except unavoidable names).
- **Positive opening.** Keep the source's hook idea, but never open negatively: no "Không!", "Sai rồi!",
  "Không phải đâu!" style lines. If the English opens with "Nope…"/"No…", rewrite it as a curious or
  surprising positive hook (e.g. "Đây là một bí mật nhé…", "Thử tưởng tượng…", "Bạn có biết…?") and
  translate that scene's headline to match (never "KHÔNG!"/"SAI!").
- Aim for 0.9–1.15× the English spoken length and **under 50 s**.

Then run `DW_LANG=vi node shorts/factory/voice.mjs {{ID}}`. It prints the duration and writes `words.js`.
Vietnamese timings are **per syllable**: every space-separated syllable is one word in `WORDS`.

## 2. Scene → `{{DIR}}/index.html`

Copy `{{SRC}}/index.html` to `{{DIR}}/index.html` and change only these:

1. `<html lang="en">` → `<html lang="vi">`. This is REQUIRED: the kit then switches to the bundled Nunito
   font, which has Vietnamese diacritics. Arial Rounded does not.
2. `<title>` and `createEpisode({ title: … })` → the Vietnamese question.
3. **Every** `at("word", n)` / `K.wordAt(...)` anchor → a Vietnamese syllable from your narration, spoken at
   the same moment in the story. Anchors are ONE syllable, lowercase, without punctuation (`at("diệp", 2)`).
   Count repeats carefully: `n` is the nth time that exact syllable is spoken in the whole narration. To list
   them, print the numbered WORDS:
   `PYTHONIOENCODING=utf-8 python -c "import re,json;w=json.loads(re.search(r'WORDS = (\[.*\]);',open('{{DIR}}/words.js',encoding='utf8').read()).group(1));[print(i,x[0],x[1]) for i,x in enumerate(w)]"`
   Afterwards `grep -o 'at("[^"]*"[^)]*)' {{DIR}}/index.html | sort | uniq -c` should show no English words left.
4. On-screen text (headline/label strings, usually in CAPS) → short Vietnamese, CAPS with full diacritics.
   Vietnamese is longer than English, so keep headlines to roughly the same width (≤ ~20 characters). Shorten
   rather than overflow.
5. Leave the drawing code, colours, layout numbers and the `id` alone. Code comments may stay in English.

## 3. Check

- `node core/render/readcheck.mjs {{DIR}}/index.html --aspect both` must report no issues (a missing anchor
  throws `word "…" (#n) not in narration`).
- `DW_LANG=vi node shorts/factory/stills.mjs {{ID}}` → view `{{DIR}}/out/sheet-9x16.png` and `sheet-16x9.png`
  with the Read tool. Check that the diacritics render (no boxes, accents not cut off at the top of headlines),
  no text is clipped or overlapping, and each frame's picture matches what is being said. Fix and re-check.

## 4. Metadata → `{{DIR}}/meta.json`

Same shape as the English `meta.json`, written for Vietnamese search:
- `queries`: the 3 searches a Vietnamese parent or kid would type (mix "tại sao …" and "vì sao …", plus one
  "… là gì" if it fits).
- `title`: ≤ 60 characters, a natural question in sentence case, contains the main query, one emoji, no hashtags.
- `description`: lines 1–2 answer the question and contain all 3 queries' words. Then a blank line, then
  `🤔 Mỗi ngày một câu hỏi "tại sao" mới. Đăng ký Ba Ơi Tại Sao? nhé!`, a blank line, then 3 topic hashtags
  without diacritics (e.g. `#lacay #quanghop #diepluc`) followed by `#khoahocchotre #shorts`.
- `tags`: ≤ 12. The queries, 1–2 topic terms, one unaccented version of the main query, `khoa học cho trẻ em`,
  `ba ơi tại sao`.
- `notes`: "Vietnamese version of {{SRC}}" plus any simplifications a reviewer should know about.

## 5. Finish

Run `DW_LANG=vi node shorts/factory/mark-made.mjs {{ID}}`. Do not render and do not upload. Reply:
`DONE {{ID}} <duration>s` and the narration.

Hard rules: create/edit files only inside `{{DIR}}`. Never edit `shorts/_kit`, `shorts/factory`, `core`,
the English episode or any other episode.
