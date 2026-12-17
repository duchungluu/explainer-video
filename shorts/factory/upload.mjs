#!/usr/bin/env node
// Upload a rendered episode to DaddyWhy? (DW_LANG=vi → the Vietnamese channel) using <episode>/meta.json, or update the metadata of an
// already-uploaded one (--meta-only). Audience: NOT made for kids by default (owner's choice, 2026-12-16);
// set "madeForKids": true in meta.json or pass --made-for-kids to change it per video.
//   node shorts/factory/upload.mjs <id> [--privacy private|unlisted|public] [--publish-at 2027-01-01T09:00:00Z] [--meta-only]
import fs from "node:fs";
import path from "node:path";
import { REPO, PROFILE, arg, has, episodeDir, getQuestion, updateQuestion, rel } from "./lib.mjs";
import { accessToken, yt, myChannel } from "../../tools/youtube/lib.mjs";

const q = getQuestion(process.argv[2]);
const dir = episodeDir(q);
const meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8"));
const privacy = arg("--privacy", meta.privacy || "private");
const publishAt = arg("--publish-at", null);

const ch = await myChannel(); // refuses to continue if the token isn't the DaddyButWhy? channel
const snippet = {
  title: meta.title.slice(0, 100),
  description: meta.description.slice(0, 4900),
  tags: meta.tags,
  categoryId: "27", // Education
  defaultLanguage: PROFILE.language,
  defaultAudioLanguage: PROFILE.language,
};
const status = {
  privacyStatus: publishAt ? "private" : privacy,
  ...(publishAt ? { publishAt } : {}),
  selfDeclaredMadeForKids: has("--made-for-kids") || meta.madeForKids === true,
  embeddable: true,
  license: "youtube",
};

if (has("--meta-only")) {
  if (!q.videoId) throw new Error("no videoId recorded for this question - upload it first");
  const v = await yt("PUT", "videos", { query: { part: "snippet,status" }, body: { id: q.videoId, snippet, status } });
  updateQuestion(q.id, { privacy: v.status.privacyStatus });
  console.log(`updated https://youtu.be/${v.id}: "${v.snippet.title}" (${v.status.privacyStatus})`);
  process.exit(0);
}
if (q.videoId) throw new Error(`already uploaded as https://youtu.be/${q.videoId} - use --meta-only to change metadata`);

const file = path.join(dir, "out", `${q.id}-9x16.mp4`);
const video = fs.existsSync(file) ? file : q.video && path.join(REPO, q.video);
if (!video || !fs.existsSync(video)) throw new Error(`no rendered MP4 (${rel(file)}) - run render.mjs first`);
const bytes = fs.readFileSync(video);

const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${await accessToken()}`,
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Length": String(bytes.length),
    "X-Upload-Content-Type": "video/mp4",
  },
  body: JSON.stringify({ snippet, status }),
});
if (!start.ok) throw new Error(`could not start upload ${start.status}: ${await start.text()}`);
const put = await fetch(start.headers.get("location"), {
  method: "PUT",
  headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "video/mp4", "Content-Length": String(bytes.length) },
  body: bytes,
});
if (!put.ok) throw new Error(`upload failed ${put.status}: ${(await put.text()).slice(0, 400)}`);
const v = await put.json();
updateQuestion(q.id, { status: "published", videoId: v.id, privacy: status.privacyStatus, uploadedTo: ch.snippet.customUrl });
console.log(`UPLOADED https://youtu.be/${v.id} to ${ch.snippet.title} (${status.privacyStatus}${publishAt ? `, publishes ${publishAt}` : ""})`);
