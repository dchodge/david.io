// Shared canvas UI for the "12 Days of MCMC" widgets.
// Picks up the site's --ink / --bg colours at every draw, so light and dark
// mode both work, including a toggle mid-run.

import { DATA, BOUNDS, sirCurve, chol2 } from "./garden.js";

// Festive palette: holly green, berry red, gold.
export const PALETTE = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#d4a017" };

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kids) e.append(k);
  return e;
}

// Theme-aware colours, read fresh at every draw so a light/dark toggle takes
// effect immediately. In dark mode the density ramp runs dark -> holly ->
// mint (so the dense parts glow), and the reds and greens are brightened.
export function isDark() {
  return document.body.classList.contains("dark");
}
function colours(node) {
  const cs = getComputedStyle(node);
  const dark = isDark();
  const ink = cs.getPropertyValue("--ink").trim() || (dark ? "#f2f2f2" : "#161616");
  const bg = cs.getPropertyValue("--bg").trim() || (dark ? "#121212" : "#ffffff");
  const muted = cs.getPropertyValue("--muted").trim() || (dark ? "#9a9a9a" : "#6e6e6e");
  return dark
    ? { dark, ink, bg, muted, green: "#1f6f43", peak: "#a8ecc2", line: "#62c98f", red: "#ff5a5f", gold: PALETTE.gold, halo: bg, rim: "#121212" }
    : { dark, ink, bg, muted, green: PALETTE.green, peak: PALETTE.deep, line: PALETTE.green, red: PALETTE.red, gold: PALETTE.gold, halo: PALETTE.deep, rim: "#ffffff" };
}

function hexToRgb(h) {
  const m = h.replace("#", "");
  const s = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// A canvas that tracks its CSS size and devicePixelRatio.
function makeCanvas(parent, aspect) {
  const c = el("canvas");
  parent.append(c);
  const ctx = c.getContext("2d");
  const api = { c, ctx, w: 0, h: 0, onResize: () => {} };
  const fit = () => {
    const w = parent.clientWidth;
    const h = Math.round(w * aspect);
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    c.style.width = w + "px";
    c.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    api.w = w; api.h = h;
    api.onResize();
  };
  new ResizeObserver(fit).observe(parent);
  fit();
  return api;
}

// --------------------------------------------------------------- garden -----

// Heatmap of the posterior ("pollen") with axes; converts between
// parameter space and pixels; draws the bee, its path and proposals.
export function gardenPanel(parent, g, { bounds = BOUNDS, labels = ["β (transmission rate)", "γ (recovery rate)"] } = {}) {
  const wrap = el("div", { class: "mcmc-garden" });
  parent.append(wrap);
  const cv = makeCanvas(wrap, 0.78);
  const pad = { l: 42, r: 16, t: 8, b: 34 };
  let col = colours(parent);

  // Pre-render the heatmap at grid resolution, scaled up "pixelated".
  // Rebuilt whenever the theme changes.
  const heat = document.createElement("canvas");
  heat.width = g.nx; heat.height = g.ny;
  const hctx = heat.getContext("2d");
  let heatKey = "";
  function buildHeat() {
  const img = hctx.createImageData(g.nx, g.ny);
  const bg = hexToRgb(col.bg), green = hexToRgb(col.green), deep = hexToRgb(col.peak);
  for (let j = 0; j < g.ny; j++) {
    for (let i = 0; i < g.nx; i++) {
      const lp = g.z[j * g.nx + i] - g.max;
      // Soft "pollen" shading: visible far out, darkest at the mode.
      // faint outer glow + a sharp core (lp - max ≈ -3 is the 95% contour)
      const v = Math.pow(Math.max(0, 1 + lp / 150), 6) * 0.3 + Math.exp(lp / 3) * 0.7;
      const k = 4 * ((g.ny - 1 - j) * g.nx + i);
      // white -> holly green -> deep green at the mode
      for (let ch = 0; ch < 3; ch++) {
        img.data[k + ch] = Math.round(v < 0.7
          ? bg[ch] + (green[ch] - bg[ch]) * (v / 0.7)
          : green[ch] + (deep[ch] - green[ch]) * ((v - 0.7) / 0.3));
      }
      img.data[k + 3] = 255;
    }
  }
  hctx.putImageData(img, 0, 0);
  heatKey = col.bg;
  }

  const pw = () => cv.w - pad.l - pad.r, ph = () => cv.h - pad.t - pad.b;
  const toPx = ([b, gm]) => [
    pad.l + (b - bounds.b[0]) / (bounds.b[1] - bounds.b[0]) * pw(),
    pad.t + (1 - (gm - bounds.g[0]) / (bounds.g[1] - bounds.g[0])) * ph(),
  ];
  const fromPx = (x, y) => [
    bounds.b[0] + (x - pad.l) / pw() * (bounds.b[1] - bounds.b[0]),
    bounds.g[0] + (1 - (y - pad.t) / ph()) * (bounds.g[1] - bounds.g[0]),
  ];

  function axes(ctx) {
    ctx.strokeStyle = col.ink; ctx.fillStyle = col.ink; ctx.lineWidth = 1;
    ctx.strokeRect(pad.l + 0.5, pad.t + 0.5, pw(), ph());
    ctx.font = "14px VT323, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let t = 0; t <= 4; t++) {
      const b = bounds.b[0] + t / 4 * (bounds.b[1] - bounds.b[0]);
      const [x] = toPx([b, bounds.g[0]]);
      ctx.fillText(b.toFixed(2), x, pad.t + ph() + 4);
    }
    ctx.fillText(labels[0], pad.l + pw() / 2, pad.t + ph() + 18);
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (let t = 0; t <= 4; t++) {
      const gm = bounds.g[0] + t / 4 * (bounds.g[1] - bounds.g[0]);
      const [, y] = toPx([bounds.b[0], gm]);
      ctx.fillText(gm.toFixed(2), pad.l - 4, y);
    }
    ctx.save();
    ctx.translate(11, pad.t + ph() / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center"; ctx.fillText(labels[1], 0, 0);
    ctx.restore();
  }

  function draw({ path = [], samples = [], bee = null, proposal = null, accepted = null, ellipse = null, street = null } = {}) {
    const ctx = cv.ctx;
    col = colours(parent);
    if (heatKey !== col.bg) buildHeat();
    ctx.clearRect(0, 0, cv.w, cv.h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(heat, pad.l, pad.t, pw(), ph());
    ctx.save();
    ctx.beginPath(); ctx.rect(pad.l, pad.t, pw(), ph()); ctx.clip();
    // every visited state, as small dots
    // every visited state is a red berry with a pale rim
    ctx.fillStyle = col.rim;
    for (const s of samples) { const [x, y] = toPx(s); ctx.fillRect(x - 1.75, y - 1.75, 3.5, 3.5); }
    ctx.fillStyle = col.red;
    for (const s of samples) { const [x, y] = toPx(s); ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2); }
    // recent path
    if (path.length > 1) {
      ctx.beginPath();
      path.forEach((p, i) => { const [x, y] = toPx(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.strokeStyle = col.halo; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = col.gold; ctx.lineWidth = 1.8; ctx.stroke();
    }
    // last proposal: dashed line + marker (filled = accepted, cross = rejected)
    if (proposal && bee) {
      const [bx, by] = toPx(bee), [px, py] = toPx(proposal);
      ctx.setLineDash([3, 3]); ctx.strokeStyle = col.ink; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = 2;
      if (accepted) { ctx.fillStyle = PALETTE.gold; ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 7); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(px - 4, py - 4); ctx.lineTo(px + 4, py + 4); ctx.moveTo(px + 4, py - 4); ctx.lineTo(px - 4, py + 4); ctx.strokeStyle = col.rim; ctx.lineWidth = 4.5; ctx.stroke(); ctx.strokeStyle = col.red; ctx.lineWidth = 2.5; ctx.stroke(); }
    }
    // proposal shape (1-sd ellipse), e.g. what an adaptive bee has learned
    if (ellipse) {
      const L = chol2(ellipse.cov), c = ellipse.center;
      ctx.beginPath();
      for (let k = 0; k <= 64; k++) {
        const t = (k / 64) * 2 * Math.PI, u = Math.cos(t), v = Math.sin(t);
        const [px, py] = toPx([c[0] + L[0][0] * u, c[1] + L[1][0] * u + L[1][1] * v]);
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = col.halo; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = col.gold; ctx.lineWidth = 2; ctx.stroke();
      ctx.setLineDash([]);
    }
    // a street: the line Santa may move along (Gibbs), with the conditional
    // density along it drawn as a filled profile rising off the street
    if (street) {
      const K = street.p.length, h = (street.hi - street.lo) / K;
      const pt = (v) => (street.axis === 0 ? toPx([v, street.at]) : toPx([street.at, v]));
      const [ax, ay] = pt(street.lo), [bx, by] = pt(street.hi);
      ctx.setLineDash([2, 3]); ctx.strokeStyle = col.ink; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
      const amp = 0.22 * (street.axis === 0 ? ph() : pw());
      ctx.beginPath(); ctx.moveTo(ax, ay);
      for (let i = 0; i < K; i++) {
        const [x, y] = pt(street.lo + (i + 0.5) * h);
        street.axis === 0 ? ctx.lineTo(x, y - amp * street.p[i]) : ctx.lineTo(x + amp * street.p[i], y);
      }
      ctx.lineTo(bx, by); ctx.closePath();
      ctx.fillStyle = "rgba(212,160,23,0.28)"; ctx.fill();
      ctx.strokeStyle = col.halo; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 1.6; ctx.stroke();
    }
    if (bee) {
      const [x, y] = toPx(bee);
      ctx.font = "22px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🎅", x, y);
    }
    ctx.restore();
    axes(ctx);
  }

  return { canvas: cv.c, draw, toPx, fromPx, setOnResize: (f) => (cv.onResize = f) };
}

// ---------------------------------------------------------------- traces ----

export function tracePanel(parent, label, range) {
  const wrap = el("div", { class: "mcmc-trace" });
  parent.append(wrap);
  const cv = makeCanvas(wrap, 0.28);
  const pad = { l: 42, r: 6, t: 6, b: 16 };
  function draw(series) {
    const { ctx, w, h } = cv;
    const col = colours(parent);
    ctx.clearRect(0, 0, w, h);
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    ctx.strokeStyle = col.ink; ctx.fillStyle = col.ink; ctx.lineWidth = 1;
    ctx.strokeRect(pad.l + 0.5, pad.t + 0.5, pw, ph);
    ctx.font = "14px VT323, monospace";
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.fillText(range[1].toFixed(2), pad.l - 4, pad.t + 4);
    ctx.fillText(range[0].toFixed(2), pad.l - 4, pad.t + ph - 4);
    ctx.save(); ctx.translate(10, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center"; ctx.fillText(label, 0, 0); ctx.restore();
    ctx.textAlign = "right"; ctx.textBaseline = "top";
    ctx.fillText(`iteration ${series.length}`, pad.l + pw, pad.t + ph + 2);
    const n = series.length;
    if (n < 2) return;
    ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t, pw, ph); ctx.clip();
    ctx.beginPath();
    const step = Math.max(1, Math.floor(n / (pw * 2)));
    for (let i = 0; i < n; i += step) {
      const x = pad.l + (i / (n - 1)) * pw;
      const y = pad.t + (1 - (series[i] - range[0]) / (range[1] - range[0])) * ph;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = col.line; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  }
  return { draw };
}

// --------------------------------------------------------- epidemic curve ---

export function curvePanel(parent) {
  const wrap = el("div", { class: "mcmc-curve" });
  parent.append(wrap);
  const cv = makeCanvas(wrap, 0.55);
  const pad = { l: 42, r: 6, t: 8, b: 30 };
  const yMax = 400;
  const cache = new Map();
  const curve = (p) => {
    const key = p[0].toFixed(4) + "," + p[1].toFixed(4);
    if (!cache.has(key)) {
      if (cache.size > 400) cache.clear();
      cache.set(key, sirCurve(p[0], p[1]));
    }
    return cache.get(key);
  };
  // nUsed: how many days of data the model is fitted to (rest drawn faint).
  function draw(current, recent = [], nUsed = DATA.days.length) {
    const { ctx, w, h } = cv;
    const col = colours(parent);
    ctx.clearRect(0, 0, w, h);
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    const X = (t) => pad.l + (t / 14) * pw;
    const Y = (v) => pad.t + (1 - Math.min(v, yMax * 1.2) / yMax) * ph;
    ctx.strokeStyle = col.ink; ctx.fillStyle = col.ink; ctx.lineWidth = 1;
    ctx.strokeRect(pad.l + 0.5, pad.t + 0.5, pw, ph);
    ctx.font = "14px VT323, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let d = 0; d <= 14; d += 2) ctx.fillText(d, X(d), pad.t + ph + 3);
    ctx.fillText("day of outbreak", pad.l + pw / 2, pad.t + ph + 15);
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (let v = 0; v <= yMax; v += 100) ctx.fillText(v, pad.l - 4, Y(v));
    ctx.save(); ctx.translate(10, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center"; ctx.fillText("boys in bed", 0, 0); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t, pw, ph); ctx.clip();
    const line = (c) => { ctx.beginPath(); c.t.forEach((t, i) => (i ? ctx.lineTo(X(t), Y(c.y[i])) : ctx.moveTo(X(t), Y(c.y[i])))); ctx.stroke(); };
    ctx.globalAlpha = col.dark ? 0.45 : 0.3; ctx.lineWidth = 1; ctx.strokeStyle = col.line;
    for (const p of recent) line(curve(p));
    ctx.globalAlpha = 1;
    if (current) { ctx.lineWidth = 2.5; ctx.strokeStyle = col.red; line(curve(current)); }
    ctx.restore();
    // data
    DATA.days.forEach((d, i) => {
      const used = i < nUsed;
      ctx.globalAlpha = used ? 1 : 0.3;
      ctx.fillStyle = col.bg; ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(X(d), Y(DATA.inBed[i]), 3.5, 0, 7); ctx.fill(); ctx.stroke();
    });
    ctx.globalAlpha = 1;
    if (nUsed < DATA.days.length) {
      ctx.font = "14px VT323, monospace"; ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.fillStyle = col.muted;
      ctx.fillText(`fitted to days 1–${nUsed} only (faded = unseen)`, pad.l + pw - 4, pad.t + 4);
    }
  }
  return { draw };
}

// -------------------------------------------------------------- controls ----

export function button(label, onclick, cls = "") {
  return el("button", { type: "button", class: "mcmc-btn " + cls, onclick }, label);
}

// Log-scale slider; calls onchange(value).
export function logSlider({ label, min, max, value, fmt = (v) => v.toPrecision(2), onchange }) {
  const out = el("output", {}, fmt(value));
  const input = el("input", { type: "range", min: 0, max: 1000, step: 1 });
  const toV = (s) => min * Math.pow(max / min, s / 1000);
  const toS = (v) => Math.round(1000 * Math.log(v / min) / Math.log(max / min));
  input.value = toS(value);
  input.addEventListener("input", () => { const v = toV(+input.value); out.textContent = fmt(v); onchange(v); });
  const wrap = el("label", { class: "mcmc-slider" }, el("span", {}, label), input, out);
  return { el: wrap, set: (v) => { input.value = toS(v); out.textContent = fmt(v); } };
}

export function stat(label) {
  const v = el("span", { class: "mcmc-stat-v" }, "–");
  const e = el("div", { class: "mcmc-stat" }, el("span", { class: "mcmc-stat-k" }, label), v);
  return { el: e, set: (s) => (v.textContent = s) };
}
