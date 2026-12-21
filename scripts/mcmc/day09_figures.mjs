// Static figures for Day 9 of "12 Days of MCMC" (the affine-invariant
// ensemble sampler, stretch move).
//
//   node --no-warnings scripts/mcmc/day09_figures.mjs [figs, e.g. 13]

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";
import { CHAIN_COLOURS, N_BURN, N_KEEP } from "./chains.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc09-ensemble");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94", grey: "#8a8a8a" };
const nums = {};
const ONLY = process.argv[2] || "1234";
const W = 16;

function heat(s, box, target, bounds, nx = 60, ny = 44) {
  const g = G.grid(nx, ny, bounds, target);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp(g.z[j * nx + i] - g.max);
    if (v < 0.01) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.7 * Math.sqrt(v)).toFixed(2), stroke: "none" });
  }
}
// A Gaussian town: sds [1, 1/r], rotated 45 degrees.
function gaussTown(r) {
  const c = Math.SQRT1_2;
  return (x) => { const u = c * (x[0] + x[1]), v = c * (x[1] - x[0]); return -0.5 * (u * u + (v * r) ** 2); };
}
function gaussDraw(r, rng) {
  const c = Math.SQRT1_2, u = rng.norm(), v = rng.norm() / r;
  return [c * (u - v), c * (u + v)];
}
// Pilot-tuned random walk, as in the scoreboard.
function pilotSigma(target, init, seed) {
  const rng = G.makeRng(seed + 7);
  let sigma = 1, state = { x: init.slice(), lp: target(init) };
  for (let round = 0; round < 30; round++) {
    let acc = 0;
    for (let i = 0; i < 300; i++) { const r = G.rwmStep(state, sigma, rng, target); state = r.state; if (r.accepted) acc++; }
    sigma *= Math.exp(acc / 300 - 0.35) ** 3;
  }
  return { sigma, x: state.x };
}
function ballStarts(garden, seedRng) {
  const b = garden.bounds;
  return [0, 1, 2, 3].map(() => [b.b[0] + seedRng.unif() * (b.b[1] - b.b[0]), b.g[0] + seedRng.unif() * (b.g[1] - b.g[0])]);
}
// Same flock starts as the scoreboard (scoreboard.mjs, ball()).
function ball(garden, init, Wn, seed) {
  const rng = G.makeRng(seed + 3), b = garden.bounds;
  return Array.from({ length: Wn }, () => [init[0] + 0.01 * (b.b[1] - b.b[0]) * rng.norm(), init[1] + 0.01 * (b.g[1] - b.g[0]) * rng.norm()]);
}

// ------------------------------------------------ fig 1: the stretch move ----
if (ONLY.includes("1")) {
  const r = 4, target = gaussTown(r), bounds = { b: [-3, 3], g: [-3, 3] };
  const rng = G.makeRng(12);
  const flock = Array.from({ length: 12 }, () => gaussDraw(r, rng));
  // Santa k and his partner j: two walkers reasonably far apart
  let k = 0, j = 1, best = 0;
  for (let a = 0; a < flock.length; a++) for (let b = 0; b < flock.length; b++) {
    const dd = Math.hypot(flock[a][0] - flock[b][0], flock[a][1] - flock[b][1]);
    if (dd > best && dd < 2.4 && Math.hypot(...flock[a]) < 1.1) { best = dd; k = a; j = b; }
  }
  const xk = flock[k], xj = flock[j];
  const at = (z) => [xj[0] + z * (xk[0] - xj[0]), xj[1] + z * (xk[1] - xj[1])];
  const s = new Svg(700, 380);
  const box = { x: 30, y: 20, w: 330, h: 330 };
  const X = (v) => box.x + (v - bounds.b[0]) / 6 * box.w, Y = (v) => box.y + (1 - (v - bounds.g[0]) / 6) * box.h;
  s.rect(box.x, box.y, box.w, box.h, { "stroke-width": 1 });
  heat(s, box, target, bounds, 60, 60);
  // the line through both, and the stretch of it proposals can land on
  const far0 = at(-1.2), far1 = at(2.5);
  s.line(X(far0[0]), Y(far0[1]), X(far1[0]), Y(far1[1]), { stroke: C.grey, "stroke-dasharray": "3 4" });
  const p0 = at(0.5), p1 = at(2);
  s.line(X(p0[0]), Y(p0[1]), X(p1[0]), Y(p1[1]), { stroke: C.gold, "stroke-width": 6, "stroke-opacity": 0.75 });
  flock.forEach((x, i) => { if (i !== k && i !== j) s.circle(X(x[0]), Y(x[1]), 5, { fill: C.blue, stroke: "#fff", "stroke-width": 1.2 }); });
  s.circle(X(xj[0]), Y(xj[1]), 6.5, { fill: C.blue, stroke: C.ink, "stroke-width": 2 });
  s.text(X(xj[0]) + 10, Y(xj[1]) + 4, "partner j", { "font-size": 12 });
  s.circle(X(xk[0]), Y(xk[1]), 6.5, { fill: C.red, stroke: C.ink, "stroke-width": 2 });
  s.text(X(xk[0]) + 10, Y(xk[1]) - 6, "Santa k", { "font-size": 12, "font-weight": "bold" });
  for (const [z, lab] of [[0.5, "z = ½"], [2, "z = 2"]]) {
    const p = at(z);
    s.line(X(p[0]) - 4, Y(p[1]) - 4, X(p[0]) + 4, Y(p[1]) + 4, { stroke: C.ink, "stroke-width": 1.5 });
    s.text(X(p[0]) + 8, Y(p[1]) + 14, lab, { "font-size": 12 });
  }
  // right: the density of z
  const rb = { x: 430, y: 60, w: 240, h: 170 };
  const ax = s.axes(rb, { x: [0.4, 2.1], y: [0, 1.6] }, { xTicks: [0.5, 1, 1.5, 2], xLabel: "stretch z" });
  const zs = [], gs = [];
  const gz = (z) => 1 / Math.sqrt(z) / (2 * (Math.sqrt(2) - Math.SQRT1_2)); // normalised on [1/2, 2]
  for (let z = 0.5; z <= 2.0001; z += 0.02) { zs.push(ax.X(z)); gs.push(ax.Y(gz(z))); }
  s.path(linePath([ax.X(0.5), ...zs, ax.X(2)], [ax.Y(0), ...gs, ax.Y(0)]) + "Z", { fill: C.gold, "fill-opacity": 0.35, stroke: C.gold, "stroke-width": 2 });
  s.text(rb.x, rb.y - 12, "g(z) ∝ 1/√z, for a = 2", { "font-size": 12, "font-weight": "bold" });
  s.text(rb.x, rb.y + rb.h + 58, "z < 1: towards the partner", { "font-size": 11 });
  s.text(rb.x, rb.y + rb.h + 74, "z > 1: away from him", { "font-size": 11 });
  s.text(rb.x, rb.y + rb.h + 90, "Half the proposals have z < 1.", { "font-size": 11 });
  s.text(30, 372, "Blue: the rest of the flock. Gold: where Santa k's proposal can land.", { "font-size": 11 });
  writeFileSync(join(out, "fig1-stretch.svg"), s.toString());
}

// ------------------------------- fig 2: stretch the town, keep the score ----
// A Gaussian town whose long side is r times its short side, tilted 45°.
// Effective draws per 1,000 model runs for a pilot-tuned random walk, Day 2's
// adaptive Santa, and the flock (16 walkers, a = 2). All start in the town;
// 96,000 model runs each, first 10% dropped; average over 3 seeds.
if (ONLY.includes("2")) {
  const rs = [1, 3, 10, 30, 100, 300, 1000];
  const BUDGET = 96000, SEEDS = 3;
  const rows = [];
  for (const r of rs) {
    const target = gaussTown(r);
    const acc = { rwm: 0, am: 0, ens: 0 };
    for (let sd = 0; sd < SEEDS; sd++) {
      const rng = G.makeRng(300 + sd);
      const x0 = gaussDraw(r, rng);
      const essMin = (ch) => Math.min(G.ess(ch.map((p) => p[0])), G.ess(ch.map((p) => p[1])));
      const p = pilotSigma(target, x0, sd);
      const rw = G.runRwm({ init: p.x, sigma: p.sigma, n: BUDGET, seed: 10 + sd, target }).chain.slice(BUDGET / 10);
      acc.rwm += 1000 * essMin(rw) / rw.length;
      const am = G.runAm({ init: x0, sigma0: 1, n: BUDGET, seed: 20 + sd, target }).chain.slice(BUDGET / 10);
      acc.am += 1000 * essMin(am) / am.length;
      const n = BUDGET / W;
      const en = G.runEnsemble({ inits: Array.from({ length: W }, () => gaussDraw(r, rng)), n, seed: 30 + sd, target });
      const ws = en.walkers.map((w) => w.slice(n / 10));
      const e = Math.min(G.essEnsemble(ws.map((w) => w.map((q) => q[0]))), G.essEnsemble(ws.map((w) => w.map((q) => q[1]))));
      acc.ens += 1000 * e / (ws[0].length * W);
    }
    rows.push({ r, rwm: acc.rwm / SEEDS, am: acc.am / SEEDS, ens: acc.ens / SEEDS });
  }
  nums.fig2 = rows.map((o) => ({ r: o.r, rwm: +o.rwm.toFixed(1), am: +o.am.toFixed(1), ens: +o.ens.toFixed(1) }));
  const s = new Svg(640, 370);
  const box = { x: 80, y: 24, w: 520, h: 250 };
  const lx = Math.log10;
  const ax = s.axes(box, { x: [0, 3], y: [lx(0.05), lx(300)] }, { yLabel: "effective draws per 1,000 model runs" });
  for (const r of rs) { s.line(ax.X(lx(r)), box.y + box.h, ax.X(lx(r)), box.y + box.h + 4); s.text(ax.X(lx(r)), box.y + box.h + 16, String(r), { "text-anchor": "middle", "font-size": 12 }); }
  for (const t of [0.1, 1, 10, 100]) { s.line(box.x - 4, ax.Y(lx(t)), box.x, ax.Y(lx(t))); s.text(box.x - 7, ax.Y(lx(t)) + 4, String(t), { "text-anchor": "end", "font-size": 12 }); }
  s.text(box.x + box.w / 2, box.y + box.h + 32, "how stretched the town is (long side ÷ short side, log scale)", { "text-anchor": "middle", "font-size": 13 });
  const series = [["rwm", "Day 1: random walk (tuned σ)", C.grey], ["am", "Day 2: adaptive Metropolis", C.gold], ["ens", "Day 9: the flock (W = 16)", C.blue]];
  series.forEach(([key, label, col], i) => {
    const xs = rows.map((o) => ax.X(lx(o.r))), ys = rows.map((o) => ax.Y(lx(Math.max(o[key], 0.05))));
    s.path(linePath(xs, ys), { stroke: col, "stroke-width": 2.5 });
    xs.forEach((x, q) => s.circle(x, ys[q], 3, { fill: col, stroke: "#fff", "stroke-width": 0.8 }));
    const y = box.y + box.h - 54 + 16 * i;
    s.line(box.x + 14, y - 4, box.x + 36, y - 4, { stroke: col, "stroke-width": 3 });
    s.text(box.x + 42, y, label, { "font-size": 11 });
  });
  s.text(80, 340, "A tilted Gaussian town; 96,000 model runs each, starting in the town; mean of 3 runs.", { "font-size": 11 });
  s.text(80, 355, "The random walk's σ is pilot-tuned for each town; the flock has nothing to tune.", { "font-size": 11 });
  writeFileSync(join(out, "fig2-affine.svg"), s.toString());
}

// --------------------------- fig 3: Rudolph check on Two Villages -----------
// Four flocks, started as in the scoreboard (a small ball around each
// scattered start). Share of each flock's walkers in the small village, over
// the run: it hardly moves.
if (ONLY.includes("3")) {
  const isl = G.GARDENS.islands, rng = G.makeRng(99);
  const starts = ballStarts(isl, rng);
  const n = N_BURN + N_KEEP;
  const runs = starts.map((x, c) => G.runEnsemble({ inits: ball(isl, x, W, 1000 + c), a: 2, n, seed: 1000 + c, target: isl.logPost }));
  const share = runs.map((r) => { const o = []; for (let i = 0; i < n; i += 20) o.push(r.walkers.filter((w) => w[i][0] < 0).length / W); return o; });
  const flat = runs.map((r) => r.walkers.map((w) => w.slice(N_BURN)).flat());
  const rh = Math.max(G.rhat(flat.map((f) => f.map((p) => p[0]))), G.rhat(flat.map((f) => f.map((p) => p[1]))));
  // how many times did any walker cross the lake after warm-up?
  const crossings = runs.map((r) => r.walkers.reduce((t, w) => { let c = 0; for (let i = N_BURN + 1; i < n; i++) if ((w[i][0] < 0) !== (w[i - 1][0] < 0)) c++; return t + c; }, 0));
  nums.fig3 = { starts: starts.map((x) => x.map((v) => +v.toFixed(2))), rhat: +rh.toFixed(2), finalShare: share.map((o) => o[o.length - 1]), meanShare: flat.map((f) => +G.mean(f.map((p) => (p[0] < 0 ? 1 : 0))).toFixed(3)), crossings };
  const s = new Svg(700, 300);
  const box = { x: 70, y: 30, w: 600, h: 190 };
  const ax = s.axes(box, { x: [0, n], y: [0, 1] }, { xTicks: [0, 5000, 10000, 15000, 20000], yTicks: [0, 0.3, 0.5, 1], yLabel: "share in small village" });
  s.rect(box.x, box.y, ax.X(N_BURN) - box.x, box.h, { fill: C.grey, "fill-opacity": 0.15, stroke: "none" });
  s.line(box.x, ax.Y(0.3), box.x + box.w, ax.Y(0.3), { stroke: C.green, "stroke-dasharray": "5 4", "stroke-width": 1.5 });
  s.text(box.x + box.w - 6, ax.Y(0.3) - 6, "truth: 30%", { "font-size": 11, "text-anchor": "end", fill: C.green });
  share.forEach((o, c) => {
    const xs = o.map((_, i) => ax.X(i * 20)), ys = o.map((v) => ax.Y(v + (c - 1.5) * 0.006));
    s.path(linePath(xs, ys), { stroke: CHAIN_COLOURS[c], "stroke-width": 2 });
  });
  s.text(box.x, 20, `Two Villages: four flocks of 16 change their split one walker at a time. R̂ = ${rh.toFixed(2)}`, { "font-size": 12, "font-weight": "bold" });
  s.text(box.x + box.w / 2, box.y + box.h + 32, "sweep (each sweep moves all 16 walkers once)", { "font-size": 12, "text-anchor": "middle" });
  s.text(70, 285, "Each colour is one flock, from the scoreboard's scattered starts. Grey band: burn-in.", { "font-size": 11 });
  writeFileSync(join(out, "fig3-rudolph.svg"), s.toString());
}

// ------------------------------------------- numbers for the text ----------
if (ONLY.includes("4")) {
  const flu = G.GARDENS.flu;
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)].map((v) => +v.toFixed(3));
  const res = G.runEnsemble({ inits: ball(flu, [1.42, 0.74], W, 21), a: 2, n: 3000, seed: 21, target: flu.logPost });
  const post = res.walkers.map((w) => w.slice(500)).flat();
  nums.flu = { acc: +res.acceptRate.toFixed(2), n: post.length, beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])), D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])) };
  // the widget's presets
  const isl = G.GARDENS.islands;
  const lake = [1, 2, 3, 4, 5, 6, 7, 8].map((sd) => {
    const rng = G.makeRng(sd);
    const inits = Array.from({ length: W }, () => [0.16 * rng.norm(), 0.14 * rng.norm()]);
    const r = G.runEnsemble({ inits, n: 3000, seed: sd, target: isl.logPost });
    return r.walkers.filter((w) => w[2999][0] < 0).length;
  });
  // flock on a line: does it ever leave?
  const lineInits = Array.from({ length: W }, (_, k) => [1.3 + 0.9 * (0.1 + 0.8 * k / (W - 1)), 0.74]);
  const lr = G.runEnsemble({ inits: lineInits, n: 3000, seed: 3, target: flu.logPost });
  const gammas = lr.walkers.flat().map((p) => p[1]);
  // three walkers on Candy Cane Lane vs sixteen
  const ban = G.GARDENS.banana, trb = G.truth(ban, 400);
  const few = (Wn) => [1, 2, 3, 4].map((sd) => {
    const r = G.runEnsemble({ inits: ball(ban, [-3, 5], Wn, sd), n: Math.round(320000 / Wn), seed: sd, target: ban.logPost });
    const ws = r.walkers.map((w) => w.slice(Math.round(32000 / Wn)));
    const e = Math.min(G.essEnsemble(ws.map((w) => w.map((p) => p[0]))), G.essEnsemble(ws.map((w) => w.map((p) => p[1]))));
    const ys = ws.flat().map((p) => p[1]);
    const m = G.mean(ys);
    return { per1k: +(1000 * e / (ws[0].length * Wn)).toFixed(1), sdY: +Math.sqrt(G.mean(ys.map((v) => (v - m) ** 2))).toFixed(2) };
  });
  nums.presets = { lakeSmallOf16: lake, line: { gammaMin: Math.min(...gammas), gammaMax: Math.max(...gammas) }, banana: { truthSdY: +trb.sd[1].toFixed(2), W3: few(3), W16: few(16) } };
}

console.log(JSON.stringify(nums, null, 1));
