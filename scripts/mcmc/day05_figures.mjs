// Static figures for Day 5 of "12 Days of MCMC" (MALA).
//
//   node --no-warnings scripts/mcmc/day05_figures.mjs

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc05-mala");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94" };
const nums = {};

function heat(s, box, garden, bounds, nx = 60, ny = 44) {
  const g = G.grid(nx, ny, bounds, garden.logPost);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp((g.z[j * nx + i] - g.max) / 3);
    if (v < 0.04) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.8 * v).toFixed(2), stroke: "none" });
  }
}
function circle(s, ax, c, r, attrs) {
  const xs = [], ys = [];
  for (let k = 0; k <= 64; k++) { const t = k / 64 * 2 * Math.PI; xs.push(ax.X(c[0] + r * Math.cos(t))); ys.push(ax.Y(c[1] + r * Math.sin(t))); }
  s.path(linePath(xs, ys), attrs);
}
function arrow(s, x0, y0, x1, y1, col, w = 2.5) {
  const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, hd = 10;
  s.line(x0, y0, x1, y1, { stroke: col, "stroke-width": w });
  s.path(`M${x1},${y1}L${x1 - hd * ux + 0.5 * hd * uy},${y1 - hd * uy - 0.5 * hd * ux}M${x1},${y1}L${x1 - hd * ux - 0.5 * hd * uy},${y1 - hd * uy + 0.5 * hd * ux}`, { stroke: col, "stroke-width": w });
}

// ------------------------------------------- fig 1: anatomy of a MALA move ---
{
  const flu = G.GARDENS.flu, eps = 0.062;
  const b = { b: [1.55, 1.9], g: [0.42, 0.68] };
  const s = new Svg(640, 400);
  const box = { x: 60, y: 20, w: 555, h: 300 };
  const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: [1.6, 1.7, 1.8, 1.9], yTicks: [0.45, 0.5, 0.55, 0.6, 0.65], xLabel: "β (transmission rate)", yLabel: "γ (recovery rate)" });
  heat(s, box, flu, b);
  const x = [1.82, 0.62];
  const st = G.initMala(x, flu.lpGrad);
  const mu = G.malaDrift(x, st.g, eps);
  // Day 1's circle (no lean) and today's (leaned)
  circle(s, ax, x, eps, { stroke: C.ink, "stroke-width": 1.5, "stroke-dasharray": "3 4" });
  circle(s, ax, mu, eps, { stroke: C.deep, "stroke-width": 4 });
  circle(s, ax, mu, eps, { stroke: C.gold, "stroke-width": 2, "stroke-dasharray": "7 4" });
  arrow(s, ax.X(x[0]), ax.Y(x[1]), ax.X(mu[0]), ax.Y(mu[1]), C.deep, 5);
  arrow(s, ax.X(x[0]), ax.Y(x[1]), ax.X(mu[0]), ax.Y(mu[1]), C.gold, 2.5);
  s.circle(ax.X(x[0]), ax.Y(x[1]), 5, { fill: "#fff", stroke: C.ink, "stroke-width": 1.5 });
  s.text(box.x + box.w - 6, ax.Y(0.53), "Day 1: hop anywhere in", { "font-size": 12, "text-anchor": "end" });
  s.text(box.x + box.w - 6, ax.Y(0.53) + 14, "the dotted circle (mostly", { "font-size": 11, "text-anchor": "end" });
  s.text(box.x + box.w - 6, ax.Y(0.53) + 28, "downhill from here)", { "font-size": 11, "text-anchor": "end" });
  s.text(box.x + 8, ax.Y(0.455), "Day 5: lean uphill first (arrow),", { "font-size": 12, fill: "#8a6a0f", "font-weight": "bold" });
  s.text(box.x + 8, ax.Y(0.455) + 15, "then hop in the gold circle", { "font-size": 12, fill: "#8a6a0f", "font-weight": "bold" });
  s.text(ax.X(x[0]) + 6, ax.Y(x[1]) + 20, "Santa", { "font-size": 12 });
  // how often each circle's hops get past the list check
  const rng = G.makeRng(4);
  let accR = 0, accM = 0;
  for (let i = 0; i < 4000; i++) {
    accR += G.malaStep(st, eps, rng, flu.lpGrad, false).accepted ? 1 : 0;
    accM += G.malaStep(st, eps, rng, flu.lpGrad, true).accepted ? 1 : 0;
  }
  nums.fig1 = { grad: st.g, mu, accRwm: accR / 4000, accMala: accM / 4000 };
  s.text(60, 372, `Same step size (ε = ${eps}) for both. From this house, ${Math.round(100 * accR / 4000)}% of Day 1's hops`, { "font-size": 11 });
  s.text(60, 387, `pass the list check, and ${Math.round(100 * accM / 4000)}% of the leaning Santa's do.`, { "font-size": 11 });
  writeFileSync(join(out, "fig1-lean.svg"), s.toString());
}

// --------------------- fig 2: why batteries matter: more and more parameters ---
// d independent N(0, 1) parameters. Each sampler gets its best step size
// (found by pilot runs, not counted). Score: ESS of the first parameter per
// 1,000 model runs (MALA pays 2 per iteration).
function runD(d, kind, scale, n, seed) {
  const rng = G.makeRng(seed);
  let x = new Float64Array(d).map(() => rng.norm());
  const lp = (v) => { let t = 0; for (let i = 0; i < d; i++) t -= 0.5 * v[i] * v[i]; return t; };
  let l = lp(x), acc = 0;
  const trace = new Float64Array(n);
  const h = scale * scale / 2;
  for (let it = 0; it < n; it++) {
    const y = new Float64Array(d);
    if (kind === "rwm") for (let i = 0; i < d; i++) y[i] = x[i] + scale * rng.norm();
    else for (let i = 0; i < d; i++) y[i] = x[i] * (1 - h) + scale * rng.norm(); // grad = -x
    const ly = lp(y);
    let la = ly - l;
    if (kind === "mala") {
      let qf = 0, qb = 0;
      for (let i = 0; i < d; i++) { qf += (y[i] - x[i] * (1 - h)) ** 2; qb += (x[i] - y[i] * (1 - h)) ** 2; }
      la += (qf - qb) / (2 * scale * scale);
    }
    if (Math.log(rng.unif()) < la) { x = y; l = ly; acc++; }
    trace[it] = x[0];
  }
  return { trace, acc: acc / n };
}
function tune(d, kind, seed) {
  const target = kind === "rwm" ? 0.234 : 0.574;
  let logS = Math.log(kind === "rwm" ? 2.38 / Math.sqrt(d) : 1.65 * Math.pow(d, -1 / 6));
  for (let r = 0; r < 12; r++) {
    const res = runD(d, kind, Math.exp(logS), 1500, seed + r);
    logS += 1.5 * (res.acc - target) / Math.sqrt(r + 1);
  }
  return Math.exp(logS);
}
{
  const ds = [1, 2, 5, 10, 20, 50, 100, 200];
  const rows = [];
  for (const d of ds) {
    const row = { d };
    for (const kind of ["rwm", "mala"]) {
      const sc = tune(d, kind, 50 + d);
      let essSum = 0;
      const reps = 3, n = 30000;
      for (let k = 0; k < reps; k++) essSum += G.ess(Array.from(runD(d, kind, sc, n, 900 + 10 * d + k).trace));
      row[kind] = 1000 * (essSum / reps) / (n * (kind === "mala" ? 2 : 1));
      row[kind + "Step"] = sc;
    }
    rows.push(row);
  }
  nums.fig2 = rows.map((r) => ({ d: r.d, rwm: +r.rwm.toFixed(1), mala: +r.mala.toFixed(1) }));

  const s = new Svg(640, 350);
  const box = { x: 75, y: 24, w: 530, h: 250 };
  const lx = Math.log10, X0 = 0, X1 = lx(200), Y0 = 0, Y1 = 3;
  const ax = s.axes(box, { x: [X0, X1], y: [Y0, Y1] }, { yLabel: "ESS per 1,000 model runs" });
  for (const t of [1, 2, 5, 10, 20, 50, 100, 200]) {
    s.line(ax.X(lx(t)), box.y + box.h, ax.X(lx(t)), box.y + box.h + 4);
    s.text(ax.X(lx(t)), box.y + box.h + 16, String(t), { "text-anchor": "middle", "font-size": 12 });
  }
  for (const t of [1, 10, 100, 1000]) {
    s.line(box.x - 4, ax.Y(lx(t)), box.x, ax.Y(lx(t)));
    s.text(box.x - 7, ax.Y(lx(t)) + 4, String(t), { "text-anchor": "end", "font-size": 12 });
  }
  s.text(box.x + box.w / 2, box.y + box.h + 32, "number of parameters (log scale)", { "text-anchor": "middle", "font-size": 13 });
  const line = (key, col, dash) => {
    const xs = rows.map((r) => ax.X(lx(r.d))), ys = rows.map((r) => ax.Y(lx(Math.max(r[key], 1))));
    s.path(linePath(xs, ys), { stroke: col, "stroke-width": 2.5, "stroke-dasharray": dash || "" });
    rows.forEach((r, i) => s.circle(xs[i], ys[i], 3.2, { fill: col, stroke: "#fff", "stroke-width": 0.8 }));
  };
  line("rwm", C.red, "5 4");
  line("mala", C.green);
  const last = rows.at(-1);
  s.text(ax.X(lx(200)) - 4, ax.Y(lx(last.mala)) - 30, `MALA (batteries): ${last.mala.toFixed(0)}`, { "font-size": 12, fill: C.green, "font-weight": "bold", "text-anchor": "end" });
  s.text(ax.X(lx(200)) - 4, ax.Y(lx(Math.max(last.rwm, 1))) + 20, `random walk: ${last.rwm.toFixed(1)}`, { "font-size": 12, fill: C.red, "font-weight": "bold", "text-anchor": "end" });
  s.text(75, 340, "Independent normal parameters; each sampler at its best step size.", { "font-size": 11 });
  writeFileSync(join(out, "fig2-dimensions.svg"), s.toString());
}

// ------------------------------------------- headline numbers, home town ----
{
  const flu = G.GARDENS.flu;
  const res = G.runMala({ init: [1.62, 0.62], n: 6000, seed: 21, lpGrad: flu.lpGrad, eps: 0.062 });
  const post = res.chain.slice(1000);
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)].map((v) => +v.toFixed(3));
  nums.flu = {
    acc: +res.acceptRate.toFixed(2),
    beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])),
    D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])),
  };
  // the cliff edge: tuned step, Day 1's start
  const cliff = G.runMala({ init: flu.start, n: 5000, seed: 3, lpGrad: flu.lpGrad, eps: 0.062 });
  nums.cliff = { acc: cliff.acceptRate, grad: flu.lpGrad(flu.start).g, lean: flu.lpGrad(flu.start).g.map((v) => v * 0.062 ** 2 / 2) };
  // leaning too hard
  const hard = G.runMala({ init: [1.733, 0.541], n: 6000, seed: 21, lpGrad: flu.lpGrad, eps: 0.1 });
  const hk = hard.chain.slice(1000);
  nums.tooHard = { acc: +hard.acceptRate.toFixed(3), ess: Math.min(G.ess(hk.map((p) => p[0])), G.ess(hk.map((p) => p[1]))) };
}

console.log(JSON.stringify(nums, null, 1));
