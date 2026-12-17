// DaddyButWhy? kids kit — the shared look of every episode (extracted from shorts/why-earth-round).
// Flat-vector cartoon on a deep-indigo starfield, friendly faces on everything, word-pop captions.
//
// Usage inside an episode index.html:
//   import * as K from "/shorts/_kit/kidkit.js";
//   import { WORDS, NARRATION, VOICE, VOICE_DURATION, RATE } from "./words.js";
//   const st = K.createEpisode({ id, title, WORDS, NARRATION, VOICE, RATE, VOICE_DURATION, events, bgm });
//   K.run(st, SCENES)   // SCENES = [{ start, end, cut?, draw(t), ui(t) }]
//
// Layout values (W, H, P, u, S, cx, cy) are live exports refreshed every frame — read them as K.W, K.cx …
//   P = portrait (9:16), u = min(W,H)/1080, S = staging scale (1 portrait, 0.82 landscape),
//   (cx, cy) = the hero position (upper-middle in portrait, captions live below it).
import { ExplainerStage } from "/core/runtime/stage.js";
import { TAU, lerp, clamp, smoothstep, Easing, createRng, withAlpha, lerpColor } from "/core/runtime/motion.js";

export { TAU, lerp, clamp, smoothstep, Easing, createRng, withAlpha, lerpColor };

// Guard: float rounding at fade/scale ends can give tiny negative radii (e.g. -3e-14), which make
// arc()/ellipse() throw and kill a whole render. Clamp negatives to 0 for every episode.
if (globalThis.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.__dwArcGuard) {
  const P = CanvasRenderingContext2D.prototype, arc0 = P.arc, ell0 = P.ellipse;
  P.arc = function (x, y, r, ...rest) { return arc0.call(this, x, y, r > 0 ? r : 0, ...rest); };
  P.ellipse = function (x, y, rx, ry, ...rest) { return ell0.call(this, x, y, rx > 0 ? rx : 0, ry > 0 ? ry : 0, ...rest); };
  const rr0 = P.roundRect;
  if (rr0) P.roundRect = function (x, y, w, h, r, ...rest) {
    const c = (v) => (typeof v === "number" ? (v > 0 ? v : 0) : v);
    return rr0.call(this, x, y, w, h, Array.isArray(r) ? r.map(c) : c(r), ...rest);
  };
  P.__dwArcGuard = true;
}

const { sin, cos, PI, abs, pow, max, min } = Math;
// Language from <html lang>. Arial Rounded has no Vietnamese diacritics, so "vi" episodes use the bundled
// Nunito (OFL, rounded, full Vietnamese) and the first frame waits for it to load (see run()).
export const LANG = (globalThis.document?.documentElement?.lang || "en").toLowerCase();
const VI = LANG.startsWith("vi");
export const FONT = VI ? '"DW Nunito", "Segoe UI", Arial, sans-serif' : '"Arial Rounded MT Bold", "Nunito", "Segoe UI", Arial, sans-serif';
const fontReady = VI && globalThis.FontFace
  ? new FontFace("DW Nunito", "url(/shorts/_kit/fonts/Nunito.ttf)", { weight: "200 1000" }).load()
      .then((f) => { document.fonts.add(f); }, (e) => console.error("kidkit: Nunito failed to load", e))
  : Promise.resolve();
export const C = {
  INK: "#16123A", GOLD: "#FFD349", CORAL: "#FF5770", CYAN: "#56FFE8", WHITE: "#FFFFFF", PINK: "#ED278F",
  MINT: "#A5D6BE", LEMON: "#F8FD55", PURPLE: "#7B4FC9", ORANGE: "#FFB13C",
  OCEAN: "#2FA8E8", OCEAN_RIM: "#1A6BAE", LAND: "#5CD67A", LAND_HI: "#9BEA8F", SKY: "#78EBF9",
  ROCK: "#9A8172", ROCK_RIM: "#5B4846", SUN: "#FFD349", MOON: "#D2CFE2",
};

export let st, g, W, H, P, u, S, cx, cy;

const rng = createRng("daddywhyyy-kit");
const STARS = Array.from({ length: 240 }, () => [rng(), rng(), rng(), rng()]);
const CONTINENTS = [
  [0.15, -0.38, 0.3], [0.45, -0.22, 0.26], [0.32, 0.1, 0.22], [0.55, 0.38, 0.18],
  [2.3, -0.3, 0.32], [2.65, 0.05, 0.25], [2.85, 0.4, 0.2],
  [4.2, -0.12, 0.28], [4.45, 0.25, 0.2], [3.95, -0.42, 0.2],
];

// ── Episode setup ────────────────────────────────────────────────────────────
// WORDS: [[displayText, start, end], …] from words.js (punctuation already attached by the factory sync).
export function buildCues(WORDS, { maxWords = 3, maxChars = 18 } = {}) {
  const words = WORDS.map(([text, start, end]) => ({ text, start, end }));
  const groups = [];
  let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const chars = cur.map((x) => x.text).join(" ").length;
    const nextChars = words[i + 1] ? chars + 1 + words[i + 1].text.length : 0;
    const gap = words[i + 1] ? words[i + 1].start - w.end : 9;
    if (/[.!?,;:…]$/.test(w.text) || cur.length >= maxWords || nextChars > maxChars || gap > 0.45) {
      groups.push(cur);
      cur = [];
    }
  });
  if (cur.length) groups.push(cur);
  return groups.map((ws, i) => {
    const next = groups[i + 1]?.[0];
    const last = ws[ws.length - 1];
    const end = next ? Math.min(next.start, last.end + 0.55) : last.end + 0.6;
    return { start: ws[0].start, end, words: ws, text: ws.map((w) => w.text).join(" ") };
  });
}

export function createEpisode({ id, title, WORDS, NARRATION, VOICE, RATE = "+0%", VOICE_DURATION, events = [], bgm = "bento_warm", tail = 1.4, chapters = [] }) {
  const cues = buildCues(WORDS);
  const duration = Math.ceil((VOICE_DURATION + tail) * 10) / 10;
  st = new ExplainerStage({
    id, title, fps: 30, duration, bg: "#1B1846", chapters,
    captions: cues.map(({ start, end, text }) => ({ start, end, text })),
    events: events.map((e) => (Array.isArray(e) ? { t: e[0], sfx: e[1], ...(e[2] ? { gain: e[2] } : {}) } : e)),
  });
  st.meta.bgm = bgm;
  st.meta.lang = "en";
  st.meta.narration = NARRATION;
  st.meta.voice = VOICE;
  st.meta.rate = RATE;
  st.cues = cues;
  g = st.ctx;
  frameSetup();
  return st;
}

export function frameSetup() {
  ({ W, H, isPortrait: P } = st);
  u = min(W, H) / 1080;
  S = P ? 1 : 0.82;
  cx = W / 2;
  cy = P ? H * 0.42 : H * 0.47;
}

// Find the time a word is spoken: wordAt("ball") → start seconds of the first "ball" (nth for repeats).
export function wordAt(WORDS, word, nth = 1) {
  const k = word.normalize("NFC").toLowerCase();
  let seen = 0;
  for (const [text, start] of WORDS) {
    if (text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}']/gu, "") === k && ++seen === nth) return start;
  }
  throw new Error(`word "${word}" (#${nth}) not in narration`);
}

// ── Timing helpers ───────────────────────────────────────────────────────────
export const pop = (t, t0, d = 0.4) => Easing.easeOutBack(clamp((t - t0) / d));
export const bump = (t, t0, d = 0.35) => sin(PI * clamp((t - t0) / d));
export const fadeWindow = (t, t0, t1, f = 0.3) => smoothstep(t0, t0 + f, t) * (1 - smoothstep(t1 - f, t1, t));

// ── Drawing primitives ───────────────────────────────────────────────────────
export function disc(x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, max(0, r), 0, TAU);
  g.fill();
}
export function ellipse(x, y, rx, ry, color, rot = 0) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, max(0.1, rx), max(0.1, ry), rot, 0, TAU);
  g.fill();
}
export function roundRect(x, y, w, h, r, color, stroke = null, lw = 0) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = color;
  g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function sparkle(x, y, r, color = "#FFF6C8") {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - PI / 2;
    const rr = i % 2 ? r * 0.28 : r;
    g.lineTo(x + cos(a) * rr, y + sin(a) * rr);
  }
  g.closePath();
  g.fill();
}
export function glow(x, y, r, color, alpha = 0.5) {
  if (!(r > 0.5) || !(alpha > 0.001)) return; // eased radii can dip below 0 (easeOutBack/elastic), which throws
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, withAlpha(color, alpha));
  grd.addColorStop(1, withAlpha(color, 0));
  g.fillStyle = grd;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
// Chunky outlined cartoon arrow from (x0,y0) to the head at (x1,y1).
export function arrow(x0, y0, x1, y1, w, color = C.CYAN, alpha = 1) {
  if (alpha <= 0.01) return;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const head = w * 2.4;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = C.INK;
  g.lineWidth = w + 8 * u;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - cos(a) * head * 0.6, y1 - sin(a) * head * 0.6);
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - cos(a - 0.5) * head, y1 - sin(a - 0.5) * head);
  g.lineTo(x1 - cos(a + 0.5) * head, y1 - sin(a + 0.5) * head);
  g.closePath();
  g.lineJoin = "round";
  g.lineWidth = 8 * u;
  g.strokeStyle = C.INK;
  g.stroke();
  g.fillStyle = color;
  g.fill();
  g.restore();
}
// Dashed, moving line (air flow, a path, an invisible pull …).
export function flowLine(points, t, color = C.CYAN, alpha = 0.8, width = 7) {
  g.save();
  g.globalAlpha *= alpha;
  g.setLineDash([18 * u, 16 * u]);
  g.lineDashOffset = -t * 90 * u;
  g.lineCap = "round";
  g.strokeStyle = color;
  g.lineWidth = width * u;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.restore();
}

// Superellipse with lumps: n=2 circle, big n → square (corners on diagonals); lump>0 = bumpy rock.
export function radiusAt(a, n, lump, seed) {
  const c = abs(cos(a)), s = abs(sin(a));
  const sr = n <= 2.001 ? 1 : pow(pow(c, n) + pow(s, n), -1 / n);
  const b = lump ? lump * (0.55 * sin(3 * a + seed) + 0.35 * sin(5 * a + seed * 2.1) + 0.25 * sin(9 * a + seed * 0.7)) : 0;
  return sr * (1 + b);
}
export function shapePath(x, y, R, n, lump, seed, rot = 0) {
  g.beginPath();
  const N = 144;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    const r = R * radiusAt(a, n, lump, seed);
    const px = x + r * cos(a + rot), py = y + r * sin(a + rot);
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath();
}

// Cartoon face. s = scale (1 ≈ a 200px-radius character). mouth: smile | grin | wow | worry | flat | tongue
export function face(x, y, s, o = {}) {
  if (!(s > 0.005)) return; // nothing to draw (and arc() throws on negative radii)
  const { mouth = "smile", blink = 0, look = 0, lookY = 0, cheeks = true } = o;
  const ex = 64 * s, ey = -18 * s, er = 30 * s;
  for (const side of [-1, 1]) {
    const open = 1 - 0.92 * blink;
    ellipse(x + side * ex, y + ey, er, er * 1.18 * open, C.WHITE);
    if (open > 0.3) {
      disc(x + side * ex + look * 11 * s, y + ey + 5 * s + lookY * 9 * s, 17 * s, C.INK);
      disc(x + side * ex + look * 11 * s + 6 * s, y + ey - 2 * s + lookY * 9 * s, 6 * s, C.WHITE);
    }
    if (cheeks) ellipse(x + side * 100 * s, y + 34 * s, 22 * s, 13 * s, withAlpha(C.CORAL, 0.55));
  }
  g.save();
  g.lineCap = "round";
  g.strokeStyle = C.INK;
  g.lineWidth = 10 * s;
  if (mouth === "smile") {
    g.beginPath();
    g.arc(x, y + 22 * s, 38 * s, 0.18 * PI, 0.82 * PI);
    g.stroke();
  } else if (mouth === "grin" || mouth === "tongue") {
    g.fillStyle = C.INK;
    g.beginPath();
    g.arc(x, y + 22 * s, 44 * s, 0.05 * PI, 0.95 * PI);
    g.closePath();
    g.fill();
    ellipse(x, y + 52 * s, 20 * s, 10 * s, C.CORAL);
  } else if (mouth === "wow") {
    ellipse(x, y + 44 * s, 22 * s, 28 * s, C.INK);
    ellipse(x, y + 58 * s, 13 * s, 9 * s, C.CORAL);
  } else if (mouth === "worry") {
    g.beginPath();
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      g.lineTo(x + (k - 0.5) * 70 * s, y + 46 * s + sin(k * TAU * 1.5) * 7 * s);
    }
    g.stroke();
  } else if (mouth === "flat") {
    g.beginPath();
    g.moveTo(x - 30 * s, y + 44 * s);
    g.lineTo(x + 30 * s, y + 44 * s);
    g.stroke();
  }
  g.restore();
}

// A round-ish character body. rock=1 grey-brown space rock, rock=0 blue Earth with land.
// Pass fill/rim to make any blob character (a raindrop, a cell, a seed…): body(x,y,R,{fill:"#9BEA8F", rim:"#3C9A5A", faceOn:true})
export function body(x, y, R, o = {}) {
  const { n = 2, lump = 0, seed = 1, rot = 0, rock = 0, spin = 0, faceOn = false, faceOpts = {}, alpha = 1, fill = null, rim = null } = o;
  if (R <= 0.5 || alpha <= 0.01) return;
  g.save();
  g.globalAlpha *= alpha;
  const earth = fill ? 0 : 1 - rock;
  shapePath(x, y, R, n, lump, seed, rot);
  g.fillStyle = fill || lerpColor(C.OCEAN, C.ROCK, rock);
  g.fill();
  g.save();
  g.clip();
  if (earth > 0.01) {
    g.globalAlpha *= earth;
    for (const [lon, lat, r] of CONTINENTS) {
      const a = lon + spin;
      const c = cos(a);
      if (c < -0.25) continue;
      const px = x + R * sin(a) * cos(lat) * 0.96, py = y + R * sin(lat) * 1.02;
      ellipse(px, py, R * r * max(0.22, c), R * r * 0.82, C.LAND);
      ellipse(px - R * r * 0.25 * max(0.22, c), py - R * r * 0.22, R * r * 0.45 * max(0.22, c), R * r * 0.3, C.LAND_HI);
    }
    ellipse(x, y - R * 1.0, R * 0.5, R * 0.2, "#F2FBFF");
    ellipse(x, y + R * 1.02, R * 0.42, R * 0.16, "#F2FBFF");
    g.globalAlpha /= earth;
  }
  if (!fill && rock > 0.01) {
    g.globalAlpha *= rock;
    for (let i = 0; i < 6; i++) {
      const a = seed * 3 + i * 1.7, d = 0.25 + 0.5 * ((i * 0.37 + seed) % 1);
      disc(x + cos(a) * R * d, y + sin(a) * R * d, R * (0.09 + 0.05 * (i % 3)), "rgba(40,28,50,0.22)");
    }
    g.globalAlpha /= rock;
  }
  const grd = g.createRadialGradient(x - R * 0.4, y - R * 0.45, R * 0.1, x, y, R * 1.6);
  grd.addColorStop(0, "rgba(255,255,255,0.22)");
  grd.addColorStop(0.55, "rgba(255,255,255,0)");
  grd.addColorStop(1, "rgba(10,6,40,0.45)");
  g.fillStyle = grd;
  g.fillRect(x - R * 2, y - R * 2, R * 4, R * 4);
  g.restore();
  shapePath(x, y, R, n, lump, seed, rot);
  g.lineWidth = max(3, R * 0.04);
  g.strokeStyle = rim || lerpColor(C.OCEAN_RIM, C.ROCK_RIM, rock);
  g.stroke();
  if (faceOn) face(x, y + R * 0.1, max(R, 95 * u) / 200, faceOpts);
  g.restore();
}

export function rockPoly(x, y, r, verts, rot, col, alpha = 1) {
  if (alpha <= 0.01 || r <= 0.5) return;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  verts.forEach((v, i) => {
    const a = rot + (i / verts.length) * TAU;
    const px = x + cos(a) * r * v, py = y + sin(a) * r * v;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  });
  g.closePath();
  g.fillStyle = col;
  g.fill();
  g.lineWidth = max(2, r * 0.08);
  g.strokeStyle = "rgba(40,28,60,0.55)";
  g.stroke();
  disc(x - r * 0.25, y - r * 0.28, r * 0.24, "rgba(255,255,255,0.2)");
  disc(x + r * 0.22, y + r * 0.18, r * 0.17, "rgba(30,20,50,0.25)");
  g.restore();
}

export function sun(x, y, R, t, k = 1, faceOpts = { mouth: "smile" }) {
  if (k <= 0.01) return;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  glow(0, 0, R * 2.2, C.ORANGE, 0.5);
  g.rotate(t * 0.3);
  for (let i = 0; i < 14; i++) {
    g.rotate(TAU / 14);
    g.fillStyle = C.ORANGE;
    g.beginPath();
    g.moveTo(R * 1.08, -R * 0.13);
    g.lineTo(R * 1.42, 0);
    g.lineTo(R * 1.08, R * 0.13);
    g.closePath();
    g.fill();
  }
  g.restore();
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  disc(0, 0, R, C.SUN);
  glow(-R * 0.3, -R * 0.35, R * 0.9, "#FFFFFF", 0.35);
  g.lineWidth = R * 0.05;
  g.strokeStyle = "#F08A24";
  g.beginPath();
  g.arc(0, 0, R, 0, TAU);
  g.stroke();
  if (faceOpts) face(0, R * 0.08, R / 200, faceOpts);
  g.restore();
}

export function moon(x, y, R, k = 1, faceOpts = { mouth: "smile" }) {
  if (k <= 0.01) return;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  disc(0, 0, R, C.MOON);
  disc(-R * 0.35, -R * 0.3, R * 0.22, "#ABA7C4");
  disc(R * 0.4, R * 0.25, R * 0.16, "#ABA7C4");
  disc(-R * 0.1, R * 0.5, R * 0.11, "#ABA7C4");
  g.lineWidth = R * 0.06;
  g.strokeStyle = "#8D88AB";
  g.beginPath();
  g.arc(0, 0, R, 0, TAU);
  g.stroke();
  if (faceOpts) face(0, R * 0.12, (R * 1.4) / 200, faceOpts);
  g.restore();
}

export function burst(x, y, t, t0, R, color = "#FFF6C8") {
  const q = clamp((t - t0) / 0.7);
  if (q <= 0 || q >= 1) return;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.2;
    const d = R * (0.9 + 0.8 * Easing.easeOutCubic(q));
    sparkle(x + cos(a) * d, y + sin(a) * d, 22 * u * (1 - q) * (i % 2 ? 0.6 : 1), color);
  }
}

// ── Backgrounds ──────────────────────────────────────────────────────────────
export function spaceBackground(t) {
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#17143F");
  grd.addColorStop(1, "#2C2468");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  glow(W * 0.2 + 30 * sin(t * 0.1), H * 0.22, W * 0.7, C.PURPLE, 0.28);
  glow(W * 0.88, H * 0.72, W * 0.6, "#2EC4C9", 0.16);
  glow(W * 0.6, H * 0.06, W * 0.5, C.PINK, 0.14);
  stars(t);
}
export function stars(t, alpha = 1) {
  for (const [a, b, c, d] of STARS) {
    const px = ((a + t * 0.004 * (0.3 + c)) % 1) * W;
    const py = b * H;
    const tw = 0.45 + 0.55 * (0.5 + 0.5 * sin(t * (1 + 3 * d) + a * 40));
    if (c > 0.93) sparkle(px, py, (6 + 6 * c) * u * tw, withAlpha("#FFF6C8", 0.9 * alpha));
    else disc(px, py, (1 + 2.6 * c * c * c) * u, withAlpha("#FFFFFF", 0.7 * tw * alpha));
  }
}
// Daytime sky with a horizon (for weather, animals, plants…). ground = fraction of height where grass starts.
export function skyBackground(t, { ground = 0.68, top = "#5FD3F5", bottom = "#BDF4FF", grass = "#5CD67A", grassDark = "#3FB463" } = {}) {
  const grd = g.createLinearGradient(0, 0, 0, H * ground);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) cloud(((i * 0.31 + t * 0.012 * (1 + i * 0.3)) % 1.3 - 0.15) * W, H * (0.08 + 0.07 * i), (60 + 25 * (i % 2)) * u);
  g.fillStyle = grassDark;
  g.beginPath();
  g.moveTo(0, H);
  for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * W, H * ground + sin(i * 0.9) * 14 * u);
  g.lineTo(W, H);
  g.closePath();
  g.fill();
  g.fillStyle = grass;
  g.fillRect(0, H * ground + 26 * u, W, H);
}
export function cloud(x, y, r, color = "#FFFFFF", alpha = 0.95) {
  g.save();
  g.globalAlpha *= alpha;
  for (const [dx, dy, k] of [[-1.1, 0.2, 0.7], [-0.4, -0.25, 0.95], [0.45, -0.1, 0.85], [1.15, 0.25, 0.6]]) disc(x + dx * r, y + dy * r, r * k, color);
  ellipse(x, y + r * 0.35, r * 1.7, r * 0.45, color);
  g.restore();
}
// Deep-ocean backdrop.
export function seaBackground(t) {
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#1D7FC4");
  grd.addColorStop(1, "#0B2A5C");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) {
    const x = ((i * 0.23 + t * 0.01) % 1) * W;
    g.save();
    g.globalAlpha = 0.08;
    g.fillStyle = "#FFFFFF";
    g.beginPath();
    g.moveTo(x - 40 * u, 0);
    g.lineTo(x + 40 * u, 0);
    g.lineTo(x + 160 * u, H);
    g.lineTo(x - 20 * u, H);
    g.closePath();
    g.fill();
    g.restore();
  }
  for (const [a, b, c] of STARS.slice(0, 60)) disc(a * W, H - ((b + t * 0.05 * (0.5 + c)) % 1) * H, (3 + 6 * c) * u, "rgba(220,245,255,0.35)");
}

// ── Lettering (draw OUTSIDE the camera; registered for readcheck) ────────────
export const topY = () => (P ? 300 : 120);
export function label(text, x, y, t, t0, t1, { size = 72, color = C.WHITE } = {}) {
  if (t < t0 || t > t1) return;
  const k = pop(t, t0, 0.4);
  const out = 1 - smoothstep(t1 - 0.25, t1, t);
  if (k <= 0.01 || out <= 0.01) return;
  g.save();
  g.translate(x, y);
  g.scale(max(0.01, k), max(0.01, k));
  st.drawText(text, 0, 0, {
    size, weight: 900, family: FONT, color, align: "center", baseline: "middle",
    strokeColor: C.INK, strokeWidth: size * 0.22, alpha: out, maxWidth: st.safe.w - 20, role: "label",
  });
  g.restore();
}
// The big headline at the top of a beat (≤ 4 words, CAPS reads best).
export const headline = (text, t, t0, t1, color = C.GOLD, size) => label(text, cx, topY(), t, t0, t1, { size: size ?? (P ? 92 : 80), color });

export function drawCaption(t) {
  const c = st.cues.find((q) => t >= q.start && t < q.end);
  if (!c) return;
  const size = P ? 84 : 68;
  const y = P ? H * 0.735 : H - 140;
  g.save();
  g.font = `900 ${size}px ${FONT}`;
  const widths = c.words.map((w) => g.measureText(w.text).width);
  const space = size * 0.46;
  const total = widths.reduce((a, b) => a + b, 0) + space * (c.words.length - 1);
  const k = min(1, (st.safe.w - 40) / total);
  const enter = clamp((t - c.start) / 0.14);
  let x = cx - (total * k) / 2;
  c.words.forEach((w, i) => {
    const wk = widths[i] * k;
    const nextStart = c.words[i + 1]?.start ?? c.end;
    const active = t >= w.start && t < nextStart;
    const s = (1 + 0.14 * bump(t, w.start, 0.28)) * k * lerp(0.85, 1, enter);
    g.save();
    g.translate(x + wk / 2, y);
    g.scale(s, s);
    st.drawText(w.text, 0, 0, {
      size, weight: 900, family: FONT, color: active ? C.GOLD : C.WHITE, align: "center", baseline: "middle",
      strokeColor: C.INK, strokeWidth: 18, alpha: enter, role: "caption",
    });
    g.restore();
    x += wk + space * k;
  });
  g.restore();
}

// ── Main loop ────────────────────────────────────────────────────────────────
// SCENES: [{ start, end, cut = true, bg(t)?, draw(t), ui(t)? }]. cut:false = continuous shot (no punch/flash).
export function run(stage, SCENES, { background = spaceBackground } = {}) {
  fontReady.then(() => stage.start((t) => {
    frameSetup();
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    let i = SCENES.findIndex((s) => t >= s.start && t < s.end);
    if (i < 0) i = SCENES.length - 1;
    const sc = SCENES[i];
    (sc.bg || background)(t);
    const isCut = i > 0 && sc.cut !== false;
    const punch = isCut ? 1 + 0.07 * (1 - Easing.easeOutCubic(clamp((t - sc.start) / 0.5))) : 1;
    const drift = 1 + 0.025 * sin(t * 0.35);
    stage.useCamera({ zoom: punch * drift, t }, () => sc.draw(t));
    if (isCut) {
      const f = 1 - clamp((t - sc.start) / 0.18);
      if (f > 0) {
        g.fillStyle = withAlpha("#FFFFFF", 0.3 * f);
        g.fillRect(0, 0, W, H);
      }
    }
    sc.ui?.(t);
    drawCaption(t);
    g.restore();
  }));
}
