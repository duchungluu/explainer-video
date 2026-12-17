// Apply channel-level settings to DaddyButWhy? from shorts/factory/channel.json
// (description, keywords, language, country, Made for Kids default). The channel NAME and handle can only be
// changed in YouTube Studio. Usage: node tools/youtube/channel.mjs [--dry-run]
import fs from "node:fs";
import { yt, myChannel } from "./lib.mjs";

const LANG = (process.env.DW_LANG || "en").toLowerCase();
const cfg = JSON.parse(fs.readFileSync(new URL(`../../shorts/factory/${LANG === "en" ? "channel.json" : `channel-${LANG}.json`}`, import.meta.url), "utf8"));
const c = await myChannel();
const body = {
  id: c.id,
  brandingSettings: {
    ...c.brandingSettings,
    channel: { ...c.brandingSettings?.channel, description: cfg.description, keywords: cfg.keywords, defaultLanguage: cfg.defaultLanguage, country: cfg.country },
  },
};
if (process.argv.includes("--dry-run")) { console.log(JSON.stringify(body, null, 2)); process.exit(0); }
await yt("PUT", "channels", { query: { part: "brandingSettings" }, body });
await yt("PUT", "channels", { query: { part: "status" }, body: { id: c.id, status: { selfDeclaredMadeForKids: cfg.madeForKids } } });
const after = await myChannel();
console.log(`updated ${after.snippet.title}: madeForKids=${after.status.madeForKids}, keywords=${after.brandingSettings.channel.keywords}`);
