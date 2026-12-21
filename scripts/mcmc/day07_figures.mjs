// Static figures for Day 7 of "12 Days of MCMC" (the No-U-Turn Sampler).
//
//   node --no-warnings scripts/mcmc/day07_figures.mjs [figs, e.g. 13]

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc07-nuts");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94", grey: "#8a8a8a" };
const ROUND = ["#9cc3e4", "#5b8fc0", "#3f6e94", "#1d3f5e", "#0b2236"];
const nums = {};
const ONLY = process.argv[2] || "1234";

function heat(s, box, garden, bounds, nx = 60, ny = 44) {
  const g = G.grid(nx, ny, bounds, garden.logPost);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp((g.z[j * nx + i] - g.max) / 3);
    if (v < 0.04) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.8 * v).toFixed(2), stroke: "none" });
  }
}
const cross = (s, x, y, r, col, w = 1.6) => s.path(`M${x - r},${y - r}L${x + r},${y + r}M${x + r},${y - r}L${x - r},${y + r}`, { stroke: col, "stroke-width": w });

// ---------------------------------------- fig 1: one glide, doubling -------
if (ONLY.includes("1")) {
  const flu = G.GARDENS.flu, eps = 0.015, x0 = [1.82, 0.6];
  const st = G.initMala(x0, flu.lpGrad);
  // a glide with at least four doublings, going both ways
  let r, seed = 0;
  do { r = G.nutsStep(st, eps, G.makeRng(++seed), flu.lpGrad); } while (!(r.depth >= 4 && r.rounds.some((q) => q.v < 0) && r.rounds.some((q) => q.v > 0) && !r.divergent));
  const b = { b: [1.6, 1.9], g: [0.44, 0.66] };
  const s = new Svg(640, 420);
  const box = { x: 60, y: 20, w: 555, h: 320 };
  const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: [1.6, 1.7, 1.8, 1.9], yTicks: [0.45, 0.5, 0.55, 0.6, 0.65], xLabel: "β (transmission rate)", yLabel: "γ (recovery rate)" });
  heat(s, box, flu, b);
  const P = r.path.map((p) => [ax.X(p[0]), ax.Y(p[1])]);
  let f = r.back, bk = r.back;
  const segs = [];
  r.rounds.forEach((q, k) => {
    let idx;
    if (q.v > 0) { idx = [f, f + q.steps]; f += q.steps; } else { idx = [bk - q.steps, bk]; bk -= q.steps; }
    segs.push({ k, v: q.v, steps: q.steps, idx });
  });
  for (const sg of segs) {
    const pts = P.slice(sg.idx[0], sg.idx[1] + 1);
    s.path(linePath(pts.map((p) => p[0]), pts.map((p) => p[1])), { stroke: "#fff", "stroke-width": 5 });
    s.path(linePath(pts.map((p) => p[0]), pts.map((p) => p[1])), { stroke: ROUND[Math.min(sg.k, ROUND.length - 1)], "stroke-width": 2.8 });
    pts.slice(sg.v > 0 ? 1 : 0, sg.v > 0 ? undefined : -1).forEach(([x, y]) => s.circle(x, y, 2.6, { fill: ROUND[Math.min(sg.k, ROUND.length - 1)], stroke: "#fff", "stroke-width": 0.6 }));
  }
  const [sx, sy] = P[r.back];
  s.circle(sx, sy, 5, { fill: "#fff", stroke: C.ink, "stroke-width": 1.5 });
  s.text(sx + 8, sy - 8, "Santa", { "font-size": 12 });
  const [cx, cy] = [ax.X(r.state.x[0]), ax.Y(r.state.x[1])];
  s.circle(cx, cy, 6.5, { fill: C.gold, stroke: C.ink, "stroke-width": 1.5 });
  s.text(cx + 10, cy + 16, "where he lands", { "font-size": 12, "font-weight": "bold", fill: "#8a6a0f" });
  // legend
  const lx = box.x + 10;
  segs.forEach((sg, k) => {
    const y = box.y + 18 + 16 * k;
    s.line(lx, y - 4, lx + 22, y - 4, { stroke: ROUND[Math.min(k, ROUND.length - 1)], "stroke-width": 3 });
    s.text(lx + 28, y, `round ${k + 1}: ${sg.steps} step${sg.steps > 1 ? "s" : ""} ${sg.v > 0 ? "forwards" : "backwards"}`, { "font-size": 11 });
  });
  nums.fig1 = { seed, depth: r.depth, steps: r.steps, rounds: r.rounds };
  s.text(60, 392, `Each round doubles the glide, in a random direction. After ${r.steps} steps the two ends`, { "font-size": 11 });
  s.text(60, 407, "start heading back towards each other (a U-turn), so he stops and picks a point.", { "font-size": 11 });
  writeFileSync(join(out, "fig1-doubling.svg"), s.toString());
}

// --------------------- fig 2: glide length adapts, within one town ----------
if (ONLY.includes("2")) {
  const g = G.GARDENS.banana, eps = 0.21;
  const rng = G.makeRng(5);
  let st = G.initMala([0, -1], g.lpGrad);
  const rows = [];
  for (let i = 0; i < 20000; i++) { const r = G.nutsStep(st, eps, rng, g.lpGrad); rows.push([st.x, r.steps]); st = r.state; }
  const b = { b: [-3.5, 3.5], g: [-2.2, 6] };
  const s = new Svg(640, 420);
  const box = { x: 60, y: 20, w: 560, h: 320 };
  const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: [-3, -2, -1, 0, 1, 2, 3], yTicks: [-2, 0, 2, 4, 6], xLabel: "x", yLabel: "y" });
  heat(s, box, g, b, 80, 60);
  const bins = [[1, 3, "#c9e0f2"], [4, 9, "#5b8fc0"], [10, Infinity, "#0b2236"]];
  for (let i = 0; i < rows.length; i += 4) {
    const [x, n] = rows[i];
    if (x[1] > b.g[1]) continue;
    const col = bins.find(([lo, hi]) => n >= lo && n <= hi)[2];
    s.circle(ax.X(x[0]), ax.Y(x[1]), 1.8, { fill: col, stroke: "none", "fill-opacity": 0.85 });
  }
  const band = (lo, hi) => { const sel = rows.filter((r) => r[0][1] >= lo && r[0][1] < hi); return { n: sel.length, steps: +G.mean(sel.map((r) => r[1])).toFixed(1) }; };
  nums.fig2 = { bottom: band(-3, 0), mid: band(0, 1), arms: band(1, 3), high: band(3, 99), all: +G.mean(rows.map((r) => r[1])).toFixed(1) };
  const lx = box.x + 10;
  s.text(lx, box.y + 18, "steps in the glide from here:", { "font-size": 12, "font-weight": "bold" });
  [["1–3", bins[0][2]], ["4–9", bins[1][2]], ["10 or more", bins[2][2]]].forEach(([t, col], k) => {
    s.circle(lx + 6, box.y + 34 + 16 * k, 4, { fill: col, stroke: C.ink, "stroke-width": 0.5 });
    s.text(lx + 16, box.y + 38 + 16 * k, t, { "font-size": 11 });
  });
  s.text(60, 392, `One sleigh, 20,000 glides (ε = ${eps}). Glides average ${nums.fig2.bottom.steps} steps in the fat bottom`, { "font-size": 11 });
  s.text(60, 407, `of the cane and ${nums.fig2.arms.steps} partway up the arms. No single fixed L suits both.`, { "font-size": 11 });
  writeFileSync(join(out, "fig2-candy-lengths.svg"), s.toString());
}

// ----------------------------- fig 3: the wall on the Long Lane -------------
if (ONLY.includes("3")) {
  const g = G.GARDENS.early, eps = 0.054;
  const rng = G.makeRng(5);
  let st = G.initMala([1.6, 0.43], g.lpGrad);
  const pts = [], walls = [];
  let nDiv = 0;
  const n = 8000;
  for (let i = 0; i < n; i++) {
    const r = G.nutsStep(st, eps, rng, g.lpGrad);
    if (r.divergent) { nDiv++; walls.push(st.x); }
    st = r.state; pts.push(st.x);
  }
  const b = { b: [0.9, 2.9], g: [-0.2, 1.4] };
  const s = new Svg(640, 420);
  const box = { x: 60, y: 20, w: 560, h: 320 };
  const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: [1, 1.5, 2, 2.5], yTicks: [0, 0.5, 1], xLabel: "β (transmission rate)", yLabel: "γ (recovery rate)" });
  heat(s, { x: box.x, y: box.y, w: box.w, h: ax.Y(0) - box.y }, g, { b: b.b, g: [0.001, 1.4] }, 70, 56);
  s.rect(box.x, ax.Y(0), box.w, ax.Y(b.g[0]) - ax.Y(0), { fill: "#d9d9d9", stroke: "none" });
  s.line(box.x, ax.Y(0), box.x + box.w, ax.Y(0), { stroke: C.ink, "stroke-width": 2 });
  s.text(box.x + box.w - 8, ax.Y(0) + 16, "γ < 0: no town here", { "font-size": 11, "text-anchor": "end", fill: "#555" });
  for (let i = 0; i < pts.length; i += 3) s.circle(ax.X(pts[i][0]), ax.Y(pts[i][1]), 1.3, { fill: C.ink, stroke: "none", "fill-opacity": 0.45 });
  for (let i = 0; i < walls.length; i += 3) cross(s, ax.X(walls[i][0]), ax.Y(walls[i][1]), 3, C.red);
  const share = walls.filter((w) => w[1] < 0.35).length / Math.max(walls.length, 1);
  nums.fig3 = { divergent: nDiv, frac: +(nDiv / n).toFixed(3), lowShare: +share.toFixed(2) };
  s.text(box.x + 10, box.y + 18, "black: where the sleigh went", { "font-size": 12, "font-weight": "bold" });
  s.text(box.x + 10, box.y + 34, "red ✗: glides that ran into the wall", { "font-size": 12, "font-weight": "bold", fill: C.red });
  s.text(60, 392, `One sleigh, ${n.toLocaleString("en-GB")} glides on the Long Lane. ${Math.round(100 * nDiv / n)}% of them ran off the bottom of the`, { "font-size": 11 });
  s.text(60, 407, "town and had to stop, even some that started high up: a long glide goes a long way.", { "font-size": 11 });
  writeFileSync(join(out, "fig3-wall.svg"), s.toString());
}

// ------------------------------------------- headline numbers, home town ----
if (ONLY.includes("4")) {
  const flu = G.GARDENS.flu;
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)].map((v) => +v.toFixed(3));
  const res = G.runNuts({ init: [1.62, 0.62], n: 6000, seed: 21, lpGrad: flu.lpGrad, eps: 0.048 });
  const post = res.chain.slice(1000);
  nums.flu = {
    meanAlpha: +res.meanAlpha.toFixed(2), stepsPerIter: +(res.steps / 5999).toFixed(1),
    beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])),
    D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])),
  };
  const run = (garden, eps, maxDepth, init) => {
    const r = G.runNuts({ init, n: 3000, seed: 5, lpGrad: garden.lpGrad, eps, maxDepth });
    const k = r.chain.slice(500);
    const e = Math.min(G.ess(k.map((p) => p[0])), G.ess(k.map((p) => p[1])));
    return { stepsPerIter: +(r.steps / 2999).toFixed(1), essPer1kIter: Math.round(1000 * e / k.length), per1kRuns: +(1000 * e / (2 * r.steps)).toFixed(1), div: r.divergent };
  };
  nums.presets = {
    home: run(flu, 0.048, 10, [1.73, 0.54]),
    tiny: run(flu, 0.01, 10, [1.73, 0.54]),
    lane: run(G.GARDENS.early, 0.054, 10, [1.6, 0.43]),
    leash: run(G.GARDENS.early, 0.054, 2, [1.6, 0.43]),
  };
}

console.log(JSON.stringify(nums, null, 1));
