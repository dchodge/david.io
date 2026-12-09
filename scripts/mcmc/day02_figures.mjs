// Static figures for Day 2 of "12 Days of MCMC" (adaptive Metropolis).
//
//   node scripts/mcmc/day02_figures.mjs

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc02-adaptive-metropolis");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a" };
const nums = {};

// ------------------------------------- fig 1: the bee learns its step size --
{
  const N = 4000, flu = G.GARDENS.flu;
  const starts = [
    { s0: 0.003, name: "timid: σ₀ = 0.003", col: C.gold },
    { s0: 1, name: "lazy: σ₀ = 1", col: C.red },
    { s0: 0.07, name: "Day 1 tuned: σ₀ = 0.07", col: C.green },
  ];
  const s = new Svg(640, 330);
  const lo = -3, hi = 0.5;
  const ax = s.axes({ x: 60, y: 15, w: 555, h: 240 }, { x: [0, N], y: [lo, hi] },
    { xTicks: [0, 1000, 2000, 3000, 4000], yTicks: [], xLabel: "iteration", yLabel: "step size in β (log scale)" });
  for (const v of [0.001, 0.01, 0.1, 1]) {
    const y = ax.Y(Math.log10(v));
    s.line(ax.X(0) - 4, y, ax.X(0), y);
    s.text(ax.X(0) - 7, y + 4, String(v), { "text-anchor": "end", "font-size": 12 });
    s.line(ax.X(0), y, ax.X(N), y, { stroke: "#ddd" });
  }
  starts.forEach((st, k) => {
    const r = G.runAm({ init: flu.start, sigma0: st.s0, n: N, seed: 30 + k, record: true });
    const ys = r.steps.map((v) => Math.log10(v[0]));
    s.path(linePath(ys.map((_, i) => ax.X(i + 1)), ys.map((v) => ax.Y(Math.max(lo, Math.min(hi, v))))), { stroke: st.col, "stroke-width": 2 });
    s.line(65 + k * 190, 300, 90 + k * 190, 300, { stroke: st.col, "stroke-width": 2.5 });
    s.text(95 + k * 190, 304, st.name, { "font-size": 11 });
    nums["final_step_" + st.s0] = r.steps.at(-1)[0];
  });
  writeFileSync(join(out, "fig1-learning.svg"), s.toString());
}

// ------------------------------ fig 2: round vs learned proposals on ridge --
{
  const early = G.GARDENS.early, b = early.bounds, N = 3000;
  const tr = G.truth(early, 220);
  // pilot-tuned isotropic RWM (what you'd do by hand)
  const rng = G.makeRng(5);
  let sigma = 1, st = { x: early.start.slice(), lp: early.logPost(early.start) };
  for (let round = 0; round < 30; round++) {
    let a = 0;
    for (let i = 0; i < 300; i++) { const r = G.rwmStep(st, sigma, rng, early.logPost); st = r.state; if (r.accepted) a++; }
    sigma *= Math.exp(a / 300 - 0.35) ** 3;
  }
  const rw = G.runRwm({ init: early.start, sigma, n: N, seed: 41, target: early.logPost });
  const am = G.runAm({ init: early.start, sigma0: 1, n: N, seed: 42, target: early.logPost });
  const essOf = (ch) => Math.min(G.ess(ch.slice(N / 2).map((p) => p[0])), G.ess(ch.slice(N / 2).map((p) => p[1])));
  nums.ridge = { rwmSigma: sigma, rwmAcc: rw.acceptRate, rwmEss: essOf(rw.chain), amAcc: am.acceptRate, amEss: essOf(am.chain), truth: tr };

  const g = G.grid(44, 36, b, early.logPost);
  const s = new Svg(640, 330);
  const panels = [
    { x: 55, title: `Day 1 Santa (hand-tuned σ = ${sigma.toFixed(2)}): ESS ${Math.round(nums.ridge.rwmEss)}`, chain: rw.chain, cov: [[sigma * sigma, 0], [0, sigma * sigma]] },
    { x: 360, title: `Adaptive Santa (σ₀ = 1): ESS ${Math.round(nums.ridge.amEss)}`, chain: am.chain, cov: G.amProposalCov(am.ad) },
  ];
  for (const p of panels) {
    const ax = s.axes({ x: p.x, y: 30, w: 255, h: 240 }, { x: b.b, y: b.g },
      { xTicks: [1, 1.5, 2, 2.5], yTicks: p.x < 100 ? [0, 0.4, 0.8, 1.2] : [], xLabel: "β", yLabel: p.x < 100 ? "γ" : "" });
    const cw = 255 / g.nx, chh = 240 / g.ny;
    for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
      const v = Math.exp((g.z[j * g.nx + i] - g.max) / 3);
      if (v < 0.04) continue;
      s.rect(p.x + i * cw, 30 + (g.ny - 1 - j) * chh, cw + 0.3, chh + 0.3, { fill: C.green, "fill-opacity": (0.85 * v).toFixed(2), stroke: "none" });
    }
    for (const q of p.chain.slice(N / 2).filter((_, i) => i % 3 === 0)) {
      s.circle(ax.X(q[0]), ax.Y(q[1]), 1.6, { fill: C.red, stroke: "none" });
    }
    // proposal ellipse (1 sd), centred on the posterior mean, clipped to panel
    const L = G.chol2(p.cov), c = tr.mean, pts = [];
    const clip = `clip${p.x}`;
    s.parts.push(`<clipPath id="${clip}"><rect x="${p.x}" y="30" width="255" height="240"/></clipPath>`);
    for (let k = 0; k <= 64; k++) {
      const t = k / 64 * 2 * Math.PI, u = Math.cos(t), v = Math.sin(t);
      pts.push([ax.X(c[0] + L[0][0] * u), ax.Y(c[1] + L[1][0] * u + L[1][1] * v)]);
    }
    const d = linePath(pts.map((q) => q[0]), pts.map((q) => q[1]));
    s.path(d, { stroke: C.deep, "stroke-width": 5, "clip-path": `url(#${clip})` });
    s.path(d, { stroke: C.gold, "stroke-width": 2.5, "stroke-dasharray": "6 4", "clip-path": `url(#${clip})` });
    s.text(p.x, 22, p.title, { "font-size": 12, "font-weight": "bold" });
  }
  s.text(55, 318, "Green: posterior. Red: draws (2nd half of 3,000). Gold dashed: proposal (1 sd).", { "font-size": 11 });
  writeFileSync(join(out, "fig2-ridge.svg"), s.toString());
}

// ----------------------------------- headline numbers on the home garden ----
{
  const flu = G.GARDENS.flu;
  const res = G.runAm({ init: flu.start, sigma0: 1, n: 22000, seed: 21 });
  const post = res.chain.slice(2000);
  const R0 = post.map((x) => x[0] / x[1]);
  nums.flu = {
    acc: res.acceptRate,
    beta: [G.mean(post.map((x) => x[0])), G.quantile(post.map((x) => x[0]), 0.025), G.quantile(post.map((x) => x[0]), 0.975)],
    gamma: [G.mean(post.map((x) => x[1])), G.quantile(post.map((x) => x[1]), 0.025), G.quantile(post.map((x) => x[1]), 0.975)],
    R0: [G.mean(R0), G.quantile(R0, 0.025), G.quantile(R0, 0.975)],
    D: [G.mean(post.map((x) => 1 / x[1])), G.quantile(post.map((x) => 1 / x[1]), 0.025), G.quantile(post.map((x) => 1 / x[1]), 0.975)],
  };
}

console.log(JSON.stringify(nums, null, 1));
