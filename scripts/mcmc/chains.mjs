// Four chains ("sleighs") per sampler per town, started exactly as in the
// scoreboard (scoreboard.mjs), plus a trace-plot figure for the "Rudolph
// check" in each post's Convergence gotchas section.

import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

export const N_BURN = 2000, N_KEEP = 20000, CHAINS = 4;
export const CHAIN_COLOURS = ["#b3202a", "#c9971a", "#3f6e94", "#7a3b8f"]; // berry, gold, frost blue, sugar plum

// MALA's pilot tuning (scoreboard and figures): pilot runs nudging eps until acceptance is near 0.574
// (Roberts & Rosenthal 1998). Pilot cost NOT counted.
export function pilotEps(garden, init, seed) {
  const rng = G.makeRng(seed + 7);
  let logEps = Math.log(0.1), state = G.initMala(init, garden.lpGrad);
  const tail = [];
  for (let round = 0; round < 40; round++) {
    let acc = 0;
    for (let i = 0; i < 250; i++) {
      const r = G.malaStep(state, Math.exp(logEps), rng, garden.lpGrad);
      state = r.state; if (r.accepted) acc++;
    }
    // damped nudges (MALA's acceptance falls off a cliff as eps grows, so
    // undamped updates bounce around), then average the last 15 rounds
    logEps += 2 * (acc / 250 - 0.574) / Math.sqrt(round + 1);
    if (round >= 25) tail.push(logEps);
  }
  return { eps: Math.exp(tail.reduce((a, b) => a + b, 0) / tail.length), x: state.x };
}

// Same idea for HMC: fixed L, damped nudges of eps towards 65% acceptance
// (Beskos et al. 2013), averaged over the last rounds. Starts with a short
// MALA warm-up so a cliff-edge start doesn't stall the pilot.
export function pilotHmcEps(garden, init, seed, L, target = 0.65) {
  const m = pilotEps(garden, init, seed);
  const rng = G.makeRng(seed + 11);
  let logEps = Math.log(m.eps), state = G.initMala(m.x, garden.lpGrad);
  const tail = [];
  for (let round = 0; round < 30; round++) {
    let acc = 0;
    for (let i = 0; i < 60; i++) {
      const e = Math.exp(logEps) * (1 + 0.2 * (2 * rng.unif() - 1));
      const r = G.hmcStep(state, e, L, rng, garden.lpGrad);
      state = r.state; if (r.accepted) acc++;
    }
    logEps += 2 * (acc / 60 - target) / Math.sqrt(round + 1);
    if (round >= 18) tail.push(logEps);
  }
  return { eps: Math.exp(tail.reduce((a, b) => a + b, 0) / tail.length), x: state.x };
}

// And the glide length: what a person with time to spare does. For each L
// on a ladder, tune eps, run a short pilot, and keep the L with the most
// effective draws per model run. None of this is counted in the score.
export const L_LADDER = [1, 2, 3, 5, 8, 13, 20, 32, 50];
export function pilotHmc(garden, init, seed, ladder = L_LADDER, n = 1500) {
  let best = null;
  const tried = [];
  for (const L of ladder) {
    const p = pilotHmcEps(garden, init, seed, L);
    const r = G.runHmc({ init: p.x, eps: p.eps, L, n, seed: seed + 31, lpGrad: garden.lpGrad });
    const k = r.chain.slice(n / 5);
    const essv = Math.min(G.ess(k.map((q) => q[0])), G.ess(k.map((q) => q[1])));
    const per = essv / (k.length * (L + 1));
    tried.push({ L, eps: p.eps, per });
    if (!best || per > best.per) best = { L, eps: p.eps, x: r.chain.at(-1), per };
  }
  return { ...best, tried };
}

// NUTS: only eps to tune. Damped nudges towards a mean acceptance statistic
// of 0.8 (Stan's default target), averaged over the last rounds, after a
// short MALA warm-up so a cliff-edge start doesn't stall the pilot.
export function pilotNutsEps(garden, init, seed, target = 0.8) {
  const m = pilotEps(garden, init, seed);
  const rng = G.makeRng(seed + 13);
  let logEps = Math.log(m.eps), state = G.initMala(m.x, garden.lpGrad);
  const tail = [];
  for (let round = 0; round < 30; round++) {
    let a = 0;
    for (let i = 0; i < 40; i++) {
      const r = G.nutsStep(state, Math.exp(logEps), rng, garden.lpGrad);
      state = r.state; a += r.alpha;
    }
    logEps += 2 * (a / 40 - target) / Math.sqrt(round + 1);
    if (round >= 18) tail.push(logEps);
  }
  return { eps: Math.exp(tail.reduce((a, b) => a + b, 0) / tail.length), x: state.x };
}

// Same scattered starts as the scoreboard.
export function starts(garden) {
  const rng = G.makeRng(99), b = garden.bounds, out = [];
  for (let c = 0; c < CHAINS; c++) out.push([b.b[0] + rng.unif() * (b.b[1] - b.b[0]), b.g[0] + rng.unif() * (b.g[1] - b.g[0])]);
  return out;
}

// run(garden, init, seed) -> { chain }
export function fourChains(garden, run) {
  const chains = starts(garden).map((init, c) => run(garden, init, 1000 + c).chain);
  const kept = chains.map((ch) => ch.slice(N_BURN));
  const rh = Math.max(G.rhat(kept.map((k) => k.map((p) => p[0]))), G.rhat(kept.map((k) => k.map((p) => p[1]))));
  const means = kept.map((k) => [G.mean(k.map((p) => p[0])), G.mean(k.map((p) => p[1]))]);
  return { chains, kept, rhat: rh, means };
}

// Trace plot of parameter `k` for four chains. panels: [{ title, res, garden, refs? }]
export function traceFigure(panels, { k = 0, w = 640, ph = 120, note = "" } = {}) {
  const top = 26, gap = 46;
  const h = top + panels.length * (ph + gap) + (note ? 14 : 0);
  const s = new Svg(w, h);
  panels.forEach((p, i) => {
    const y0 = top + i * (ph + gap);
    const lo = k === 0 ? p.garden.bounds.b[0] : p.garden.bounds.g[0];
    const hi = k === 0 ? p.garden.bounds.b[1] : p.garden.bounds.g[1];
    const n = p.res.chains[0].length;
    const ticks = p.ticks || [lo, (lo + hi) / 2, hi].map((v) => +v.toFixed(2));
    const ax = s.axes({ x: 60, y: y0, w: w - 80, h: ph }, { x: [0, n], y: [lo, hi] },
      { xTicks: i === panels.length - 1 ? [0, 5000, 10000, 15000, 20000] : [], yTicks: ticks, yLabel: "" });
    s.text(26, y0 + ph / 2 + 4, p.garden.short[k], { "text-anchor": "middle", "font-size": 13 });
    // burn-in shading
    s.rect(ax.X(0), y0, ax.X(N_BURN) - ax.X(0), ph, { fill: "#000", "fill-opacity": 0.06, stroke: "none" });
    for (const r of p.refs || []) s.line(ax.X(0), ax.Y(r), ax.X(n), ax.Y(r), { stroke: "#161616", "stroke-dasharray": "4 4", "stroke-width": 0.8 });
    p.res.chains.forEach((ch, c) => {
      const step = Math.max(1, Math.floor(n / 1200));
      const xs = [], ys = [];
      for (let t = 0; t < n; t += step) { xs.push(ax.X(t)); ys.push(ax.Y(Math.max(lo, Math.min(hi, ch[t][k])))); }
      s.path(linePath(xs, ys), { stroke: CHAIN_COLOURS[c], "stroke-width": 1, "stroke-opacity": 0.85 });
    });
    const ok = p.res.rhat < 1.01;
    s.text(60, y0 - 8, p.title, { "font-size": 12, "font-weight": "bold" });
    s.text(w - 20, y0 - 8, `R̂ = ${p.res.rhat < 10 ? p.res.rhat.toFixed(3) : p.res.rhat.toFixed(0)} ${ok ? "✓" : "🔴"}`,
      { "font-size": 12, "font-weight": "bold", "text-anchor": "end", fill: ok ? "#1f6f43" : "#b3202a" });
    for (const lab of p.labels || []) s.text(lab.x, ax.Y(lab.y) + 4, lab.text, { "font-size": 11, fill: lab.fill || "#161616", stroke: "#ffffff", "stroke-width": 3, "paint-order": "stroke" });
  });
  if (note) s.text(60, h - 6, note, { "font-size": 11 });
  return s.toString();
}
