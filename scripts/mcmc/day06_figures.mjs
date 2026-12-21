// Static figures for Day 6 of "12 Days of MCMC" (Hamiltonian Monte Carlo).
//
//   node --no-warnings scripts/mcmc/day06_figures.mjs [figs, e.g. 13]

import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { Svg, linePath } from "./svg.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../content/post/mcmc06-hmc");
mkdirSync(out, { recursive: true });
const C = { green: "#1f6f43", deep: "#0f3d24", red: "#b3202a", gold: "#c9971a", ink: "#161616", blue: "#3f6e94", grey: "#8a8a8a" };
const nums = {};
const ONLY = process.argv[2] || "12345";

function heat(s, box, garden, bounds, nx = 60, ny = 44) {
  const g = G.grid(nx, ny, bounds, garden.logPost);
  const cw = box.w / nx, ch = box.h / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = Math.exp((g.z[j * nx + i] - g.max) / 3);
    if (v < 0.04) continue;
    s.rect(box.x + i * cw, box.y + (ny - 1 - j) * ch, cw + 0.3, ch + 0.3, { fill: C.green, "fill-opacity": (0.8 * v).toFixed(2), stroke: "none" });
  }
}
function arrow(s, x0, y0, x1, y1, col, w = 2.5) {
  const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, hd = 9;
  s.line(x0, y0, x1, y1, { stroke: col, "stroke-width": w });
  s.path(`M${x1},${y1}L${x1 - hd * ux + 0.5 * hd * uy},${y1 - hd * uy - 0.5 * hd * ux}M${x1},${y1}L${x1 - hd * ux - 0.5 * hd * uy},${y1 - hd * uy + 0.5 * hd * ux}`, { stroke: col, "stroke-width": w });
}
// replay one glide, keeping the momentum at each step (for the energy panel)
function glide(garden, x0, p0, eps, L) {
  const r0 = garden.lpGrad(x0);
  let x = x0.slice(), p = p0.slice(), g = r0.g, lp = r0.lp;
  const steps = [{ x, p, lp }];
  for (let l = 0; l < L; l++) {
    p = [p[0] + 0.5 * eps * g[0], p[1] + 0.5 * eps * g[1]];
    x = [x[0] + eps * p[0], x[1] + eps * p[1]];
    const r = garden.lpGrad(x); lp = r.lp; g = r.g;
    p = [p[0] + 0.5 * eps * g[0], p[1] + 0.5 * eps * g[1]];
    steps.push({ x, p, lp });
  }
  return steps;
}

// ------------------------------------------- fig 1: anatomy of one glide ----
if (ONLY.includes("1")) {
  const flu = G.GARDENS.flu, eps = 0.02, L = 7;
  const b = { b: [1.6, 1.9], g: [0.44, 0.66] };
  const s = new Svg(700, 400);
  const box = { x: 60, y: 20, w: 370, h: 300 };
  const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: [1.6, 1.7, 1.8, 1.9], yTicks: [0.45, 0.5, 0.55, 0.6, 0.65], xLabel: "β (transmission rate)", yLabel: "γ (recovery rate)" });
  heat(s, box, flu, b);
  const x0 = [1.82, 0.6];
  const rng = G.makeRng(3);
  const p0 = [rng.norm(), rng.norm()];
  const st = glide(flu, x0, p0, eps, L);
  const xs = st.map((q) => ax.X(q.x[0])), ys = st.map((q) => ax.Y(q.x[1]));
  // the push
  const push = 0.35 * eps * L;
  arrow(s, xs[0], ys[0], ax.X(x0[0] + push * p0[0]), ax.Y(x0[1] + push * p0[1]), C.gold, 2.5);
  s.path(linePath(xs, ys), { stroke: "#fff", "stroke-width": 5 });
  s.path(linePath(xs, ys), { stroke: C.blue, "stroke-width": 2.5 });
  st.forEach((q, i) => i && s.circle(xs[i], ys[i], 3.5, { fill: C.blue, stroke: "#fff", "stroke-width": 1 }));
  s.circle(xs[0], ys[0], 5, { fill: "#fff", stroke: C.ink, "stroke-width": 1.5 });
  s.text(xs[0] + 8, ys[0] - 8, "Santa", { "font-size": 12 });
  s.text(xs.at(-1) + 4, ys.at(-1) - 12, "end of the glide", { "font-size": 12, "text-anchor": "start" });
  s.text(box.x + 8, box.y + 16, "gold: the random push", { "font-size": 11, fill: "#8a6a0f", "font-weight": "bold" });
  s.text(box.x + 8, box.y + 30, `blue: ${L} leapfrog steps`, { "font-size": 11, fill: C.blue, "font-weight": "bold" });

  // energy panel
  const ebox = { x: 490, y: 20, w: 190, h: 300 };
  const H = st.map((q) => -q.lp + 0.5 * (q.p[0] ** 2 + q.p[1] ** 2));
  const U = st.map((q) => -q.lp), K = st.map((q) => 0.5 * (q.p[0] ** 2 + q.p[1] ** 2));
  const base = Math.min(...U);
  const top = Math.max(...H) - base;
  const yMax = Math.ceil(top + 0.5);
  const eax = s.axes(ebox, { x: [0, L], y: [0, yMax] }, { xTicks: [0, L], yTicks: [0, Math.round(yMax / 2), yMax], xLabel: "leapfrog step" });
  const ex = st.map((_, i) => eax.X(i));
  s.path(linePath(ex, U.map((v) => eax.Y(v - base))), { stroke: C.green, "stroke-width": 2.5 });
  s.path(linePath(ex, K.map((v) => eax.Y(v))), { stroke: C.gold, "stroke-width": 2.5, "stroke-dasharray": "5 3" });
  s.path(linePath(ex, H.map((v) => eax.Y(v - base))), { stroke: C.ink, "stroke-width": 2 });
  s.text(ebox.x + ebox.w - 4, eax.Y(H[0] - base) - 8, "total energy", { "font-size": 11, "text-anchor": "end", "font-weight": "bold" });
  const mid = Math.floor(L / 2);
  s.text(ex[mid], eax.Y(U[mid] - base) + 16, "height", { "font-size": 11, fill: C.green, "font-weight": "bold", "text-anchor": "middle" });
  s.text(ex[mid], eax.Y(K[mid]) - 8, "speed", { "font-size": 11, fill: "#8a6a0f", "font-weight": "bold", "text-anchor": "middle" });
  s.text(ebox.x, ebox.y - 6, "energy along the glide", { "font-size": 11 });
  const dH = H.at(-1) - H[0];
  nums.fig1 = { p0, end: st.at(-1).x, dH, accept: Math.min(1, Math.exp(-dH)), dist: Math.hypot((st.at(-1).x[0] - x0[0]) / 0.045, (st.at(-1).x[1] - x0[1]) / 0.039) };
  s.text(60, 372, `Height (−log posterior) and speed trade off along the glide, but their total barely`, { "font-size": 11 });
  s.text(60, 387, `moves (by ${Math.abs(dH).toFixed(2)}), so the list check accepts the end point with probability ${Math.min(1, Math.exp(-dH)).toFixed(2)}.`, { "font-size": 11 });
  writeFileSync(join(out, "fig1-glide.svg"), s.toString());
}

// ------------------------- fig 2: long, thin towns (random walk vs glide) ---
// A 2-d normal town, sd 1 across and sd s along. Each sampler gets its best
// step size (pilot runs, not counted); HMC also gets its best L from a ladder.
// Score: ESS of the long direction per 1,000 model runs (MALA pays 2 per
// iteration, HMC L + 1).
function runStretch(s, kind, eps, L, n, seed) {
  const rng = G.makeRng(seed);
  const iv = [1 / (s * s), 1];
  const lp = (v) => -0.5 * (v[0] * v[0] * iv[0] + v[1] * v[1] * iv[1]);
  const gr = (v) => [-v[0] * iv[0], -v[1] * iv[1]];
  let x = [s * rng.norm(), rng.norm()], l = lp(x), acc = 0;
  const trace = new Float64Array(n);
  for (let it = 0; it < n; it++) {
    let y, la;
    if (kind === "rwm") { y = [x[0] + eps * rng.norm(), x[1] + eps * rng.norm()]; la = lp(y) - l; }
    else if (kind === "mala") {
      const h = eps * eps / 2, g = gr(x);
      const mu = [x[0] + h * g[0], x[1] + h * g[1]];
      y = [mu[0] + eps * rng.norm(), mu[1] + eps * rng.norm()];
      const gy = gr(y), back = [y[0] + h * gy[0], y[1] + h * gy[1]];
      la = lp(y) - l - ((x[0] - back[0]) ** 2 + (x[1] - back[1]) ** 2 - (y[0] - mu[0]) ** 2 - (y[1] - mu[1]) ** 2) / (2 * eps * eps);
    } else {
      const e = eps * (1 + 0.2 * (2 * rng.unif() - 1));
      let p = [rng.norm(), rng.norm()], q = x.slice(), g = gr(q);
      const k0 = 0.5 * (p[0] ** 2 + p[1] ** 2);
      for (let k = 0; k < L; k++) {
        p = [p[0] + 0.5 * e * g[0], p[1] + 0.5 * e * g[1]];
        q = [q[0] + e * p[0], q[1] + e * p[1]];
        g = gr(q);
        p = [p[0] + 0.5 * e * g[0], p[1] + 0.5 * e * g[1]];
      }
      y = q; la = lp(y) - l - 0.5 * (p[0] ** 2 + p[1] ** 2) + k0;
    }
    if (Math.log(rng.unif()) < la) { x = y; l = lp(y); acc++; }
    trace[it] = x[0];
  }
  return { trace, acc: acc / n };
}
function tuneStretch(s, kind, L, seed) {
  const target = { rwm: 0.3, mala: 0.574, hmc: 0.651 }[kind];
  let logE = Math.log(kind === "rwm" ? 2 : kind === "mala" ? 1.2 : 1);
  for (let r = 0; r < 25; r++) {
    const res = runStretch(s, kind, Math.exp(logE), L, kind === "hmc" ? 400 : 2000, seed + r);
    logE += 1.5 * (res.acc - target) / Math.sqrt(r + 1);
  }
  return Math.exp(logE);
}
if (ONLY.includes("2")) {
  const ss = [1, 2, 4, 8, 16, 32, 64];
  const rows = [];
  for (const sv of ss) {
    const row = { s: sv };
    for (const kind of ["rwm", "mala", "hmc"]) {
      const ladder = kind === "hmc" ? [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128].filter((L) => L <= 4 * sv + 4) : [1];
      let best = null;
      for (const L of ladder) {
        const eps = tuneStretch(sv, kind, L, 70 + sv);
        const cost = kind === "rwm" ? 1 : kind === "mala" ? 2 : L + 1;
        const budget = kind === "hmc" ? 400000 : Math.max(60000, 300 * sv * sv * cost);
        const n = Math.floor(budget / cost);
        let essSum = 0;
        for (let k = 0; k < 3; k++) essSum += G.ess(Array.from(runStretch(sv, kind, eps, L, n, 500 + 7 * sv + k).trace));
        const per = 1000 * (essSum / 3) / (n * cost);
        if (!best || per > best.per) best = { per, L, eps };
      }
      row[kind] = best.per; row[kind + "L"] = best.L; row[kind + "Eps"] = best.eps;
    }
    rows.push(row);
    console.error("stretch", sv, row.rwm.toFixed(2), row.mala.toFixed(2), row.hmc.toFixed(2), row.hmcL);
  }
  nums.fig2 = rows.map((r) => ({ s: r.s, rwm: +r.rwm.toPrecision(3), mala: +r.mala.toPrecision(3), hmc: +r.hmc.toPrecision(3), L: r.hmcL, eps: +r.hmcEps.toFixed(2) }));

  const s = new Svg(640, 350);
  const box = { x: 75, y: 24, w: 530, h: 250 };
  const lx = Math.log10;
  const lo = Math.floor(lx(Math.min(...rows.map((r) => Math.min(r.rwm, r.mala))))), hi = 3;
  const ax = s.axes(box, { x: [0, lx(64)], y: [lo, hi] }, { yLabel: "ESS per 1,000 model runs" });
  for (const t of ss) {
    s.line(ax.X(lx(t)), box.y + box.h, ax.X(lx(t)), box.y + box.h + 4);
    s.text(ax.X(lx(t)), box.y + box.h + 16, String(t), { "text-anchor": "middle", "font-size": 12 });
  }
  for (let e = lo; e <= hi; e++) {
    const t = 10 ** e;
    s.line(box.x - 4, ax.Y(e), box.x, ax.Y(e));
    s.text(box.x - 7, ax.Y(e) + 4, t >= 1 ? String(t) : String(+t.toPrecision(1)), { "text-anchor": "end", "font-size": 12 });
  }
  s.text(box.x + box.w / 2, box.y + box.h + 32, "how stretched the town is: long sd ÷ short sd (log scale)", { "text-anchor": "middle", "font-size": 13 });
  const line = (key, col, dash) => {
    const xs = rows.map((r) => ax.X(lx(r.s))), ys = rows.map((r) => ax.Y(lx(r[key])));
    s.path(linePath(xs, ys), { stroke: col, "stroke-width": 2.5, "stroke-dasharray": dash || "" });
    rows.forEach((r, i) => s.circle(xs[i], ys[i], 3.2, { fill: col, stroke: "#fff", "stroke-width": 0.8 }));
  };
  line("rwm", C.red, "5 4");
  line("mala", C.green, "2 3");
  line("hmc", C.blue);
  const last = rows.at(-1);
  const fmt = (v) => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toPrecision(1));
  const lab = (v, dy, txt, col) => s.text(ax.X(lx(64)) - 6, ax.Y(lx(v)) + dy, txt, { "font-size": 12, fill: col, "font-weight": "bold", "text-anchor": "end" });
  lab(last.hmc, -12, `HMC: ${fmt(last.hmc)}`, C.blue);
  lab(last.mala, 20, `MALA: ${fmt(last.mala)}`, C.green);
  lab(last.rwm, 22, `random walk: ${fmt(last.rwm)}`, C.red);
  s.text(75, 340, "A two-parameter normal town; each sampler at its best step size, HMC at its best L.", { "font-size": 11 });
  writeFileSync(join(out, "fig2-stretch.svg"), s.toString());
}

// ------------------------------- fig 3: gliding too long, the U-turn --------
if (ONLY.includes("3")) {
  const flu = G.GARDENS.flu, eps = 0.02, Lmax = 40;
  const x0 = [1.82, 0.6];
  const s = new Svg(700, 325);
  // (a) distance from the start along one long glide, several pushes
  const abox = { x: 60, y: 30, w: 270, h: 230 };
  const sd = [0.045, 0.039];
  const glides = [];
  for (const seed of [3, 5, 9, 12]) {
    const rng = G.makeRng(seed);
    const p0 = [rng.norm(), rng.norm()];
    glides.push(glide(flu, x0, p0, eps, Lmax).map((q) => Math.hypot((q.x[0] - x0[0]) / sd[0], (q.x[1] - x0[1]) / sd[1])));
  }
  const dmax = Math.ceil(Math.max(...glides.flat()));
  const aax = s.axes(abox, { x: [0, Lmax], y: [0, dmax] }, { xTicks: [0, 10, 20, 30, 40], yTicks: [0, 2, 4, 6].filter((t) => t <= dmax), xLabel: "leapfrog step", yLabel: "distance from start (sds)" });
  glides.forEach((d, k) => s.path(linePath(d.map((_, i) => aax.X(i)), d.map((v) => aax.Y(v))), { stroke: C.blue, "stroke-width": 1.8, "stroke-opacity": k ? 0.55 : 1 }));
  s.text(abox.x, abox.y - 10, "(a) Four glides from the same house", { "font-size": 12, "font-weight": "bold" });

  // (b) ESS per 1,000 model runs against L (eps fixed at the tuned 0.05)
  const bbox = { x: 410, y: 30, w: 270, h: 230 };
  const Ls = [1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25, 32, 40, 50, 64];
  const res = [];
  for (const L of Ls) {
    let e = 0, eIt = 0, accs = 0;
    for (const seed of [7, 8, 9]) {
      const r = G.runHmc({ init: [1.73, 0.54], eps: 0.05, L, n: 4000, seed, lpGrad: flu.lpGrad });
      const k = r.chain.slice(500);
      const v = Math.min(G.ess(k.map((p) => p[0])), G.ess(k.map((p) => p[1])));
      e += 1000 * v / (k.length * (L + 1)); eIt += 1000 * v / k.length; accs += r.acceptRate;
    }
    res.push({ L, per1k: e / 3, perIter: eIt / 3, acc: accs / 3 });
  }
  nums.fig3 = { dmax, turnStep: glides.map((d) => d.indexOf(Math.max(...d.slice(0, 25)))), sweep: res.map((r) => ({ L: r.L, per1k: +r.per1k.toFixed(1), perIter: +r.perIter.toFixed(0), acc: +r.acc.toFixed(2) })) };
  const lx = Math.log10;
  const yTop = Math.ceil(Math.max(...res.map((r) => r.perIter)) / 200) * 200;
  const bax = s.axes(bbox, { x: [0, lx(64)], y: [0, yTop] }, { yTicks: [0, yTop / 2, yTop] });
  const yl = bbox.y + bbox.h / 2;
  s.text(bbox.x - 48, yl, "ESS per 1,000 glides", { "text-anchor": "middle", "font-size": 13, transform: `rotate(-90 ${bbox.x - 48} ${yl})` });
  for (const t of [1, 2, 4, 8, 16, 32, 64]) {
    s.line(bax.X(lx(t)), bbox.y + bbox.h, bax.X(lx(t)), bbox.y + bbox.h + 4);
    s.text(bax.X(lx(t)), bbox.y + bbox.h + 16, String(t), { "text-anchor": "middle", "font-size": 12 });
  }
  s.text(bbox.x + bbox.w / 2, bbox.y + bbox.h + 32, "steps per glide, L (log scale)", { "text-anchor": "middle", "font-size": 12 });
  const xs = res.map((r) => bax.X(lx(r.L)));
  s.path(linePath(xs, res.map((r) => bax.Y(r.perIter))), { stroke: C.blue, "stroke-width": 2.5 });
  res.forEach((r, i) => s.circle(xs[i], bax.Y(r.perIter), 3, { fill: C.blue, stroke: "#fff", "stroke-width": 0.8 }));
  s.text(bbox.x, bbox.y - 10, "(b) Longer glides, no better", { "font-size": 12, "font-weight": "bold" });
  s.text(60, 312, "Home town. (a) ε = 0.02, distance in posterior sds. (b) the tuned ε = 0.05, 3 sleighs per L.", { "font-size": 11 });
  writeFileSync(join(out, "fig3-uturn.svg"), s.toString());
}

// ------------------- fig 4: divergent glides on Candy Cane Lane ------------
if (ONLY.includes("4")) {
  const g = G.GARDENS.banana, eps = 0.26, L = 5, n = 20000;
  const b = { b: [-3.5, 3.5], g: [-2.2, 9] };
  const rng = G.makeRng(4);
  let st = G.initMala([0.5, 0], g.lpGrad);
  const pts = [], divs = [];
  for (let i = 0; i < n; i++) {
    const e = eps * (1 + 0.2 * (2 * rng.unif() - 1));
    const r = G.hmcStep(st, e, L, rng, g.lpGrad);
    if (r.diverged || r.energyError > 1000) divs.push(st.x);
    st = r.state; pts.push(st.x);
  }
  const ys = pts.map((p) => p[1]);
  const m = G.mean(ys), sd = Math.sqrt(G.mean(ys.map((v) => (v - m) ** 2)));
  nums.fig4 = { divergent: divs.length, frac: +(divs.length / n).toFixed(3), ySd: +sd.toFixed(2), maxY: +Math.max(...ys).toFixed(2), truthSd: 1.866 };
  const s = new Svg(640, 440);
  const box = { x: 60, y: 20, w: 560, h: 340 };
  const ax = s.axes(box, { x: b.b, y: b.g }, { xTicks: [-3, -2, -1, 0, 1, 2, 3], yTicks: [-2, 0, 2, 4, 6, 8], xLabel: "x", yLabel: "y" });
  heat(s, box, g, b, 80, 64);
  for (let i = 0; i < pts.length; i += 8) s.circle(ax.X(pts[i][0]), ax.Y(pts[i][1]), 1.3, { fill: C.ink, stroke: "none", "fill-opacity": 0.5 });
  for (let i = 0; i < divs.length; i += 4) {
    const x = ax.X(divs[i][0]), y = ax.Y(divs[i][1]), r = 3;
    s.path(`M${x - r},${y - r}L${x + r},${y + r}M${x + r},${y - r}L${x - r},${y + r}`, { stroke: C.red, "stroke-width": 1.6 });
  }
  s.line(box.x, ax.Y(6), box.x + box.w, ax.Y(6), { stroke: C.grey, "stroke-dasharray": "4 4" });
  s.text(box.x + box.w - 6, ax.Y(6) - 6, "edge of the widget's map", { "font-size": 11, fill: C.grey, "text-anchor": "end" });
  s.text(box.x + 8, box.y + 18, "black: where the sleigh went", { "font-size": 12, "font-weight": "bold" });
  s.text(box.x + 8, box.y + 34, "red ✗: where a glide blew up", { "font-size": 12, fill: C.red, "font-weight": "bold" });
  s.text(60, 415, `One sleigh, ${n.toLocaleString("en-GB")} glides (ε = ${eps}, L = ${L}). ${Math.round(100 * divs.length / n)}% of them blew up, mostly`, { "font-size": 11 });
  s.text(60, 430, `where the arms narrow. The sleigh never got above y = ${Math.max(...ys).toFixed(1)}; the arms go on past 8.`, { "font-size": 11 });
  writeFileSync(join(out, "fig4-divergences.svg"), s.toString());
}

// ------------------------------------------- headline numbers, home town ----
if (ONLY.includes("5")) {
  const flu = G.GARDENS.flu;
  const q = (a) => [G.mean(a), G.quantile(a, 0.025), G.quantile(a, 0.975)].map((v) => +v.toFixed(3));
  const res = G.runHmc({ init: [1.62, 0.62], n: 6000, seed: 21, lpGrad: flu.lpGrad, eps: 0.058, L: 2 });
  const post = res.chain.slice(1000);
  nums.flu = {
    acc: +res.acceptRate.toFixed(2),
    beta: q(post.map((x) => x[0])), gamma: q(post.map((x) => x[1])),
    D: q(post.map((x) => 1 / x[1])), R0: q(post.map((x) => x[0] / x[1])),
  };
  // the widget's presets, in numbers
  const run = (eps, L, init = [1.73, 0.54]) => {
    const r = G.runHmc({ init, n: 3000, seed: 5, lpGrad: flu.lpGrad, eps, L });
    const k = r.chain.slice(500);
    const e = Math.min(G.ess(k.map((p) => p[0])), G.ess(k.map((p) => p[1])));
    return { acc: +r.acceptRate.toFixed(2), essPer1kIter: Math.round(1000 * e / k.length), per1kRuns: +(1000 * e / (k.length * (L + 1))).toFixed(1) };
  };
  nums.presets = { home20: run(0.05, 20), one: run(0.05, 1), long120: run(0.05, 120), big: run(0.09, 20) };
  // divergences in the home town at the tuned step from the scoreboard's scattered starts
  const rng = G.makeRng(8);
  let st = G.initMala([1.42, 0.74], flu.lpGrad), div = 0;
  for (let i = 0; i < 500; i++) { const r = G.hmcStep(st, 0.058, 2, rng, flu.lpGrad); if (r.diverged || r.energyError > 1000) div++; st = r.state; }
  nums.cliffDiv = div;
}

console.log(JSON.stringify(nums, null, 1));
