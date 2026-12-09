// Static figures for Day 1 of "12 Days of MCMC" (random-walk Metropolis).
// Uses exactly the same model and sampler code as the in-page widget.
//
//   node scripts/mcmc/day01_figures.mjs
//
// Writes SVGs into content/post/mcmc01-random-walk-metropolis/ and prints the
// numbers quoted in the post.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc01-random-walk-metropolis");
const START = [1.42, 0.74];
// Festive palette (same as the widget): holly green, berry red, gold.
const C = { green: "#1f6f43", red: "#b3202a", gold: "#c9971a" };

// ------------------------------------------- fig 0: the five gardens -------
{
  const names = { flu: "Home town", early: "The Long Lane", banana: "Candy Cane Lane", donut: "The Wreath", islands: "Two Villages" };
  const tags = { flu: "real · 14 days", early: "real · 5 days", banana: "wild · banana", donut: "wild · ring", islands: "wild · two modes" };
  const s = new Svg(640, 175);
  const W = 112, gap = 14, x0 = 13, y0 = 30, n = 34;
  Object.entries(G.GARDENS).forEach(([k, garden], idx) => {
    const g = G.grid(n, n, garden.bounds, garden.logPost);
    const px = x0 + idx * (W + gap), cw = W / n;
    s.rect(px, y0, W, W, { fill: "#fff" });
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const v = Math.exp((g.z[j * n + i] - g.max) / 3);
      if (v < 0.03) continue;
      s.rect(px + i * cw, y0 + (n - 1 - j) * cw, cw + 0.3, cw + 0.3, { fill: C.green, "fill-opacity": (0.9 * v).toFixed(2), stroke: "none" });
    }
    s.rect(px, y0, W, W, { "stroke-width": 1.5 });
    s.text(px + W / 2, y0 - 10, names[k], { "text-anchor": "middle", "font-size": 12, "font-weight": "bold" });
    s.text(px + W / 2, y0 + W + 16, tags[k], { "text-anchor": "middle", "font-size": 11, fill: k === "flu" || k === "early" ? C.green : C.red });
  });
  writeFileSync(join(out, "fig0-gardens.svg"), s.toString());
}

// ------------------------------------------------- fig 1: data + guesses ----
{
  const s = new Svg(640, 395);
  const ax = s.axes({ x: 55, y: 15, w: 560, h: 260 }, { x: [0, 14], y: [0, 400] },
    { xTicks: [0, 2, 4, 6, 8, 10, 12, 14], yTicks: [0, 100, 200, 300, 400], xLabel: "day of outbreak", yLabel: "boys in bed" });
  const guesses = [
    { b: 1.4, g: 0.6, dash: "6 4", col: C.gold, label: "β = 1.40, γ = 0.60  (R₀ ≈ 2.3): too slow" },
    { b: 2.1, g: 0.35, dash: "2 3", col: C.red, label: "β = 2.10, γ = 0.35  (R₀ = 6.0): too big" },
    { b: 1.73, g: 0.54, dash: "", col: C.green, label: "β = 1.73, γ = 0.54  (R₀ ≈ 3.2): about right" },
  ];
  guesses.forEach((q, i) => {
    const c = G.sirCurve(q.b, q.g);
    s.path(linePath(c.t.map(ax.X), c.y.map(ax.Y)), { stroke: q.col, "stroke-width": i === 2 ? 2.8 : 2.2, "stroke-dasharray": q.dash });
    const ly = 330 + i * 20;
    s.line(70, ly, 110, ly, { stroke: q.col, "stroke-width": i === 2 ? 2.8 : 2.2, "stroke-dasharray": q.dash });
    s.text(118, ly + 4, q.label, { "font-size": 12 });
  });
  G.DATA.days.forEach((d, i) => s.circle(ax.X(d), ax.Y(G.DATA.inBed[i]), 4, { fill: "#fff", "stroke-width": 1.8 }));
  writeFileSync(join(out, "fig1-data.svg"), s.toString());
}

// --------------------------------------------- fig 2: Goldilocks traces -----
const runs = [
  { sigma: 0.004, name: "Tiny hops", seed: 11, col: C.gold },
  { sigma: 0.8, name: "Giant leaps", seed: 12, col: C.red },
  { sigma: 0.07, name: "About right", seed: 13, col: C.green },
];
const N2 = 3000;
{
  const s = new Svg(640, 470);
  runs.forEach((r, k) => {
    const res = G.runRwm({ init: START, sigma: r.sigma, n: N2, seed: r.seed });
    const beta = res.chain.map((x) => x[0]);
    const half = beta.slice(N2 / 2);
    r.acc = res.acceptRate;
    r.ess = G.ess(half);
    const ax = s.axes({ x: 55, y: 30 + k * 145, w: 560, h: 100 }, { x: [0, N2], y: [1.3, 2.2] },
      { xTicks: k === 2 ? [0, 1000, 2000, 3000] : [], yTicks: [1.4, 1.8, 2.2], xLabel: k === 2 ? "iteration" : "", yLabel: "β" });
    const clamp = (v) => Math.min(2.2, Math.max(1.3, v));
    s.path(linePath(beta.map((_, i) => ax.X(i)), beta.map((v) => ax.Y(clamp(v)))), { stroke: r.col, "stroke-width": 1.2 });
    s.line(ax.X(0), ax.Y(1.732), ax.X(N2), ax.Y(1.732), { "stroke-dasharray": "3 3", stroke: "#888" });
    s.text(ax.X(0), 30 + k * 145 - 8,
      `${r.name}: σ = ${r.sigma}  ·  acceptance ${r.acc.toFixed(2)}  ·  ESS ${Math.round(r.ess)} of ${half.length}`,
      { "font-size": 13, "font-weight": "bold" });
  });
  writeFileSync(join(out, "fig2-goldilocks.svg"), s.toString());
}

// ---------------------------------- fig 3: posterior predictive + R0 --------
let summary;
{
  const res = G.runRwm({ init: START, sigma: 0.07, n: 22000, seed: 21 });
  const post = res.chain.slice(2000);
  const R0 = post.map((x) => x[0] / x[1]);
  const D = post.map((x) => 1 / x[1]);
  summary = {
    acceptance: res.acceptRate,
    beta: [G.mean(post.map((x) => x[0])), G.quantile(post.map((x) => x[0]), 0.025), G.quantile(post.map((x) => x[0]), 0.975)],
    gamma: [G.mean(post.map((x) => x[1])), G.quantile(post.map((x) => x[1]), 0.025), G.quantile(post.map((x) => x[1]), 0.975)],
    R0: [G.mean(R0), G.quantile(R0, 0.025), G.quantile(R0, 0.975)],
    D: [G.mean(D), G.quantile(D, 0.025), G.quantile(D, 0.975)],
    essBeta: G.ess(post.map((x) => x[0])),
    essGamma: G.ess(post.map((x) => x[1])),
    n: post.length,
  };

  const s = new Svg(640, 300);
  const ax = s.axes({ x: 55, y: 15, w: 340, h: 235 }, { x: [0, 14], y: [0, 400] },
    { xTicks: [0, 2, 4, 6, 8, 10, 12, 14], yTicks: [0, 100, 200, 300, 400], xLabel: "day of outbreak", yLabel: "boys in bed" });
  const rng = G.makeRng(5);
  for (let i = 0; i < 100; i++) {
    const p = post[Math.floor(rng.unif() * post.length)];
    const c = G.sirCurve(p[0], p[1]);
    s.path(linePath(c.t.map(ax.X), c.y.map(ax.Y)), { stroke: C.green, "stroke-width": 1, "stroke-opacity": 0.18 });
  }
  G.DATA.days.forEach((d, i) => s.circle(ax.X(d), ax.Y(G.DATA.inBed[i]), 4, { fill: "#fff", "stroke-width": 1.8 }));

  // R0 histogram
  const lo = 2.5, hi = 4.1, nb = 32, counts = new Array(nb).fill(0);
  R0.forEach((r) => { const k = Math.floor((r - lo) / (hi - lo) * nb); if (k >= 0 && k < nb) counts[k]++; });
  const cmax = Math.max(...counts);
  const hx = s.axes({ x: 440, y: 15, w: 180, h: 235 }, { x: [lo, hi], y: [0, cmax * 1.1] },
    { xTicks: [2.5, 3.0, 3.5, 4.0], yTicks: [], xLabel: "R₀ = β / γ", yLabel: "" });
  counts.forEach((c, k) => {
    const x0 = hx.X(lo + k / nb * (hi - lo)), x1 = hx.X(lo + (k + 1) / nb * (hi - lo));
    s.rect(x0, hx.Y(c), x1 - x0 - 0.5, hx.Y(0) - hx.Y(c), { fill: C.red, stroke: "none" });
  });
  s.line(hx.X(summary.R0[1]), hx.Y(cmax * 1.05), hx.X(summary.R0[2]), hx.Y(cmax * 1.05), { stroke: C.gold, "stroke-width": 3 });
  s.text(hx.X(lo) + 2, 12, `${summary.R0[0].toFixed(2)} (${summary.R0[1].toFixed(2)}–${summary.R0[2].toFixed(2)})`, { "font-size": 12 });
  writeFileSync(join(out, "fig3-predictive.svg"), s.toString());
}

console.log(JSON.stringify({ goldilocks: runs.map(({ name, sigma, acc, ess }) => ({ name, sigma, acc, ess })), summary }, null, 2));
