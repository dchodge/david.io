// Static figures for Day 10 of "12 Days of MCMC" (sequential Monte Carlo
// with likelihood tempering).
//
//   node --no-warnings scripts/mcmc/day10_figures.mjs [figs, e.g. 13]

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";
import { CHAIN_COLOURS } from "./chains.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc10-smc");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94", grey: "#8a8a8a" };
const nums = {};
const ONLY = process.argv[2] || "12345";
const isl = G.GARDENS.islands, flu = G.GARDENS.flu;

function heat(s, box, target, bounds, nx = 60, ny = 44) {
  const g = G.grid(nx, ny, bounds, target);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp(g.z[j * nx + i] - g.max);
    if (v < 0.01) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.6 * Math.sqrt(v)).toFixed(2), stroke: "none" });
  }
}
const smallShare = (xs, ws) => { let a = 0, t = 0; xs.forEach((x, i) => { const w = ws ? ws[i] : 1; t += w; if (x[0] < 0) a += w; }); return a / t; };

// -------------------------- fig 1: Two Villages coming into focus ----------
// One run, 1,000 Santas; the crowd after each stage (weighed, resampled,
// hopped), on the town at that stage's focus phi.
if (ONLY.includes("1")) {
  const rng = G.makeRng(7);
  const st = G.smcInit(isl, 1000, rng, { ess: 0.5, moves: 5 });
  const snaps = [{ phi: 0, xs: st.xs.slice() }];
  while (!(st.phi >= 1 && st.phase === "weigh")) {
    G.smcPhase(st, rng);
    if (st.phase === "weigh") snaps.push({ phi: st.phi, xs: st.xs.slice(), unique: st.unique, acc: st.acc });
  }
  nums.fig1 = snaps.map((o) => ({ phi: +o.phi.toPrecision(3), small: +smallShare(o.xs).toFixed(3), unique: o.unique, acc: o.acc && +o.acc.toFixed(2) }));
  const K = snaps.length, w = Math.floor((660 - (K - 1) * 12) / K), h = Math.round(w * 7 / 8);
  const s = new Svg(700, h + 90);
  snaps.forEach((o, k) => {
    const box = { x: 20 + k * (w + 12), y: 30, w, h };
    s.rect(box.x, box.y, box.w, box.h, { "stroke-width": 1 });
    heat(s, box, (x) => isl.prior.logPdf(x) + o.phi * isl.logLik(x), isl.bounds, 48, 42);
    const X = (v) => box.x + (v + 4) / 8 * box.w, Y = (v) => box.y + (1 - (v + 3.5) / 7) * box.h;
    for (let i = 0; i < o.xs.length; i += 2) s.circle(X(o.xs[i][0]), Y(o.xs[i][1]), 1.4, { fill: C.red, stroke: "none", "fill-opacity": 0.7 });
    s.text(box.x + box.w / 2, box.y - 10, k === 0 ? "φ = 0 (the prior)" : k === K - 1 ? "φ = 1 (the real town)" : `stage ${k}: φ = ${o.phi.toPrecision(2)}`, { "font-size": 12, "text-anchor": "middle", "font-weight": k === K - 1 ? "bold" : "normal" });
    s.text(box.x + box.w / 2, box.y + box.h + 18, `small village: ${Math.round(100 * smallShare(o.xs))}%`, { "font-size": 11, "text-anchor": "middle" });
  });
  s.text(20, h + 75, "Two Villages, 1,000 Santas (every other one drawn), after each stage's weighing, resampling and hops.", { "font-size": 11 });
  writeFileSync(join(out, "fig1-focus.svg"), s.toString());
}

// --------------------------------------- fig 2: one stage, in one street ----
// A 1D picture of a single stage: weigh, resample, hop.
if (ONLY.includes("2")) {
  const rng = G.makeRng(4);
  const lik = (x) => -0.5 * ((x - 1.2) / 0.7) ** 2 * 3;   // log-likelihood
  const prior = (x) => -0.5 * (x / 2) ** 2;
  const phi0 = 0.15, phi1 = 0.6, M = 24;
  // particles from pi_phi0 (normal, by completing the square)
  const prec0 = 1 / 4 + phi0 * 3 / 0.49, mu0 = (phi0 * 3 * 1.2 / 0.49) / prec0;
  const xs = Array.from({ length: M }, () => mu0 + rng.norm() / Math.sqrt(prec0)).sort((a, b) => a - b);
  const lw = xs.map((x) => (phi1 - phi0) * lik(x)), m = Math.max(...lw), ws = lw.map((l) => Math.exp(l - m));
  const tot = ws.reduce((a, b) => a + b, 0);
  const idx = G.systematicResample(ws, rng);
  const res = idx.map((i) => xs[i]);
  const prec1 = 1 / 4 + phi1 * 3 / 0.49, mu1 = (phi1 * 3 * 1.2 / 0.49) / prec1, sd1 = 1 / Math.sqrt(prec1);
  const moved = res.map((x) => { let y = x; for (let k = 0; k < 5; k++) { const p = y + 0.6 * sd1 * rng.norm(); if (Math.log(rng.unif()) < -0.5 * prec1 * ((p - mu1) ** 2 - (y - mu1) ** 2)) y = p; } return y; });
  nums.fig2 = { unique: new Set(idx).size, M, ess: +(tot * tot / ws.reduce((a, b) => a + b * b, 0)).toFixed(1) };
  const s = new Svg(700, 400);
  const rows = [["1. The crowd, at focus φ = 0.15", xs, null, phi0], ["2. Weigh: by likelihood^(0.6 − 0.15)", xs, ws.map((w) => w / tot), phi1], ["3. Resample: copy heavy Santas, drop light ones", res, null, phi1], ["4. Hop: a few random-walk steps at φ = 0.6", moved, null, phi1]];
  const X = (v) => 70 + (v + 2.5) / 6 * 580;
  rows.forEach(([title, pts, wts, phi], r) => {
    const y0 = 70 + r * 88;
    // the town at this focus, as a curve
    const curve = [];
    for (let v = -2.5; v <= 3.5; v += 0.05) curve.push([X(v), Math.exp(prior(v) + phi * lik(v))]);
    const cm = Math.max(...curve.map((c) => c[1]));
    s.path(linePath(curve.map((c) => c[0]), curve.map((c) => y0 - 38 * c[1] / cm)), { stroke: C.green, "stroke-width": 1.5, "stroke-opacity": 0.8 });
    s.line(70, y0, 650, y0, { stroke: C.grey });
    s.text(70, y0 - 46, title, { "font-size": 12, "font-weight": "bold" });
    if (wts) pts.forEach((x, i) => s.circle(X(x), y0, Math.max(1.2, 3.2 * Math.sqrt(wts[i] * M)), { fill: C.red, stroke: "#fff", "stroke-width": 0.6, "fill-opacity": 0.85 }));
    else {
      const stack = {};
      pts.forEach((x) => { const key = x.toFixed(6); stack[key] = (stack[key] || 0) + 1; s.circle(X(x), y0 - 7 * (stack[key] - 1), 3.2, { fill: C.red, stroke: "#fff", "stroke-width": 0.6 }); });
    }
  });
  s.text(70, 392, `Green: the town at that focus. ${M} Santas; resampling leaves ${nums.fig2.unique} different houses (copies stacked).`, { "font-size": 11 });
  writeFileSync(join(out, "fig2-stage.svg"), s.toString());
}

// --------------------------- fig 3: Rudolph check, and how many Santas -----
if (ONLY.includes("3")) {
  // left: four runs (the scoreboard's seeds), the small village's weight after each stage
  const runs = [0, 1, 2, 3].map((c) => {
    const rng = G.makeRng(1000 + c);
    const st = G.smcInit(isl, 1000, rng, { ess: 0.5, moves: 5 });
    const tr = [{ phi: 0, small: smallShare(st.xs) }];
    while (!(st.phi >= 1 && st.phase === "weigh")) {
      G.smcPhase(st, rng);
      if (st.phase === "resample") tr.push({ phi: st.phi, small: smallShare(st.xs, st.w) }); // just weighed
    }
    tr.push({ phi: 1, small: smallShare(st.xs), final: true });
    return tr;
  });
  // right: the final share over 100 runs, for three crowd sizes
  const Ns = [50, 200, 1000], R = 100;
  const spread = Ns.map((n) => Array.from({ length: R }, (_, r) => smallShare(G.runSmc({ garden: isl, N: n, seed: 7000 + r }).xs)));
  const sd = (a) => { const m = G.mean(a); return Math.sqrt(G.mean(a.map((v) => (v - m) ** 2))); };
  nums.fig3 = { runs: runs.map((t) => t.map((o) => [+o.phi.toPrecision(3), +o.small.toFixed(3)])), spread: Ns.map((n, k) => ({ N: n, mean: +G.mean(spread[k]).toFixed(3), sd: +sd(spread[k]).toFixed(3), min: +Math.min(...spread[k]).toFixed(2), max: +Math.max(...spread[k]).toFixed(2) })) };
  const s = new Svg(700, 330);
  const box = { x: 70, y: 34, w: 330, h: 220 };
  const ax = s.axes(box, { x: [0, 1], y: [0, 0.7] }, { yTicks: [0, 0.3, 0.5, 0.7], yLabel: "weight in small village" });
  s.line(box.x, ax.Y(0.3), box.x + box.w, ax.Y(0.3), { stroke: C.green, "stroke-dasharray": "5 4", "stroke-width": 1.5 });
  runs.forEach((t, c) => {
    const pts = t.filter((o) => !o.final);
    const xs = pts.map((_, i) => ax.X(i / (pts.length - 1))), ys = pts.map((o) => ax.Y(o.small));
    s.path(linePath(xs, ys), { stroke: CHAIN_COLOURS[c], "stroke-width": 2 });
    xs.forEach((x, i) => s.circle(x, ys[i], 3, { fill: CHAIN_COLOURS[c], stroke: "#fff", "stroke-width": 0.8 }));
  });
  const nst = runs[0].length - 2;
  for (let i = 0; i <= nst; i++) s.text(ax.X(i / nst), box.y + box.h + 16, i === 0 ? "prior" : i === nst ? "φ = 1" : `stage ${i}`, { "font-size": 11, "text-anchor": "middle" });
  s.text(box.x, 22, "Four runs of 1,000 Santas", { "font-size": 12, "font-weight": "bold" });
  const b2 = { x: 470, y: 34, w: 200, h: 220 };
  const a2 = s.axes(b2, { x: [0, 3], y: [0, 0.7] }, { yTicks: [0, 0.3, 0.5, 0.7] });
  s.line(b2.x, a2.Y(0.3), b2.x + b2.w, a2.Y(0.3), { stroke: C.green, "stroke-dasharray": "5 4", "stroke-width": 1.5 });
  spread.forEach((a, k) => {
    const rng = G.makeRng(k + 1);
    a.forEach((v) => s.circle(a2.X(k + 0.5 + 0.5 * (rng.unif() - 0.5)), a2.Y(v), 1.8, { fill: C.red, stroke: "none", "fill-opacity": 0.55 }));
    s.text(a2.X(k + 0.5), b2.y + b2.h + 16, `N = ${Ns[k]}`, { "font-size": 11, "text-anchor": "middle" });
  });
  s.text(b2.x, 22, "Final weight, 100 runs each", { "font-size": 12, "font-weight": "bold" });
  s.text(70, 300, "Two Villages; truth 30% (dashed). Left: the small village's weight after each weighing.", { "font-size": 11 });
  s.text(70, 315, "Right: how much the final answer varies from run to run, for three crowd sizes.", { "font-size": 11 });
  writeFileSync(join(out, "fig3-rudolph.svg"), s.toString());
}

// --------------------------------- fig 4: how many hops per stage? ---------
// Home town, 1,000 Santas. For each number of hops per stage: how many
// different houses the crowd ends on, and effective draws per 1,000 model
// runs (from the spread of the posterior mean over 60 runs).
if (ONLY.includes("4")) {
  const tr = G.truth(flu, 220);
  const Ms = [0, 1, 2, 3, 5, 10, 20], R = 60;
  const rows = Ms.map((M) => {
    const ms = [[], []], sds = []; let ev = 0, uniq = 0;
    for (let r = 0; r < R; r++) {
      const res = G.runSmc({ garden: flu, N: 1000, moves: M, seed: 300 + r });
      ev += res.evals; uniq += new Set(res.xs.map((x) => x[0] + "," + x[1])).size;
      ms[0].push(G.mean(res.xs.map((p) => p[0]))); ms[1].push(G.mean(res.xs.map((p) => p[1])));
      const b = res.xs.map((p) => p[0]), mb = G.mean(b); sds.push(Math.sqrt(G.mean(b.map((v) => (v - mb) ** 2))) / tr.sd[0]);
    }
    const ess = [0, 1].map((k) => { const m = G.mean(ms[k]); return tr.sd[k] ** 2 / (ms[k].reduce((a, v) => a + (v - m) ** 2, 0) / (R - 1)); });
    return { M, evals: ev / R, per1k: 1000 * Math.min(...ess) / (ev / R), unique: uniq / R, sdRatio: G.mean(sds), sdRatioMin: Math.min(...sds) };
  });
  nums.fig4 = rows.map((o) => ({ M: o.M, evals: Math.round(o.evals), per1k: +o.per1k.toFixed(1), unique: Math.round(o.unique), sdRatio: +o.sdRatio.toFixed(2), sdRatioMin: +o.sdRatioMin.toFixed(2) }));
  const s = new Svg(700, 320);
  const lab = (v) => String(v);
  const b1 = { x: 70, y: 34, w: 260, h: 200 }, b2 = { x: 420, y: 34, w: 260, h: 200 };
  const xi = (k) => k / (Ms.length - 1);
  const a1 = s.axes(b1, { x: [0, 1], y: [0, 1000] }, { yTicks: [0, 250, 500, 750, 1000] });
  const a2 = s.axes(b2, { x: [0, 1], y: [0, 50] }, { yTicks: [0, 10, 20, 30, 40, 50] });
  [[a1, b1, "unique", "Different houses at the end (of 1,000)"], [a2, b2, "per1k", "Effective draws per 1,000 model runs"]].forEach(([a, b, key, title]) => {
    const xs = rows.map((_, k) => a.X(xi(k))), ys = rows.map((o) => a.Y(o[key]));
    s.path(linePath(xs, ys), { stroke: C.red, "stroke-width": 2.5 });
    xs.forEach((x, k) => s.circle(x, ys[k], 3.2, { fill: C.red, stroke: "#fff", "stroke-width": 0.8 }));
    Ms.forEach((M, k) => s.text(a.X(xi(k)), b.y + b.h + 16, lab(M), { "font-size": 11, "text-anchor": "middle" }));
    s.text(b.x + b.w / 2, b.y + b.h + 32, "hops per stage", { "font-size": 12, "text-anchor": "middle" });
    s.text(b.x, 22, title, { "font-size": 12, "font-weight": "bold" });
  });
  s.text(70, 300, "Home town, 1,000 Santas, ESS target 50%; mean over 60 runs.", { "font-size": 11 });
  writeFileSync(join(out, "fig4-hops.svg"), s.toString());
}

// ------------------------------------------- numbers for the text ----------
if (ONLY.includes("5")) {
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)].map((v) => +v.toFixed(3));
  const res = G.runSmc({ garden: flu, N: 1000, seed: 21 });
  const post = res.xs;
  nums.flu = { stages: res.stages, evals: res.evals, logZ: +res.logZ.toFixed(2), phis: res.history.map((h) => +h.phi.toPrecision(2)), beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])), D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])) };
  // presets
  const noHops = G.runSmc({ garden: flu, N: 500, moves: 0, seed: 5 });
  const big = G.runSmc({ garden: flu, N: 500, ess: 0.05, seed: 5 });
  const nb = big.xs.map((p) => p[0]), mb = G.mean(nb);
  nums.presets = {
    noHops: { stages: noHops.stages, unique: new Set(noHops.xs.map((x) => x.join())).size },
    big: { stages: big.stages, evals: big.evals, unique: new Set(big.xs.map((x) => x.join())).size, sdBeta: +Math.sqrt(G.mean(nb.map((v) => (v - mb) ** 2))).toFixed(3) },
    islands500: G.runSmc({ garden: isl, N: 500, seed: 5 }).stages,
  };
}

console.log(JSON.stringify(nums, null, 1));
