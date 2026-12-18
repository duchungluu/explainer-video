// YouTube Data API helper for the DaddyButWhy? channel.
// The OAuth client is shared (~/.youtube/client_secret.json); this channel has its OWN refresh token
// (~/.youtube/token-daddyexplainkid.json) so it never touches other channels' tokens. Nothing secret lives in the repo.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const YT_DIR = path.join(os.homedir(), ".youtube");
// One entry per language track (DW_LANG). Channel IDs are permanent; handles and titles can be renamed in Studio.
// A track may have its own OAuth client (its own Google Cloud project = its own 10k/day upload quota):
// drop it at ~/.youtube/client_secret-<lang>.json and it is used automatically.
export const CHANNELS = {
  en: { id: "UCD72gXNgAV4sJuSBZf_uwhg", token: "token-daddyexplainkid.json", name: "Daddy Why?" },
  vi: { id: "UCViDNsYf7Nq40RG85r7n_IQ", token: "token-daddywhy-vi.json", name: "Ba Ơi Tại Sao?" },
};
export const LANG = (process.env.DW_LANG || "en").toLowerCase();
const CH = CHANNELS[LANG];
if (!CH) throw new Error(`no YouTube channel configured for DW_LANG=${LANG}`);
const ownClient = path.join(YT_DIR, `client_secret-${LANG}.json`);
export const CLIENT_FILE = process.env.YT_CLIENT_FILE || (fs.existsSync(ownClient) ? ownClient : path.join(YT_DIR, "client_secret.json"));
export const TOKEN_FILE = process.env.YT_TOKEN_FILE || path.join(YT_DIR, CH.token);
export const EXPECTED_CHANNEL_ID = process.env.YT_EXPECTED_CHANNEL_ID || CH.id;
export const CHANNEL_NAME = CH.name;
export const SCOPES = ["https://www.googleapis.com/auth/youtube"];

export function loadClient() {
  const j = JSON.parse(fs.readFileSync(CLIENT_FILE, "utf8"));
  const c = j.installed ?? j.web;
  return { id: c.client_id, secret: c.client_secret, tokenUri: c.token_uri };
}

export function saveToken(t) {
  fs.mkdirSync(YT_DIR, { recursive: true });
  fs.writeFileSync(TOKEN_FILE, JSON.stringify(t, null, 2), { mode: 0o600 });
}

export async function accessToken() {
  if (!fs.existsSync(TOKEN_FILE)) throw new Error(`no token at ${TOKEN_FILE} - run: node tools/youtube/auth.mjs`);
  const client = loadClient();
  const t = JSON.parse(fs.readFileSync(TOKEN_FILE, "utf8"));
  if (t.access_token && t.expires_at > Date.now() + 60_000) return t.access_token;
  const res = await fetch(client.tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, refresh_token: t.refresh_token, grant_type: "refresh_token" }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`token refresh failed: ${j.error} ${j.error_description ?? ""} (run: DW_LANG=${LANG} node tools/youtube/auth.mjs)`);
  saveToken({ ...t, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 });
  return j.access_token;
}

export async function yt(method, endpoint, { query, body } = {}) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
  for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = res.status === 204 ? {} : await res.json();
  if (!res.ok) throw new Error(`${method} ${endpoint} -> ${res.status}: ${JSON.stringify(j.error?.errors ?? j.error ?? j)}`);
  return j;
}

// Refuse to write to the wrong channel (the shared OAuth client can sign in to any of the user's channels).
export async function myChannel({ requireExpected = true } = {}) {
  const r = await yt("GET", "channels", { query: { part: "snippet,statistics,status,brandingSettings", mine: "true" } });
  const c = r.items?.[0];
  if (!c) throw new Error("signed in, but this Google identity has no YouTube channel");
  if (requireExpected && c.id !== EXPECTED_CHANNEL_ID) {
    throw new Error(`token is for ${c.snippet.title} (${c.snippet.customUrl || ""} ${c.id}), expected channel ${EXPECTED_CHANNEL_ID} - re-run auth.mjs and pick the right channel`);
  }
  return c;
}
