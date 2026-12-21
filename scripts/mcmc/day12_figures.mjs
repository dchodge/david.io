// Static figures for Day 12 of "12 Days of MCMC" (variational inference).
//
//   node --no-warnings scripts/mcmc/day12_figures.mjs [figs, e.g. 13]

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";
import { CHAIN_COLOURS, starts } from "./chains.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc12-variational");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94", grey: "#8a8a8a" };
const nums = {};
const ONLY = process.argv[2] || "12345";
const base = (() => { const r = G.makeRng(12); return Array.from({ length: 400 }, () => [r.norm(), r.norm()]); })();
const ring = (rad) => Array.from({ length: 73 }, (_, k) => [rad * Math.cos(k * Math.PI / 36), rad * Math.sin(k * Math.PI / 36)]);
const sd = (a) => { const m = G.mean(a); return Math.sqrt(G.mean(a.map((v) => (v - m) ** 2))); };

function heat(s, box, target, bounds, nx = 60, ny = 44) {
  const g = G.grid(nx, ny, bounds, target);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp(g.z[j * nx + i] - g.max);
    if (v < 0.01) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.6 * Math.sqrt(v)).toFixed(2), stroke: "none" });
  }
}
function mapPanel(s, box, garden, { title = "", sub = "", fits = [], cloud = true, ticks = true } = {}) {
  const b = garden.bounds;
  const X = (v) => box.x + (v - b.b[0]) / (b.b[1] - b.b[0]) * box.w, Y = (v) => box.y + (1 - (v - b.g[0]) / (b.g[1] - b.g[0])) * box.h;
  s.rect(box.x, box.y, box.w, box.h, { "stroke-width": 1 });
  heat(s, box, garden.logPost, b);
  const inside = (p) => p[0] >= b.b[0] && p[0] <= b.b[1] && p[1] >= b.g[0] && p[1] <= b.g[1];
  fits.forEach((f, k) => {
    const col = f.col || C.red;
    if (cloud) for (const e of base.slice(0, f.n || 250)) { const p = G.viPoint(f.s, e); if (inside(p)) s.circle(X(p[0]), Y(p[1]), 1.3, { fill: col, stroke: "none", "fill-opacity": 0.75 }); }
    for (const [r, dash] of [[1, ""], [2, "4 3"]]) {
      const pts = ring(r).map((e) => G.viPoint(f.s, e)).map((p) => [Math.max(box.x, Math.min(box.x + box.w, X(p[0]))), Math.max(box.y, Math.min(box.y + box.h, Y(p[1])))]);
      s.path(linePath(pts.map((p) => p[0]), pts.map((p) => p[1])), { stroke: f.line || C.ink, "stroke-width": 1.3, "stroke-dasharray": dash });
    }
  });
  if (title) s.text(box.x + box.w / 2, box.y - 10, title, { "font-size": 12, "text-anchor": "middle", "font-weight": "bold" });
  if (sub) s.text(box.x + box.w / 2, box.y + box.h + 18, sub, { "font-size": 11, "text-anchor": "middle" });
  return { X, Y };
}
const momentsOf = (s, n = 4000, seed = 7) => { const d = G.viDraws(s, n, G.makeRng(seed)); return { xs: d.xs, logw: d.logw, mean: [0, 1].map((k) => G.mean(d.xs.map((p) => p[k]))), sd: [0, 1].map((k) => sd(d.xs.map((p) => p[k]))), k: G.paretoK(d.logw) }; };

// ------------------------------ fig 1: the oval settling on the home town ----
if (ONLY.includes("1")) {
  const flu = G.GARDENS.flu, rng = G.makeRng(3);
  const s = G.viInit(flu, flu.start, { lr: 0.05 });
  s.avgFrom = 2500;
  const snaps = [];
  const at = [0, 40, 150, 5000];
  for (let t = 0; t <= 5000; t++) {
    if (at.includes(t)) snaps.push({ t, s: { ...s, p: t === 5000 ? s.pbar.slice() : s.p.slice() }, elbo: t ? G.mean(s.elbo.slice(-50)) : null });
    if (t < 5000) G.viStep(s, rng);
  }
  nums.fig1 = snaps.map((o) => ({ t: o.t, centre: G.viPoint(o.s, [0, 0]).map((v) => +v.toFixed(3)), elbo: o.elbo && +o.elbo.toFixed(1) }));
  const K = snaps.length, w = 152, h = 122;
  const sv = new Svg(700, h + 80);
  snaps.forEach((o, k) => {
    mapPanel(sv, { x: 20 + k * (w + 20), y: 30, w, h }, flu, { title: k === K - 1 ? "5,000 steps (averaged)" : `step ${o.t}`, sub: o.elbo == null ? "start" : `ELBO ${o.elbo.toFixed(0)}`, fits: [{ s: o.s }] });
  });
  sv.text(20, h + 72, "Home town, β across, γ up. Red: draws from the oval. Lines: its 1- and 2-sd contours.", { "font-size": 11 });
  writeFileSync(join(out, "fig1-fit.svg"), sv.toString());
}

// ---------------------- fig 2: which way round? KL(q||p) picks a village ----
if (ONLY.includes("2")) {
  const sv = new Svg(700, 300);
  // left: 1D two-village town, and the best Gaussian each way round
  const p = (x) => 0.3 * Math.exp(-0.5 * ((x + 2) / 0.45) ** 2) / 0.45 + 0.7 * Math.exp(-0.5 * ((x - 2) / 0.45) ** 2) / 0.45;
  const Z = 1 / Math.sqrt(2 * Math.PI), xs = Array.from({ length: 801 }, (_, i) => -5 + i * 0.0125);
  const pn = (x) => Z * p(x), dx = 0.0125;
  const q = (x, m, s) => Z / s * Math.exp(-0.5 * ((x - m) / s) ** 2);
  // reverse KL, KL(q||p): minimise over a grid of (m, s), from two starts' basins
  const klqp = (m, s) => xs.reduce((t, x) => { const qq = q(x, m, s); return qq > 1e-300 ? t + qq * (Math.log(qq) - Math.log(pn(x) + 1e-300)) * dx : t; }, 0);
  let best = [];
  for (const side of [-1, 1]) {
    let b = null;
    for (let m = side * 0.5; Math.abs(m) <= 3; m += side * 0.02) for (let s = 0.2; s <= 3; s += 0.02) { const v = klqp(m, s); if (!b || v < b.v) b = { m, s, v }; }
    best.push(b);
  }
  const mF = xs.reduce((t, x) => t + x * pn(x) * dx, 0), sF = Math.sqrt(xs.reduce((t, x) => t + (x - mF) ** 2 * pn(x) * dx, 0));
  nums.fig2 = { reverse: best.map((b) => ({ m: +b.m.toFixed(2), s: +b.s.toFixed(2), kl: +b.v.toFixed(3) })), forward: { m: +mF.toFixed(2), s: +sF.toFixed(2) } };
  const box = { x: 40, y: 40, w: 300, h: 200 };
  const ax = sv.axes(box, { x: [-5, 5], y: [0, 0.95] }, { xTicks: [-4, -2, 0, 2, 4], yTicks: [], xLabel: "x" });
  sv.path(linePath(xs.map(ax.X), xs.map((x) => ax.Y(pn(x)))) + `L${ax.X(5)},${ax.Y(0)}L${ax.X(-5)},${ax.Y(0)}Z`, { fill: C.green, "fill-opacity": 0.25, stroke: C.green, "stroke-width": 1.5 });
  const b2 = best.reduce((a, c) => (c.v < a.v ? c : a));
  sv.path(linePath(xs.map(ax.X), xs.map((x) => ax.Y(q(x, b2.m, b2.s)))), { stroke: C.red, "stroke-width": 2 });
  sv.path(linePath(xs.map(ax.X), xs.map((x) => ax.Y(q(x, mF, sF)))), { stroke: C.blue, "stroke-width": 2, "stroke-dasharray": "5 3" });
  sv.text(box.x, box.y - 12, "One street through Two Villages", { "font-size": 12, "font-weight": "bold" });
  sv.text(box.x + 6, box.y + 16, "green: the town", { "font-size": 11, fill: C.green });
  sv.text(box.x + 6, box.y + 30, "red: best oval, KL(q‖p) (VI)", { "font-size": 11, fill: C.red });
  sv.text(box.x + 6, box.y + 44, "blue: best oval, KL(p‖q)", { "font-size": 11, fill: C.blue });
  // right: the four scoreboard fits on Two Villages
  const isl = G.GARDENS.islands;
  const fits = starts(isl).map((init, c) => ({ s: G.runVi({ garden: isl, init, seed: 1000 + c }), init }));
  nums.fig2.villages = fits.map((f) => ({ start: f.init.map((v) => +v.toFixed(2)), centre: G.viPoint(f.s, [0, 0]).map((v) => +v.toFixed(2)), k: +momentsOf(f.s).k.toFixed(2) }));
  const pb = { x: 400, y: 40, w: 280, h: 230 };
  const m = mapPanel(sv, pb, isl, { title: "", fits: fits.map((f, c) => ({ s: f.s, col: CHAIN_COLOURS[c], line: CHAIN_COLOURS[c], n: 120 })) });
  fits.forEach((f, c) => { sv.text(m.X(f.init[0]), m.Y(f.init[1]) + 4, "×", { "font-size": 14, "text-anchor": "middle", fill: CHAIN_COLOURS[c], "font-weight": "bold" }); });
  sv.text(pb.x, pb.y - 12, "Four fits, from four starts (×)", { "font-size": 12, "font-weight": "bold" });
  writeFileSync(join(out, "fig2-villages.svg"), sv.toString());
}

// --------------------------- fig 3: the Long Lane, full-rank vs mean-field ---
if (ONLY.includes("3")) {
  const early = G.GARDENS.early, tr = G.truth(early, 220);
  const init = starts(early)[0];   // the scoreboard's first start
  const full = G.runVi({ garden: early, init, seed: 1000 }), mf = G.runVi({ garden: early, init, seed: 1000, fullRank: false });
  const mFull = momentsOf(full), mMf = momentsOf(mf);
  nums.fig3 = { truth: { mean: tr.mean.map((v) => +v.toFixed(3)), sd: tr.sd.map((v) => +v.toFixed(3)) }, full: { mean: mFull.mean.map((v) => +v.toFixed(3)), sd: mFull.sd.map((v) => +v.toFixed(3)), k: +mFull.k.toFixed(2) }, mf: { mean: mMf.mean.map((v) => +v.toFixed(3)), sd: mMf.sd.map((v) => +v.toFixed(3)), k: +mMf.k.toFixed(2) } };
  const sv = new Svg(700, 320);
  const pct = (a, b) => Math.round(100 * a / b);
  mapPanel(sv, { x: 30, y: 36, w: 300, h: 230 }, early, { title: "Full-rank: the oval can tilt", sub: `spread of β ${pct(mFull.sd[0], tr.sd[0])}% of the truth, γ ${pct(mFull.sd[1], tr.sd[1])}%; k̂ = ${mFull.k.toFixed(2)}`, fits: [{ s: full }] });
  mapPanel(sv, { x: 370, y: 36, w: 300, h: 230 }, early, { title: "Mean-field: it can't", sub: `spread of β ${pct(mMf.sd[0], tr.sd[0])}% of the truth, γ ${pct(mMf.sd[1], tr.sd[1])}%; k̂ = ${mMf.k.toFixed(2)}`, fits: [{ s: mf }] });
  sv.text(30, 312, "The Long Lane (first 5 days), β across (0.9–2.9), γ up (0–1.4). Both fits: 5,000 steps, averaged.", { "font-size": 11 });
  writeFileSync(join(out, "fig3-meanfield.svg"), sv.toString());
}

// ----------------- fig 4: the Rudolph check, k-hat against the real error ---
if (ONLY.includes("4")) {
  const pts = [];
  for (const [gk, garden] of Object.entries(G.GARDENS)) {
    const tr = G.truth(garden, gk === "flu" || gk === "early" ? 220 : 400);
    starts(garden).forEach((init, c) => {
      const f = G.runVi({ garden, init, seed: 1000 + c });
      const m = momentsOf(f, 4000, 50 + c);
      const ratio = Math.min(m.sd[0] / tr.sd[0], m.sd[1] / tr.sd[1]);
      const off = Math.max(...[0, 1].map((k) => Math.abs(m.mean[k] - tr.mean[k]) / tr.sd[k]));
      pts.push({ gk, c, k: m.k, ratio, off });
    });
  }
  nums.fig4 = pts.map((p) => ({ town: p.gk, k: +p.k.toFixed(2), sdRatio: +p.ratio.toFixed(2), meanOff: +p.off.toFixed(2) }));
  const sv = new Svg(700, 340);
  const box = { x: 70, y: 30, w: 590, h: 250 };
  const ax = sv.axes(box, { x: [-0.2, 1.4], y: [0, 1.2] }, { xTicks: [0, 0.35, 0.7, 1, 1.4], yTicks: [0, 0.25, 0.5, 0.75, 1], xLabel: "Pareto k̂ of the fitted oval", yLabel: "oval's spread ÷ true spread" });
  sv.rect(ax.X(0.7), box.y, ax.X(1.4) - ax.X(0.7), box.h, { fill: C.red, "fill-opacity": 0.07, stroke: "none" });
  sv.line(ax.X(0.7), box.y, ax.X(0.7), box.y + box.h, { "stroke-dasharray": "4 3" });
  sv.line(box.x, ax.Y(0.75), box.x + box.w, ax.Y(0.75), { "stroke-dasharray": "2 3", stroke: C.grey });
  sv.text(ax.X(0.72), box.y + 14, "k̂ > 0.7: don't trust it", { "font-size": 11, fill: C.red });
  sv.text(box.x + 6, ax.Y(0.75) - 5, "25% too narrow", { "font-size": 11, fill: C.grey });
  const sym = { flu: C.green, early: C.blue, banana: C.gold, donut: C.grey, islands: C.red };
  for (const p of pts) {
    const x = ax.X(Math.max(-0.2, Math.min(1.4, p.k))), y = ax.Y(Math.min(1.2, p.ratio));
    sv.circle(x, y, 5, { fill: sym[p.gk], stroke: "#fff", "stroke-width": 1 });
  }
  const names = { flu: "Home town", early: "Long Lane", banana: "Candy Cane Lane", donut: "Wreath", islands: "Two Villages" };
  let lx = box.x + 14;
  Object.entries(names).forEach(([gk, nm]) => { sv.circle(lx, box.y + box.h + 44, 5, { fill: sym[gk], stroke: "none" }); sv.text(lx + 10, box.y + box.h + 48, nm, { "font-size": 11 }); lx += 30 + nm.length * 7; });
  writeFileSync(join(out, "fig4-rudolph.svg"), sv.toString());
}

// ---------------------------------------------------------- numbers ---------
if (ONLY.includes("5")) {
  const flu = G.GARDENS.flu;
  const f = G.runVi({ garden: flu, init: flu.start, seed: 1 });
  const m = momentsOf(f, 20000, 9);
  const q = (a, p) => G.quantile(a, p);
  const rows = { beta: m.xs.map((x) => x[0]), gamma: m.xs.map((x) => x[1]), inf: m.xs.map((x) => 1 / x[1]), R0: m.xs.map((x) => x[0] / x[1]) };
  nums.table = Object.fromEntries(Object.entries(rows).map(([k, a]) => [k, [G.mean(a), q(a, 0.025), q(a, 0.975)].map((v) => +v.toFixed(2))]));
  nums.cost = f.evals; nums.k = +m.k.toFixed(2);
  // learning rate too big
  const big = G.runVi({ garden: flu, init: flu.start, seed: 1, lr: 0.5 });
  nums.bigLr = G.viPoint(big, [0, 0]).map((v) => +v.toPrecision(3));
  // how many steps until the means are within 0.2 sd, for one run
  const tr = G.truth(flu, 220), rng = G.makeRng(1), s = G.viInit(flu, flu.start);
  let hit = null;
  for (let t = 1; t <= 5000 && hit == null; t++) { G.viStep(s, rng); if (t % 25 === 0) { const c = G.viPoint(s, [0, 0]); if (Math.abs(c[0] - tr.mean[0]) < 0.2 * tr.sd[0] && Math.abs(c[1] - tr.mean[1]) < 0.2 * tr.sd[1]) hit = t; } }
  nums.firstClose = hit;
  // ELBO vs log evidence (SMC said -406.0 for the home town)
  nums.elbo = +G.mean(f.elbo.slice(-500)).toFixed(2);
}
console.log(JSON.stringify(nums, null, 1));
