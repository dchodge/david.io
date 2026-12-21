// Static figures for Day 4 of "12 Days of MCMC" (slice sampling).
//
//   node --no-warnings scripts/mcmc/day04_figures.mjs

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc04-slice-sampling");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94" };
const nums = {};

function cross(s, x, y, r = 5, col = C.red) {
  s.line(x - r, y - r, x + r, y + r, { stroke: col, "stroke-width": 2.5 });
  s.line(x - r, y + r, x + r, y - r, { stroke: col, "stroke-width": 2.5 });
}

// ------------------------------------------- fig 1: anatomy of a slice move ---
// One east–west move in the home town (gamma fixed at 0.52), w = 0.05.
{
  const flu = G.GARDENS.flu, w = 0.05, x0 = [1.68, 0.52];
  const r = G.sliceStep({ x: x0, lp: flu.logPost(x0) }, 0, G.makeRng(68), flu.logPost, w);
  const sl = r.slice;
  const dom = [1.55, 1.9];
  const prof = [];
  for (let i = 0; i <= 200; i++) { const b = dom[0] + i / 200 * (dom[1] - dom[0]); prof.push([b, flu.logPost([b, x0[1]])]); }
  const mx = Math.max(...prof.map((p) => p[1]));
  const f = (lp) => Math.exp(lp - mx);

  const s = new Svg(640, 450);
  const box = { x: 60, y: 24, w: 555, h: 210 };
  const ax = s.axes(box, { x: dom, y: [0, 1.08] }, { xTicks: [1.6, 1.7, 1.8, 1.9], yTicks: [], xLabel: "β along the street (γ = 0.52)", yLabel: "good children" });
  const yLev = f(sl.logy);
  // the slice itself: where the density is above y
  const inSl = prof.filter((p) => f(p[1]) > yLev).map((p) => p[0]);
  const s0 = Math.min(...inSl), s1 = Math.max(...inSl);
  s.rect(ax.X(s0), box.y, ax.X(s1) - ax.X(s0), box.h, { fill: C.gold, "fill-opacity": 0.12, stroke: "none" });
  s.path(linePath(prof.map((p) => ax.X(p[0])), prof.map((p) => ax.Y(f(p[1])))) + `L${ax.X(dom[1])},${ax.Y(0)}L${ax.X(dom[0])},${ax.Y(0)}Z`, { fill: C.green, "fill-opacity": 0.18, stroke: "none" });
  s.path(linePath(prof.map((p) => ax.X(p[0])), prof.map((p) => ax.Y(f(p[1])))), { stroke: C.green, "stroke-width": 2.2 });
  // current house, and the random height under it
  const X0 = ax.X(sl.from);
  s.line(X0, ax.Y(0), X0, ax.Y(f(sl.lp0)), { stroke: C.ink, "stroke-dasharray": "3 3" });
  s.line(ax.X(dom[0]), ax.Y(yLev), ax.X(dom[1]), ax.Y(yLev), { stroke: C.gold, "stroke-width": 2 });
  s.circle(X0, ax.Y(f(sl.lp0)), 4.5, { fill: "#fff", stroke: C.ink, "stroke-width": 1.5 });
  s.circle(X0, ax.Y(yLev), 5, { fill: C.gold, stroke: C.ink, "stroke-width": 1.2 });
  s.text(X0 - 8, ax.Y(f(sl.lp0)) - 8, "Santa's house", { "font-size": 12, "text-anchor": "end" });
  s.text(ax.X(dom[1]) - 6, ax.Y(yLev) - 7, "① random height y", { "font-size": 12, "text-anchor": "end", fill: "#8a6a0f", "font-weight": "bold" });

  // rows underneath: the interval at each stage
  const bar = (y, a, b, col, label) => {
    s.line(ax.X(a), y, ax.X(b), y, { stroke: col, "stroke-width": 3 });
    s.line(ax.X(a), y - 6, ax.X(a), y + 6, { stroke: col, "stroke-width": 2 });
    s.line(ax.X(b), y - 6, ax.X(b), y + 6, { stroke: col, "stroke-width": 2 });
    s.text(box.x - 6, y + 4, label, { "font-size": 12, "text-anchor": "end", "font-weight": "bold" });
  };
  const xMark = (y) => { s.line(X0, y - 9, X0, y + 9, { stroke: C.ink, "stroke-dasharray": "2 2" }); };
  let y = 284;
  bar(y, sl.start[0], sl.start[1], C.ink, "②"); xMark(y);
  s.text(box.x, y + 22, "drop an interval of width w at random around Santa", { "font-size": 11 });
  y += 46;
  bar(y, sl.out[0], sl.out[1], C.blue, "③"); xMark(y);
  for (let v = sl.out[0] + w; v < sl.out[1] - 1e-9; v += w) s.line(ax.X(v), y - 4, ax.X(v), y + 4, { stroke: C.blue, "stroke-width": 1.5 });
  s.text(box.x, y + 22, "step each end out, w at a time, until it's below y", { "font-size": 11 });
  y += 46;
  // shrinkage: replay it
  let L = sl.out[0], R = sl.out[1];
  bar(y, L, R, C.red, "④"); xMark(y);
  sl.misses.forEach((v) => { cross(s, ax.X(v), y); if (v < sl.from) L = v; else R = v; });
  s.line(ax.X(L), y + 9, ax.X(R), y + 9, { stroke: C.gold, "stroke-width": 3 });
  s.circle(ax.X(sl.to), y, 5.5, { fill: C.gold, stroke: C.ink, "stroke-width": 1.5 });
  s.text(box.x, y + 26, "pick a house at random; below y (✗)? shrink towards Santa and retry", { "font-size": 11 });
  s.text(60, 440, `Gold band: the slice. This move cost ${r.evals} model runs (${sl.misses.length} misses).`, { "font-size": 11 });
  writeFileSync(join(out, "fig1-slice.svg"), s.toString());
  nums.fig1 = { evals: r.evals, misses: sl.misses, start: sl.start, out: sl.out, to: sl.to };
}

// ------------------------- fig 2: how much does the width matter? (vs RWM) ---
{
  const flu = G.GARDENS.flu, n = 6000, burn = 1000;
  const ws = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
  const sl = [], rw = [];
  for (const w of ws) {
    const a = G.runSlice({ init: flu.start, n, seed: 5, target: flu.logPost, w });
    const ka = a.chain.slice(burn);
    sl.push(1000 * Math.min(G.ess(ka.map((p) => p[0])), G.ess(ka.map((p) => p[1]))) / a.evals);
    const b = G.runRwm({ init: flu.start, n: 30000, seed: 5, target: flu.logPost, sigma: w });
    const kb = b.chain.slice(5000);
    rw.push(1000 * Math.min(G.ess(kb.map((p) => p[0])), G.ess(kb.map((p) => p[1]))) / 30000);
  }
  nums.fig2 = { ws, slice: sl.map((v) => +v.toFixed(1)), rwm: rw.map((v) => +v.toFixed(1)) };
  const s = new Svg(640, 340);
  const box = { x: 70, y: 30, w: 540, h: 240 };
  const lx = (v) => Math.log10(v);
  const ax = s.axes(box, { x: [-3, 2], y: [0, 120] }, { yTicks: [0, 30, 60, 90, 120], yLabel: "ESS per 1,000 model runs" });
  for (const t of [0.001, 0.01, 0.1, 1, 10, 100]) {
    s.line(ax.X(lx(t)), box.y + box.h, ax.X(lx(t)), box.y + box.h + 4);
    s.text(ax.X(lx(t)), box.y + box.h + 16, String(t), { "text-anchor": "middle", "font-size": 12 });
  }
  s.text(box.x + box.w / 2, box.y + box.h + 32, "width w (slice) or step size σ (random walk), log scale", { "text-anchor": "middle", "font-size": 13 });
  // posterior sd marker
  const sd = 0.042;
  s.line(ax.X(lx(sd)), box.y, ax.X(lx(sd)), box.y + box.h, { stroke: C.ink, "stroke-dasharray": "3 4", "stroke-width": 0.8 });
  s.text(ax.X(lx(sd)) - 4, box.y + 12, "posterior sd", { "font-size": 11, "text-anchor": "end" });
  const line = (ys, col, dash) => {
    s.path(linePath(ws.map((w) => ax.X(lx(w))), ys.map((v) => ax.Y(Math.min(v, 120)))), { stroke: col, "stroke-width": 2.5, "stroke-dasharray": dash || "" });
    ws.forEach((w, i) => s.circle(ax.X(lx(w)), ax.Y(Math.min(ys[i], 120)), 3, { fill: col, stroke: "#fff", "stroke-width": 0.8 }));
  };
  line(rw, C.red, "5 4");
  line(sl, C.green);
  const iBest = sl.indexOf(Math.max(...sl));
  s.text(ax.X(lx(0.7)), ax.Y(96), "slice: within 2× of its best", { "font-size": 12, fill: C.green, "font-weight": "bold" });
  s.text(ax.X(lx(0.7)), ax.Y(96) + 15, "for any w from 0.05 to 5", { "font-size": 12, fill: C.green, "font-weight": "bold" });
  s.text(ax.X(lx(0.1)) + 8, ax.Y(112), "random walk: only near 0.1", { "font-size": 12, fill: C.red, "font-weight": "bold" });
  s.text(70, 332, `Home town, one chain per point. Best: random walk ${Math.max(...rw).toFixed(0)}, slice ${sl[iBest].toFixed(0)}.`, { "font-size": 11 });
  writeFileSync(join(out, "fig2-width.svg"), s.toString());
}

// ------------------------------------------- headline numbers, home town ----
{
  const flu = G.GARDENS.flu;
  const res = G.runSlice({ init: flu.start, n: 6000, seed: 21, target: flu.logPost, w: 1 });
  const post = res.chain.slice(1000);
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)].map((v) => +v.toFixed(3));
  nums.flu = {
    evalsPerSweep: +(res.evals / 6000).toFixed(1),
    beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])),
    D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])),
  };
}

// ----------------------------------------- the Wreath: wide w crosses hole ---
{
  const d = G.GARDENS.donut;
  nums.wreath = {};
  for (const w of [1, 10, 100]) {
    const r = G.runSlice({ init: d.start, n: 21000, seed: 7, target: d.logPost, w });
    const k = r.chain.slice(1000);
    const e = Math.min(G.ess(k.map((p) => p[0])), G.ess(k.map((p) => p[1])));
    nums.wreath[w] = { evalsPerSweep: +(r.evals / 21000).toFixed(1), essPer1kSweeps: Math.round(1000 * e / 20000), per1kEvals: +(1000 * e / r.evals).toFixed(1) };
  }
}

console.log(JSON.stringify(nums, null, 1));
