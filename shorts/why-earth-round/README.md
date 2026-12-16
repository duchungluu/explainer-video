# Why is the Earth round? — kids science Short (pilot)

35-second 9:16 Short (also renders 16:9). It uses a flat-vector look with friendly faces on everything,
word-by-word pop-up captions, an Edge TTS voice (`en-US-AvaNeural`, +4%), the `bento_warm` music bed and Foley sound effects.

| Time | Beat |
|---|---|
| 0–4.2 s | Hook: a cube-shaped Earth gets a big red ✕ ("It can't be. Here's why!") |
| 4.2–9 s | 4.5 billion years ago: dust and rocks floating |
| 9–13.5 s | GRAVITY: two rocks pulled together |
| 13.5–19 s | Rocks clump; arrows pull to the middle from every side |
| 19–25.7 s | The corner sticking out gets squished; equal pull turns it into A BALL! The rock becomes Earth |
| 25.7–29.5 s | Earth, Moon and Sun are all round |
| 29.5–35.5 s | Tiny space rocks stay lumpy: "Big = round, Small = lumpy" |

## Files
- `narration.txt`: the script (the source of truth for the voice).
- `words.js`: generated word timestamps; every caption and animation beat is pinned to these.
- `sync.mjs`: regenerates `words.js` from `out/captions.json`.
- `index.html`: the scene (pure function of `t`; open it via `npm run serve` to scrub it live).

## Build on macOS (from the repo root)

```bash
brew install ffmpeg                       # once
python3 -m pip install edge-tts numpy scipy pillow   # once
npm install                               # once

# Render the Short (re-synthesises the voice with the same voice/rate, mixes audio, renders MP4)
node core/build-film.mjs shorts/why-earth-round/index.html --aspect 9:16 \
  --out shorts/why-earth-round/out/why-earth-round-9x16.mp4 --poster shorts/why-earth-round/out/poster.webp
```

## Changing the words
If you edit `narration.txt`, re-time everything before you render:

```bash
cd shorts/why-earth-round
python3 ../../core/audio/tts_align.py --script-file narration.txt --voice en-US-AvaNeural --rate=+4% \
  --out-wav out/voice.wav --out-json out/captions.json --out-srt out/captions.srt
node sync.mjs
```

Then check the `PUNCT`/`BREAKS` word indexes and the scene times in `index.html`, because those are written
against word positions. Run `node core/render/readcheck.mjs shorts/why-earth-round/index.html --aspect both` before rendering.

Other voices to try: `en-US-AnaNeural` (a child's voice, slower: use `--rate=+15%`), `en-US-JennyNeural`, or
`vi-VN-HoaiMyNeural` for a Vietnamese version (that needs a translated `narration.txt`).
