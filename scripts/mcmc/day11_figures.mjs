// Static figures for Day 11 of "12 Days of MCMC" (pseudo-marginal MCMC and
// ABC, on the stochastic SIR model).
//
//   node --no-warnings scripts/mcmc/day11_figures.mjs [figs, e.g. 13]

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { DICE_GRIDS } from "../../assets/js/mcmc/day11_grids.js";
import { Svg, linePath } from "./svg.mjs";
import { CHAIN_COLOURS, traceFigure } from "./chains.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc11-pseudo-marginal");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94", grey: "#8a8a8a", plum: "#7a3b8f" };
const nums = {};
const ONLY = process.argv[2] || "12345";
const HOUSE = [1.9, 0.52];
const SIG = [0.16, 0.04];
const DG = DICE_GRIDS.flu, DB = DG.bounds;
const sd = (a) => { const m = G.mean(a); return Math.sqrt(G.mean(a.map((v) => (v - m) ** 2))); };

// The dice town's truth, from the precomputed map.
function gridTruth() {
  let W = 0; const m = [0, 0], mb = new Array(DG.nx).fill(0);
  for (let j = 0; j < DG.ny; j++) for (let i = 0; i < DG.nx; i++) {
    const w = Math.exp(DG.z[j * DG.nx + i]); if (!(w > 0)) continue;
    const x = [DB.b[0] + (i + 0.5) / DG.nx * (DB.b[1] - DB.b[0]), DB.g[0] + (j + 0.5) / DG.ny * (DB.g[1] - DB.g[0])];
    W += w; m[0] += w * x[0]; m[1] += w * x[1]; mb[i] += w;
  }
  m[0] /= W; m[1] /= W;
  let v = [0, 0];
  for (let j = 0; j < DG.ny; j++) for (let i = 0; i < DG.nx; i++) {
    const w = Math.exp(DG.z[j * DG.nx + i]) / W; if (!(w > 0)) continue;
    const x = [DB.b[0] + (i + 0.5) / DG.nx * (DB.b[1] - DB.b[0]), DB.g[0] + (j + 0.5) / DG.ny * (DB.g[1] - DB.g[0])];
    v[0] += w * (x[0] - m[0]) ** 2; v[1] += w * (x[1] - m[1]) ** 2;
  }
  const h = (DB.b[1] - DB.b[0]) / DG.nx;
  return { mean: m, sd: v.map(Math.sqrt), betaDens: mb.map((w, i) => [DB.b[0] + (i + 0.5) * h, w / W / h]) };
}
const TR = gridTruth();
nums.truth = { mean: TR.mean.map((v) => +v.toFixed(3)), sd: TR.sd.map((v) => +v.toFixed(3)) };

// smoothed density of samples on a grid (Gaussian kernel)
function kde(xs, lo, hi, n = 120, bw = null) {
  const s = sd(xs), h = bw || 1.06 * s * Math.pow(xs.length, -0.2);
  const step = Math.max(1, Math.floor(xs.length / 4000)), sub = xs.filter((_, i) => i % step === 0);
  return Array.from({ length: n }, (_, k) => {
    const x = lo + (k + 0.5) / n * (hi - lo);
    let d = 0; for (const v of sub) d += Math.exp(-0.5 * ((x - v) / h) ** 2);
    return [x, d / (sub.length * h * Math.sqrt(2 * Math.PI))];
  });
}

// --------------------------- fig 1: the particle filter, and its noise -----
if (ONLY.includes("1")) {
  const s = new Svg(700, 330);
  // left: 40 simulated outbreaks at the house, kept lineages after filtering
  const rng = G.makeRng(21);
  const raw = Array.from({ length: 40 }, () => [1, ...G.sirSim(HOUSE[0], HOUSE[1], rng)]);
  const pf = G.pfLogLik(HOUSE[0], HOUSE[1], 40, rng, 14, 40);
  const box = { x: 60, y: 40, w: 270, h: 220 };
  const ax = s.axes(box, { x: [0, 14], y: [0, 450] }, { xTicks: [0, 7, 14], yTicks: [0, 200, 400], xLabel: "day", yLabel: "boys in bed" });
  for (const r of raw) s.path(linePath(r.map((_, d) => ax.X(d)), r.map((v) => ax.Y(Math.min(v, 450)))), { stroke: C.grey, "stroke-width": 0.8, "stroke-opacity": 0.6 });
  for (const r of pf.paths) s.path(linePath(r.map((_, d) => ax.X(d)), r.map((v) => ax.Y(Math.min(v, 450)))), { stroke: C.gold, "stroke-width": 1.4, "stroke-opacity": 0.8 });
  G.DATA.inBed.forEach((y, i) => s.circle(ax.X(i + 1), ax.Y(y), 3.5, { fill: "#fff", stroke: C.ink, "stroke-width": 1.5 }));
  const dead = raw.filter((r) => r[14] === 0 && Math.max(...r) < 20).length;
  nums.fig1 = { dead, of: 40 };
  s.text(box.x, 24, "40 outbreaks at β = 1.9, γ = 0.52", { "font-size": 12, "font-weight": "bold" });
  s.text(box.x + box.w - 6, box.y + 16, "grey: simulated freely", { "font-size": 11, "text-anchor": "end", fill: C.grey });
  s.text(box.x + box.w - 6, box.y + 30, "gold: kept by the filter", { "font-size": 11, "text-anchor": "end", fill: C.gold, stroke: "#fff", "stroke-width": 3, "paint-order": "stroke" });
  // right: spread of the log-likelihood estimate for P = 3, 10, 30, 100
  const Ps = [3, 10, 30, 100], est = {};
  for (const P of Ps) { const r2 = G.makeRng(100 + P); est[P] = Array.from({ length: 400 }, () => G.pfLogLik(HOUSE[0], HOUSE[1], P, r2).ll); }
  nums.fig1.sd = Object.fromEntries(Ps.map((P) => [P, +sd(est[P]).toFixed(2)]));
  nums.fig1.median = Object.fromEntries(Ps.map((P) => [P, +[...est[P]].sort((a, b) => a - b)[200].toFixed(2)]));
  const lo = -412, hi = -400;
  const bx = { x: 410, y: 40, w: 270, h: 220 };
  s.axes(bx, { x: [lo, hi], y: [0, Ps.length] }, { xTicks: [-412, -408, -404, -400], yTicks: [], xLabel: "estimated log-likelihood" });
  Ps.forEach((P, k) => {
    const y0 = bx.y + bx.h - k * (bx.h / Ps.length) - 6, hh = bx.h / Ps.length - 14;
    const nb = 48, cnt = new Array(nb).fill(0); let off = 0;
    for (const v of est[P]) { const b = Math.floor((v - lo) / (hi - lo) * nb); if (b >= 0 && b < nb) cnt[b]++; else off++; }
    const mxc = Math.max(...cnt);
    cnt.forEach((c, b) => { if (c) s.rect(bx.x + b * bx.w / nb, y0 - c / mxc * hh, bx.w / nb - 0.5, c / mxc * hh, { fill: C.blue, "fill-opacity": 0.75, stroke: "none" }); });
    s.text(bx.x + 6, y0 - hh + 4, `P = ${P}: sd ${sd(est[P]) < 10 ? sd(est[P]).toFixed(2) : Math.round(sd(est[P]))}${off ? `, ${Math.round(100 * off / est[P].length)}% off the scale` : ""}`, { "font-size": 11 });
  });
  s.text(bx.x, 24, "400 estimates at the same house", { "font-size": 12, "font-weight": "bold" });
  writeFileSync(join(out, "fig1-filter.svg"), s.toString());
}

// ------------------- fig 2: sticky Santa, and the best number of rolls ------
if (ONLY.includes("2")) {
  const n = 10000, Ps = [2, 3, 5, 10, 20, 40, 80], res = {};
  for (const P of Ps) {
    const r = G.runPm({ init: HOUSE, sigma: SIG, n, seed: 11, estimate: G.pfLogPost(P) });
    const k = r.chain.slice(1000);
    const e = Math.min(G.ess(k.map((p) => p[0])), G.ess(k.map((p) => p[1])));
    let run = 0, best = 0; for (let i = 1; i < n; i++) { if (r.chain[i] === r.chain[i - 1]) { run++; best = Math.max(best, run); } else run = 0; }
    res[P] = { chain: r.chain, acc: r.acceptRate, per: 1000 * e / ((n - 1000) * P), stuck: best, ess: e };
  }
  nums.fig2 = Object.fromEntries(Ps.map((P) => [P, { acc: +res[P].acc.toFixed(3), per1kSims: +res[P].per.toFixed(2), stuck: res[P].stuck, ess: Math.round(res[P].ess) }]));
  const s = new Svg(700, 400);
  const show = [3, 10, 80];
  show.forEach((P, k) => {
    const box = { x: 60, y: 30 + k * 118, w: 360, h: 80 };
    const ax = s.axes(box, { x: [0, 3000], y: [1.4, 2.6] }, { xTicks: k === 2 ? [0, 1000, 2000, 3000] : [], yTicks: [1.5, 2, 2.5] });
    const ch = res[P].chain.slice(0, 3000);
    s.path(linePath(ch.map((_, t) => ax.X(t)), ch.map((p) => ax.Y(Math.max(1.4, Math.min(2.6, p[0]))))), { stroke: CHAIN_COLOURS[k], "stroke-width": 1 });
    s.text(box.x, box.y - 6, `P = ${P}: ${Math.round(100 * res[P].acc)}% accepted, longest stuck ${res[P].stuck} steps`, { "font-size": 12, "font-weight": "bold" });
    s.text(26, box.y + box.h / 2 + 4, "β", { "font-size": 13, "text-anchor": "middle" });
  });
  s.text(240, 392, "iteration", { "font-size": 13, "text-anchor": "middle" });
  const bx = { x: 480, y: 30, w: 200, h: 316 };
  const ymax = Math.ceil(Math.max(...Ps.map((P) => res[P].per)) + 0.5);
  const ax = s.axes(bx, { x: [Math.log(1.5), Math.log(100)], y: [0, ymax] }, { yTicks: Array.from({ length: ymax + 1 }, (_, i) => i).filter((v) => v % 2 === 0) });
  for (const P of [2, 5, 10, 20, 50, 100].filter((v) => v <= 100)) { s.line(ax.X(Math.log(P)), bx.y + bx.h, ax.X(Math.log(P)), bx.y + bx.h + 4); s.text(ax.X(Math.log(P)), bx.y + bx.h + 16, P, { "font-size": 12, "text-anchor": "middle" }); }
  s.text(bx.x + bx.w / 2, bx.y + bx.h + 32, "simulations per look-up, P", { "font-size": 13, "text-anchor": "middle" });
  s.path(linePath(Ps.map((P) => ax.X(Math.log(P))), Ps.map((P) => ax.Y(res[P].per))), { stroke: C.ink, "stroke-width": 1.5 });
  for (const P of Ps) s.circle(ax.X(Math.log(P)), ax.Y(res[P].per), 3.5, { fill: show.includes(P) ? CHAIN_COLOURS[show.indexOf(P)] : C.ink });
  s.text(bx.x + bx.w / 2, 22, "effective draws per 1,000 sims", { "font-size": 12, "font-weight": "bold", "text-anchor": "middle" });
  writeFileSync(join(out, "fig2-sticky.svg"), s.toString());
}

// --------------- fig 3: the Rudolph check, keeping vs re-rolling ---------
const keep4 = {}, reroll4 = {};
function four(refresh) {
  const garden = { bounds: DB, short: ["β", "γ"] };
  const rng = G.makeRng(99);
  const chains = [];
  for (let c = 0; c < 4; c++) {
    const init = [DB.b[0] + rng.unif() * (DB.b[1] - DB.b[0]), DB.g[0] + rng.unif() * (DB.g[1] - DB.g[0])];
    chains.push(G.runPm({ init, sigma: SIG, n: 22000, seed: 1000 + c, estimate: G.pfLogPost(10), refresh }).chain);
  }
  const kept = chains.map((ch) => ch.slice(2000));
  const rh = Math.max(G.rhat(kept.map((k) => k.map((p) => p[0]))), G.rhat(kept.map((k) => k.map((p) => p[1]))));
  return { garden, chains, kept, rhat: rh };
}
if (ONLY.includes("3") || ONLY.includes("4") || ONLY.includes("5")) {
  Object.assign(keep4, four(false));
  Object.assign(reroll4, four(true));
  const pool = (r) => r.kept.flat();
  for (const [name, r] of [["keep", keep4], ["reroll", reroll4]]) {
    const p = pool(r);
    nums[name] = { rhat: +r.rhat.toFixed(3), mean: [0, 1].map((k) => +G.mean(p.map((q) => q[k])).toFixed(3)), sd: [0, 1].map((k) => +sd(p.map((q) => q[k])).toFixed(3)) };
  }
}
if (ONLY.includes("3")) {
  const svg = traceFigure([
    { title: "Keep the estimate at Santa's house (pseudo-marginal), P = 10", res: keep4, garden: { bounds: { b: [1.2, 3.2], g: DB.g }, short: ["β", "γ"] }, ticks: [1.2, 2.2, 3.2], refs: [TR.mean[0] - 2 * TR.sd[0], TR.mean[0] + 2 * TR.sd[0]] },
    { title: "Re-roll it every step (Monte Carlo within Metropolis), P = 10", res: reroll4, garden: { bounds: { b: [1.2, 3.2], g: DB.g }, short: ["β", "γ"] }, ticks: [1.2, 2.2, 3.2], refs: [TR.mean[0] - 2 * TR.sd[0], TR.mean[0] + 2 * TR.sd[0]] },
  ], { k: 0, note: "Dashed lines: the true posterior mean of β ± 2 sd (from the map). Shaded: burn-in." });
  writeFileSync(join(out, "fig3-rudolph.svg"), svg);
}

// ------------------------- fig 4: wrong answers: re-rolling, and ABC -------
if (ONLY.includes("4")) {
  const abc = {};
  for (const eps of [100, 60, 40]) {
    const est = G.abcLogPost(eps);
    const r = G.runPm({ init: HOUSE, sigma: SIG.map((v) => v * 1.5), n: 60000, seed: 5, estimate: est });
    const k = r.chain.slice(5000).map((p) => p[0]);
    abc[eps] = { beta: k, acc: r.acceptRate, ess: G.ess(k), mean: G.mean(k), sd: sd(k), gsd: sd(r.chain.slice(5000).map((p) => p[1])) };
  }
  nums.abc = Object.fromEntries(Object.entries(abc).map(([e, a]) => [e, { acc: +a.acc.toFixed(4), ess: Math.round(a.ess), mean: +a.mean.toFixed(3), sd: +a.sd.toFixed(3), gsd: +a.gsd.toFixed(3), per1kSims: +(1000 * a.ess / 55000).toFixed(2) }]));
  const s = new Svg(700, 330);
  const lo = 1.2, hi = 3.4;
  const panel = (box, title, lines) => {
    const ymax = 4.5;
    const ax = s.axes(box, { x: [lo, hi], y: [0, ymax] }, { xTicks: [1.5, 2, 2.5, 3], yTicks: [], xLabel: "β (transmission rate)" });
    s.path(linePath(TR.betaDens.map((d) => ax.X(d[0])), TR.betaDens.map((d) => ax.Y(Math.min(d[1], ymax)))), { stroke: C.green, "stroke-width": 0, fill: C.green, "fill-opacity": 0.18 });
    s.path(linePath(TR.betaDens.map((d) => ax.X(d[0])), TR.betaDens.map((d) => ax.Y(Math.min(d[1], ymax)))), { stroke: C.green, "stroke-width": 2 });
    lines.forEach((l, k) => {
      const d = kde(l.xs, lo, hi);
      s.path(linePath(d.map((p) => ax.X(p[0])), d.map((p) => ax.Y(Math.min(p[1], ymax)))), { stroke: l.col, "stroke-width": 1.8, "stroke-dasharray": l.dash || "" });
      s.text(box.x + box.w - 6, box.y + 32 + 15 * k, l.label, { "font-size": 11, "text-anchor": "end", fill: l.col, stroke: "#fff", "stroke-width": 3, "paint-order": "stroke" });
    });
    s.text(box.x + box.w - 6, box.y + 17, "shaded: the truth", { "font-size": 11, "text-anchor": "end", fill: C.green });
    s.text(box.x, box.y - 10, title, { "font-size": 12, "font-weight": "bold" });
  };
  panel({ x: 40, y: 40, w: 290, h: 230 }, "Keep or re-roll? (P = 10)", [
    { xs: keep4.kept.flat().map((p) => p[0]), col: C.ink, label: "keep" },
    { xs: reroll4.kept.flat().map((p) => p[0]), col: C.red, label: "re-roll", dash: "5 3" },
  ]);
  panel({ x: 390, y: 40, w: 290, h: 230 }, "ABC at three tolerances", [100, 60, 40].map((e, k) => ({ xs: abc[e].beta, col: [C.grey, C.blue, C.red][k], label: `ε = ${e} boys (${(100 * abc[e].acc).toFixed(1)}% accepted)`, dash: ["", "5 3", ""][k] })));
  writeFileSync(join(out, "fig4-wrong.svg"), s.toString());
}

// ------------------------------------------------------ numbers -------------
if (ONLY.includes("5")) {
  const p = keep4.kept.flat();
  const q = (a, f) => G.quantile(a, f);
  const rows = { beta: p.map((x) => x[0]), gamma: p.map((x) => x[1]), inf: p.map((x) => 1 / x[1]), R0: p.map((x) => x[0] / x[1]) };
  nums.table = Object.fromEntries(Object.entries(rows).map(([k, a]) => [k, [G.mean(a), q(a, 0.025), q(a, 0.975)].map((v) => +v.toFixed(2))]));
  const ode = G.runAm({ init: [1.7, 0.5], sigma0: 0.05, n: 60000, seed: 3 }).chain.slice(10000);
  nums.odeTable = Object.fromEntries(Object.entries({ beta: ode.map((x) => x[0]), gamma: ode.map((x) => x[1]), inf: ode.map((x) => 1 / x[1]), R0: ode.map((x) => x[0] / x[1]) }).map(([k, a]) => [k, [G.mean(a), q(a, 0.025), q(a, 0.975)].map((v) => +v.toFixed(2))]));
  nums.ess = [0, 1].map((k) => Math.round(keep4.kept.reduce((t, c) => t + G.ess(c.map((x) => x[k])), 0)));
  nums.sims = 4 * 22000 * 10;
}
console.log(JSON.stringify(nums, null, 1));
