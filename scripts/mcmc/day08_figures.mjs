// Static figures for Day 8 of "12 Days of MCMC" (parallel tempering).
//
//   node --no-warnings scripts/mcmc/day08_figures.mjs [figs, e.g. 13]

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc08-parallel-tempering");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94", grey: "#8a8a8a" };
const nums = {};
const ONLY = process.argv[2] || "1234";
const isl = G.GARDENS.islands;
const SIG = 0.85; // the real Santa's step on Two Villages (scoreboard pilot)

function heat(s, box, target, bounds, nx = 60, ny = 44) {
  const g = G.grid(nx, ny, bounds, target);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp(g.z[j * nx + i] - g.max); // density relative to the peak
    if (v < 0.01) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.85 * Math.sqrt(v)).toFixed(2), stroke: "none" });
  }
}
const crossings = (chain) => { let c = 0; for (let i = 1; i < chain.length; i++) if ((chain[i][0] < 0) !== (chain[i - 1][0] < 0)) c++; return c; };

// ------------------------------- fig 1: the town, warmed up ----------------
if (ONLY.includes("1")) {
  const temps = G.ladder(5, 50);
  const s = new Svg(700, 230);
  const w = 124, gap = 13, x0 = 22;
  temps.forEach((T, k) => {
    const box = { x: x0 + k * (w + gap), y: 34, w, h: 110 };
    s.rect(box.x, box.y, box.w, box.h, { "stroke-width": 1 });
    heat(s, box, (x) => isl.logPost(x) / T, isl.bounds, 50, 44);
    s.text(box.x + box.w / 2, box.y - 10, k === 0 ? "T = 1 (real town)" : `T = ${T < 10 ? T.toFixed(1) : T.toFixed(0)}`, { "font-size": 12, "text-anchor": "middle", "font-weight": k === 0 ? "bold" : "normal" });
    // how deep the lake is at this temperature: density at the midpoint relative to the smaller village
    const lake = Math.exp((isl.logPost([0, 0]) - isl.logPost([-2, -1.5])) / T);
    s.text(box.x + box.w / 2, box.y + box.h + 18, `lake: ${lake < 1e-3 ? lake.toExponential(0).replace("e", "×10^") : lake < 0.1 ? lake.toPrecision(1) : lake.toFixed(2)}`, { "font-size": 11, "text-anchor": "middle" });
    (nums.fig1 ||= []).push({ T: +T.toFixed(2), lake });
  });
  s.text(x0, 200, "Two Villages at the five temperatures of the scoreboard's ladder (colour: density relative to each", { "font-size": 11 });
  s.text(x0, 215, "map's peak). \"Lake\": density halfway between the villages, relative to the small village's centre.", { "font-size": 11 });
  writeFileSync(join(out, "fig1-warm.svg"), s.toString());
}

// ---------------------- fig 2: Rudolph check, alone vs with a ladder --------
if (ONLY.includes("2")) {
  const rng = G.makeRng(99), b = isl.bounds;
  const starts = [0, 1, 2, 3].map(() => [b.b[0] + rng.unif() * (b.b[1] - b.b[0]), b.g[0] + rng.unif() * (b.g[1] - b.g[0])]);
  const temps = G.ladder(5, 50), sigmas = temps.map((T) => SIG * Math.sqrt(T));
  const N = 22000, BURN = 2000;
  const alone = starts.map((x, c) => G.runRwm({ init: x, sigma: SIG, n: N, seed: 1000 + c, target: isl.logPost }).chain.slice(BURN));
  const ladder = starts.map((x, c) => G.runPt({ init: x, temps, sigmas, n: N, seed: 1000 + c, target: isl.logPost }).chain.slice(BURN));
  const rh = (chs) => Math.max(G.rhat(chs.map((c) => c.map((p) => p[0]))), G.rhat(chs.map((c) => c.map((p) => p[1]))));
  const share = (chs) => chs.map((c) => +G.mean(c.map((p) => (p[0] < 0 ? 1 : 0))).toFixed(2));
  nums.fig2 = { rhatAlone: +rh(alone).toFixed(2), rhatLadder: +rh(ladder).toFixed(3), shareAlone: share(alone), shareLadder: share(ladder), crossAlone: alone.map(crossings), crossLadder: ladder.map(crossings) };

  const s = new Svg(700, 400);
  const cols = ["#3f6e94", "#b3202a", "#c9971a", "#1f6f43"];
  const SHOW = 3000;
  const panel = (chs, y, title) => {
    const box = { x: 60, y, w: 610, h: 120 };
    const ax = s.axes(box, { x: [0, SHOW], y: [-4, 4] }, { yTicks: [-2, 2], xTicks: y > 150 ? [0, 1000, 2000, 3000] : [] });
    s.line(box.x, ax.Y(0), box.x + box.w, ax.Y(0), { stroke: C.grey, "stroke-dasharray": "3 4" });
    chs.forEach((c, k) => {
      const xs = [], ys = [];
      for (let i = 0; i < SHOW; i += 3) { xs.push(ax.X(i)); ys.push(ax.Y(c[i][0])); }
      s.path(linePath(xs, ys), { stroke: cols[k], "stroke-width": 1, "stroke-opacity": 0.85 });
    });
    s.text(box.x, y - 8, title, { "font-size": 12, "font-weight": "bold" });
  };
  panel(alone, 30, `Santa alone (random walk): R̂ = ${nums.fig2.rhatAlone.toFixed(1)}`);
  panel(ladder, 200, `Santa with four warmer helpers: R̂ = ${nums.fig2.rhatLadder.toFixed(2)}`);
  s.text(30, 150, "x", { "font-size": 13 });
  s.text(30, 320, "x", { "font-size": 13 });
  s.text(365, 352, "iteration (after warm-up)", { "font-size": 12, "text-anchor": "middle" });
  s.text(60, 380, "x position of the real Santa, four sleighs each, from the scoreboard's scattered starts.", { "font-size": 11 });
  s.text(60, 395, "Below the dotted line is the small village (30% of the children), above it the big one.", { "font-size": 11 });
  writeFileSync(join(out, "fig2-rudolph.svg"), s.toString());
}

// ------------------------ fig 3: how hot, and how many rungs? --------------
// Every Santa starts in the big village. With a fixed budget of 60,000 model
// runs (so K Santas get 60,000 / K iterations), how far off is the real
// Santa's estimate of the small village's share (truth 30%)? RMS error over
// 24 independent runs.
if (ONLY.includes("3")) {
  const Ts = [1.5, 2, 3, 5, 10, 20, 50, 100, 200];
  const Ks = [2, 3, 5, 8];
  const BUDGET = 60000, REPS = 24;
  const rows = [];
  for (const K of Ks) for (const Tm of Ts) {
    const temps = G.ladder(K, Tm), sigmas = temps.map((T) => SIG * Math.sqrt(T));
    const n = Math.floor(BUDGET / K);
    let se = 0, sw = 0;
    for (let r = 0; r < REPS; r++) {
      const res = G.runPt({ init: [2, 1.5], temps, sigmas, n, seed: 40 + r, target: isl.logPost });
      const k = res.chain.slice(Math.floor(n / 10));
      se += (G.mean(k.map((p) => (p[0] < 0 ? 1 : 0))) - 0.3) ** 2; sw += G.mean(res.swapAccept);
    }
    rows.push({ K, Tm, err: Math.sqrt(se / REPS), swap: sw / REPS });
  }
  nums.fig3 = rows.map((r) => ({ K: r.K, T: r.Tm, err: +r.err.toFixed(3), swap: +r.swap.toFixed(2) }));
  const s = new Svg(640, 360);
  const box = { x: 70, y: 24, w: 540, h: 250 };
  const lx = Math.log10;
  const ax = s.axes(box, { x: [lx(1.5), lx(200)], y: [0, 0.3] }, { yTicks: [0, 0.1, 0.2, 0.3], yLabel: "error in the small village's share" });
  for (const t of Ts) {
    s.line(ax.X(lx(t)), box.y + box.h, ax.X(lx(t)), box.y + box.h + 4);
    s.text(ax.X(lx(t)), box.y + box.h + 16, String(t), { "text-anchor": "middle", "font-size": 12 });
  }
  s.text(box.x + box.w / 2, box.y + box.h + 32, "temperature of the hottest Santa (log scale)", { "text-anchor": "middle", "font-size": 13 });
  const cols = { 2: "#d4a017", 3: "#e07b1f", 5: "#b3202a", 8: "#4a0b40" };
  for (const K of Ks) {
    const rs = rows.filter((r) => r.K === K);
    const xs = rs.map((r) => ax.X(lx(r.Tm))), ys = rs.map((r) => ax.Y(Math.min(r.err, 0.3)));
    s.path(linePath(xs, ys), { stroke: cols[K], "stroke-width": 2.5 });
    rs.forEach((r, i) => s.circle(xs[i], ys[i], 3, { fill: cols[K], stroke: "#fff", "stroke-width": 0.8 }));
  }
  Ks.forEach((K, i) => {
    const y = box.y + 18 + 16 * i;
    s.line(box.x + box.w - 110, y - 4, box.x + box.w - 88, y - 4, { stroke: cols[K], "stroke-width": 3 });
    s.text(box.x + box.w - 82, y, `${K} Santas`, { "font-size": 11 });
  });
  s.text(70, 345, "Two Villages; all Santas start in the big village; 60,000 model runs; RMS over 24 runs.", { "font-size": 11 });
  writeFileSync(join(out, "fig3-ladder.svg"), s.toString());
}

// ------------------------------------------- headline numbers, home town ----
if (ONLY.includes("4")) {
  const flu = G.GARDENS.flu;
  const temps = G.ladder(5, 50), sigmas = temps.map((T) => 0.077 * Math.sqrt(T));
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)].map((v) => +v.toFixed(3));
  const res = G.runPt({ init: [1.62, 0.62], temps, sigmas, n: 6000, seed: 21, target: flu.logPost });
  const post = res.chain.slice(1000);
  nums.flu = {
    hop: res.hopAccept.map((a) => +a.toFixed(2)), swap: res.swapAccept.map((a) => +a.toFixed(2)),
    beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])),
    D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])),
  };
  // the widget's Two Villages presets
  const preset = (K, Tm) => {
    const t = G.ladder(K, Tm), sg = t.map((T) => SIG * Math.sqrt(T));
    const r = G.runPt({ init: [2, 1.5], temps: t, sigmas: sg, n: 20000, seed: 7, target: isl.logPost });
    const k = r.chain.slice(1000);
    return { crossings: crossings(k), small: +G.mean(k.map((p) => (p[0] < 0 ? 1 : 0))).toFixed(2), swap: r.swapAccept.map((a) => +a.toFixed(2)) };
  };
  nums.presets = { ladder: preset(5, 50), alone: preset(1, 1), cool: preset(5, 1.5), twoRungs: preset(2, 50) };
}

console.log(JSON.stringify(nums, null, 1));
