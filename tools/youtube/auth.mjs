// One-time sign-in for a DaddyWhy? channel (PKCE + loopback); DW_LANG=vi signs in the Vietnamese channel. Approve in a browser on THIS machine,
// and when Google asks "Choose an account or brand account", pick DaddyButWhy?.
import crypto from "node:crypto";
import http from "node:http";
import { spawn } from "node:child_process";
import { SCOPES, TOKEN_FILE, CHANNEL_NAME, loadClient, saveToken } from "./lib.mjs";

const client = loadClient();
const verifier = crypto.randomBytes(48).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
const state = crypto.randomBytes(16).toString("hex");
let redirectUri;

function openUrl(u) {
  const cmd = process.platform === "win32" ? ["cmd", ["/c", "start", "", u.replace(/&/g, "^&")]] : [process.platform === "darwin" ? "open" : "xdg-open", [u]];
  spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }).unref();
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  if (u.pathname !== "/callback") return res.writeHead(404).end();
  const fail = (msg) => { res.writeHead(400, { "Content-Type": "text/plain" }).end(msg); console.error(msg); server.close(); process.exitCode = 1; };
  if (u.searchParams.get("state") !== state) return fail("state mismatch - try again");
  if (u.searchParams.get("error")) return fail(`Google returned: ${u.searchParams.get("error")}`);
  const tokenRes = await fetch(client.tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: u.searchParams.get("code"), client_id: client.id, client_secret: client.secret, redirect_uri: redirectUri, grant_type: "authorization_code", code_verifier: verifier }),
  });
  const t = await tokenRes.json();
  if (!tokenRes.ok || !t.refresh_token) return fail(`token exchange failed: ${t.error ?? "no refresh_token"} ${t.error_description ?? ""}`);
  saveToken({ refresh_token: t.refresh_token, access_token: t.access_token, expires_at: Date.now() + t.expires_in * 1000, scope: t.scope });
  res.writeHead(200, { "Content-Type": "text/html" }).end(`<h2>Signed in for ${CHANNEL_NAME}. You can close this tab.</h2>`);
  console.log(`SIGNED IN - token saved to ${TOKEN_FILE}`);
  server.close();
});

server.listen(0, "127.0.0.1", () => {
  redirectUri = `http://127.0.0.1:${server.address().port}/callback`;
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.search = new URLSearchParams({
    client_id: client.id, redirect_uri: redirectUri, response_type: "code", scope: SCOPES.join(" "),
    access_type: "offline", prompt: "select_account consent", code_challenge: challenge, code_challenge_method: "S256", state,
  }).toString();
  console.log(`Opening browser. If it doesn't open, visit:\n${auth}\n`);
  openUrl(auth.toString());
});
setTimeout(() => { console.error("timed out after 10 minutes"); process.exit(1); }, 600_000).unref();
