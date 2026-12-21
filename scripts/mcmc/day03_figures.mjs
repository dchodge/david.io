// Static figures for Day 3 of "12 Days of MCMC" (Gibbs sampling).
//
//   node --no-warnings scripts/mcmc/day03_figures.mjs

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc03-gibbs-sampling");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616" };
const nums = {};

function heat(s, ax, box, garden, nx = 44, ny = 36) {
  const g = G.grid(nx, ny, garden.bounds, garden.logPost);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp((g.z[j * nx + i] - g.max) / 3);
    if (v < 0.04) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.8 * v).toFixed(2), stroke: "none" });
  }
}

// Profile along a street, drawn rising off the street line.
function profile(s, ax, street, amp, col = C.gold) {
  const K = street.p.length, h = (street.hi - street.lo) / K;
  const xs = [], ys = [];
  const at = (v) => (street.axis === 0 ? [ax.X(v), ax.Y(street.at)] : [ax.X(street.at), ax.Y(v)]);
  const [x0, y0] = at(street.lo), [x1, y1] = at(street.hi);
  s.line(x0, y0, x1, y1, { stroke: C.ink, "stroke-dasharray": "2 3" });
  xs.push(x0); ys.push(y0);
  for (let i = 0; i < K; i++) {
    const [x, y] = at(street.lo + (i + 0.5) * h);
    if (street.axis === 0) { xs.push(x); ys.push(y - amp * street.p[i]); } else { xs.push(x + amp * street.p[i]); ys.push(y); }
  }
  xs.push(x1); ys.push(y1);
  const d = linePath(xs, ys) + "Z";
  s.path(d, { fill: col, "fill-opacity": 0.25, stroke: col, "stroke-width": 2 });
}

// ---------------------------------------- fig 1: anatomy of a Gibbs sweep ---
{
  const flu = G.GARDENS.flu, b = flu.bounds;
  const s = new Svg(640, 360);
  const box = { x: 60, y: 30, w: 555, h: 270 };
  const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: [1.4, 1.6, 1.8, 2.0, 2.2], yTicks: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8], xLabel: "β (transmission rate)", yLabel: "γ (recovery rate)" });
  heat(s, ax, box, flu, 60, 40);
  const rng = G.makeRng(8);
  const start = { x: [1.45, 0.43], lp: flu.logPost([1.45, 0.43]) };
  const r1 = G.gibbsStep(start, 0, rng, flu.logPost, b, 200);
  const r2 = G.gibbsStep(r1.state, 1, rng, flu.logPost, b, 200);
  s.parts.push(`<clipPath id="f1"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/></clipPath><g clip-path="url(#f1)">`);
  profile(s, ax, r1.street, 60, C.gold);
  profile(s, ax, r2.street, 60, C.red);
  s.parts.push("</g>");
  const P = (p) => [ax.X(p[0]), ax.Y(p[1])];
  const [ax0, ay0] = P(start.x), [ax1, ay1] = P(r1.state.x), [ax2, ay2] = P(r2.state.x);
  s.path(linePath([ax0, ax1, ax2], [ay0, ay1, ay2]), { stroke: C.deep, "stroke-width": 4.5 });
  s.path(linePath([ax0, ax1, ax2], [ay0, ay1, ay2]), { stroke: C.gold, "stroke-width": 2.2 });
  s.circle(ax0, ay0, 5, { fill: "#fff", stroke: C.ink, "stroke-width": 1.5 });
  s.circle(ax1, ay1, 5, { fill: C.red, stroke: "#fff", "stroke-width": 1.5 });
  s.circle(ax2, ay2, 5, { fill: C.red, stroke: "#fff", "stroke-width": 1.5 });
  s.text(ax0 - 8, ay0 + 18, "start", { "font-size": 12, "text-anchor": "middle" });
  s.text(ax1 + 8, ay1 + 18, "① lands here", { "font-size": 12 });
  s.text(ax2 + 10, ay2 - 8, "② then here", { "font-size": 12 });
  s.text(box.x + 6, ay0 - 8, "① east–west: β given γ", { "font-size": 12, fill: "#8a6a0f", "font-weight": "bold" });
  s.text(ax1 + 8, box.y + 16, "② north–south street: γ given β", { "font-size": 12, fill: C.red, "font-weight": "bold" });
  s.text(60, 348, "Green: posterior. Gold, red: what the elves found along each street (the conditionals).", { "font-size": 11 });
  writeFileSync(join(out, "fig1-sweep.svg"), s.toString());
  nums.fig1 = { r1: r1.state.x, r2: r2.state.x };
}

// --------------------------------------- fig 2: zigzag, home vs the ridge ---
{
  const s = new Svg(640, 360);
  const panels = [
    { key: "flu", x: 55, ticks: { x: [1.4, 1.8, 2.2], y: [0.3, 0.5, 0.7] } },
    { key: "early", x: 360, ticks: { x: [1, 1.5, 2, 2.5], y: [0, 0.4, 0.8, 1.2] } },
  ];
  nums.zigzag = {};
  for (const p of panels) {
    const garden = G.GARDENS[p.key], b = garden.bounds;
    // long run for ESS per 1,000 sweeps
    const long = G.runGibbs({ init: garden.start, n: 6000, seed: 3, target: garden.logPost, bounds: b, K: 100 });
    const kept = long.chain.slice(1000);
    const essMin = Math.min(G.ess(kept.map((q) => q[0])), G.ess(kept.map((q) => q[1])));
    const per1k = 1000 * essMin / kept.length;
    const xs = kept.map((q) => q[0]), ys = kept.map((q) => q[1]);
    const mx = G.mean(xs), my = G.mean(ys);
    const cov = G.mean(xs.map((v, i) => (v - mx) * (ys[i] - my)));
    const corr = cov / Math.sqrt(G.mean(xs.map((v) => (v - mx) ** 2)) * G.mean(ys.map((v) => (v - my) ** 2)));
    nums.zigzag[p.key] = { essPer1kSweeps: per1k, corr };

    const box = { x: p.x, y: 48, w: 255, h: 240 };
    const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: p.ticks.x, yTicks: p.ticks.y, xLabel: "β", yLabel: p.x < 100 ? "γ" : "" });
    heat(s, ax, box, garden);
    const short = G.runGibbs({ init: garden.start, n: 31, seed: 4, target: garden.logPost, bounds: b, K: 100, record: true });
    const mv = short.moves;
    s.path(linePath(mv.map((q) => ax.X(q[0])), mv.map((q) => ax.Y(q[1]))), { stroke: C.deep, "stroke-width": 3.5 });
    s.path(linePath(mv.map((q) => ax.X(q[0])), mv.map((q) => ax.Y(q[1]))), { stroke: C.gold, "stroke-width": 1.6 });
    for (const q of short.chain) s.circle(ax.X(q[0]), ax.Y(q[1]), 2.2, { fill: C.red, stroke: "#fff", "stroke-width": 0.6 });
    s.circle(ax.X(garden.start[0]), ax.Y(garden.start[1]), 4.5, { fill: "#fff", stroke: C.ink, "stroke-width": 1.5 });
    const title = p.key === "flu" ? "Home town" : "Early-outbreak ridge";
    s.text(p.x, 20, `${title} (correlation ${corr.toFixed(2)})`, { "font-size": 12, "font-weight": "bold" });
    s.text(p.x, 38, `ESS ${Math.round(per1k)} per 1,000 sweeps`, { "font-size": 12, fill: p.key === "flu" ? C.green : C.red });
  }
  s.text(55, 350, "30 sweeps each. Gold: Santa's route, one street at a time. Red: end of each sweep.", { "font-size": 11 });
  writeFileSync(join(out, "fig2-zigzag.svg"), s.toString());
}

// ------------------------------------------- headline numbers, home town ----
{
  const flu = G.GARDENS.flu;
  const res = G.runGibbs({ init: flu.start, n: 6000, seed: 21, target: flu.logPost, bounds: flu.bounds, K: 100 });
  const post = res.chain.slice(1000);
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)];
  nums.flu = {
    beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])),
    D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])),
  };
}

console.log(JSON.stringify(nums, null, 1));
