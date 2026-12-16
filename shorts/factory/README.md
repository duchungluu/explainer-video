# DaddyButWhy? Shorts factory (macOS)

The factory turns one question from the bank into a published YouTube Short:

```
questions.json ──► make.mjs (Claude Code writes script → voice → animation → QA → meta.json)
               ──► render.mjs (readcheck + 1080×1920 MP4, -14 LUFS)
               ──► upload.mjs (YouTube, Education category)
next.mjs runs all three for the next question. daily.sh + launchd run it every day.
```

## One-time setup on the MacBook
1. `git clone https://github.com/duchungluu/explainer-video.git && cd explainer-video`
2. Copy `client_secret.json` (the Google OAuth desktop client shared with the Quiet Hearth project) from the PC's
   `C:\Users\<you>\.youtube\client_secret.json` to `~/.youtube/client_secret.json` on the Mac.
3. Install Claude Code and sign in once (`claude`).
4. `bash shorts/factory/setup-mac.sh`. It installs Homebrew packages (node, ffmpeg, python), Chrome if missing, the Python venv
   and npm packages. Then it signs in to YouTube: **pick DaddyButWhy?** in the browser.

## Everyday use
| Command | What it does |
|---|---|
| `node shorts/factory/next.mjs --count 1 --privacy private` | Make, render and upload the next question as a private video, so you can review it first |
| `node shorts/factory/next.mjs --count 2 --privacy public` | Publish two now |
| `node shorts/factory/next.mjs --id 0042-… --no-upload` | Make and render one specific question only |
| `node shorts/factory/make.mjs <id>` / `render.mjs <id>` / `upload.mjs <id>` | Run single steps |
| `node shorts/factory/upload.mjs <id> --meta-only --privacy public` | Re-apply meta.json and change privacy on an uploaded video |
| `node shorts/factory/stills.mjs <id>` | Contact sheets of an episode (`out/sheet-9x16.png`) |
| `node tools/youtube/channel.mjs` | Apply `channel.json` (description, keywords, Made for Kids) |
| `node tools/youtube/whoami.mjs` | Show which channel the saved token is for |
| `bash shorts/factory/setup-mac.sh --schedule 2 09:00` | Run `daily.sh` every day at 09:00 (2 public Shorts), via launchd |

Each question in `shorts/questions.json` moves through `todo → made → rendered → published` (with `videoId`).
A failed run leaves the question at its last good step, so re-running `next.mjs` picks it up again.
The picker rotates categories (space, animals, body…), so the channel stays varied.

## Making more questions
`node shorts/factory/gen-questions.mjs --per 60` tops every category up to 60 with Claude, de-duplicating against
the whole bank. `--import <dir>` merges hand-written `<category>.json` files instead.

## Things to know
- **Time & cost per Short:** the Claude step takes about 5–15 min and uses your Claude plan (Opus by default; `--model sonnet` is cheaper and lower quality).
  Rendering takes a few minutes on Apple Silicon, and the upload about 15 MB.
- **YouTube API quota:** the default project quota is 10,000 units/day and an upload costs about 1,600, so it's **at most ~6 uploads a day**.
  Two a day is a healthy pace.
- **Audience:** uploads are set to *not* made for kids (owner's decision). YouTube/FTC judge "made for kids" by the content, so YouTube may reclassify videos; pass `--made-for-kids` to upload.mjs to opt a video in.
- **Review:** YouTube demonetises "mass-produced, repetitive" channels. The episodes are individually written, but skim the first
  dozen (private uploads) before you switch the schedule to public, and keep an eye on `notes` in each `meta.json`.
- The Mac must be awake at the scheduled time (`setup-mac.sh --schedule` prints a `pmset` command for that).
- Voice: `en-US-AvaNeural` at +4%. Change it per run with `DW_VOICE=en-US-AnaNeural DW_RATE=+15% node shorts/factory/next.mjs`.
