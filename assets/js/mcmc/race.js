// The great Santa race (Day 13): every Santa of the series, ready to run
// in any town with the scoreboard's tuning. Shared by Day 13's widget and by
// scripts/mcmc/day13_race.mjs, which runs the same race for the post.
import * as G from "./garden.js";
import { TUNING } from "./day13_tuning.js";

export const THRESH = 0.1, BURN = 0.2, MAX_KEEP = 200000;

// Where every Santa starts. Not the towns' usual starting houses: Day 1's
// home-town start is a cliff edge that the tuned gradient Santas can't leave
// (Day 5), and the same goes for Candy Cane Lane's top corner. These are
// out of the way, but somewhere every Santa can get going.
export const RACE_START = { flu: [1.6, 0.45], early: [2.2, 0.9], banana: [-2.5, 3.5], donut: [2.5, 2.5], islands: [-3.5, -3] };

// ---- the racers: each has step() -> cost of that step, and draws
export function racers(garden, key, seed) {
  const t = TUNING[key], x0 = RACE_START[key] || garden.start, lp = garden.logPost, lg = garden.lpGrad;
  const R = (s) => G.makeRng(seed + s);
  const chain = (day, name, init, stepFn) => ({ day, name, ...init, step: stepFn });
  const list = [];

  { const rng = R(1); let st = { x: x0.slice(), lp: lp(x0) };
    list.push(chain(1, "Random walk", {}, function () { st = G.rwmStep(st, t.rwm, rng, lp).state; this.push(st.x); return 1; })); }
  { const rng = R(2); let st = { x: x0.slice(), lp: lp(x0) }; const ad = G.makeAdapt(x0, 1);
    list.push(chain(2, "Adaptive", {}, function () { st = G.amStep(st, ad, rng, lp).state; this.push(st.x); return 1; })); }
  { const rng = R(3); let st = { x: x0.slice(), lp: lp(x0) };
    list.push(chain(3, "Gibbs", {}, function () { for (let k = 0; k < 2; k++) st = G.gibbsStep(st, k, rng, lp, garden.bounds, 100).state; this.push(st.x); return 200; })); }
  { const rng = R(4); let st = { x: x0.slice(), lp: lp(x0) };
    list.push(chain(4, "Slice", {}, function () { let e = 0; for (let k = 0; k < 2; k++) { const r = G.sliceStep(st, k, rng, lp, 1); st = r.state; e += r.evals; } this.push(st.x); return e; })); }
  { const rng = R(5); let st = G.initMala(x0, lg);
    list.push(chain(5, "MALA", {}, function () { st = G.malaStep(st, t.mala, rng, lg).state; this.push(st.x); return 2; })); }
  { const rng = R(6); let st = G.initMala(x0, lg);
    list.push(chain(6, "HMC", {}, function () { st = G.hmcStep(st, t.hmc.eps * (1 + 0.2 * (2 * rng.unif() - 1)), t.hmc.L, rng, lg).state; this.push(st.x); return t.hmc.L + 1; })); }
  { const rng = R(7); let st = G.initMala(x0, lg);
    list.push(chain(7, "NUTS", {}, function () { const r = G.nutsStep(st, t.nuts, rng, lg); st = r.state; this.push(st.x); return 2 * r.steps; })); }
  { const rng = R(8), temps = G.ladder(5, 50); let st = G.initPt(temps.map(() => x0), lp);
    list.push(chain(8, "Tempering", {}, function () { st = G.ptStep(st, temps, t.pt, rng, lp).state; this.push(st.xs[0]); return 5; })); }
  { const rng = R(9), b = garden.bounds;
    const ens = G.initEnsemble(Array.from({ length: 16 }, () => [x0[0] + 0.01 * (b.b[1] - b.b[0]) * rng.norm(), x0[1] + 0.01 * (b.g[1] - b.g[0]) * rng.norm()]), lp);
    list.push(chain(9, "Ensemble", { live: () => ens.xs }, function () { for (let k = 0; k < 16; k++) G.stretchStep(ens, k, 2, rng, lp); for (const x of ens.xs) this.push(x); return 16; })); }
  { const rng = R(10); let s = G.smcInit(garden, 1000, rng); let last = 1000;
    list.push(chain(10, "SMC", { noBurn: true, live: () => s.xs }, function () {
      G.smcPhase(s, rng);
      const c = s.evals - last; last = s.evals;
      if (s.phi >= 1 && s.phase === "weigh") { for (const x of s.xs) this.push(x); this.crowds = (this.crowds || 0) + 1; s = G.smcInit(garden, 1000, rng); last = 1000; return c + 1000; }
      return c;
    })); }
  { const rng = R(11), est = G.noisyLogPost(lp, 1); let st = { x: x0.slice(), lp: est(x0, rng) };
    list.push(chain(11, "Pseudo-marginal", {}, function () { st = G.pmStep(st, t.rwm, rng, est).state; this.push(st.x); return 1; })); }
  { const rng = R(12), s = G.viInit(garden, x0); s.avgFrom = 2500;
    const base = (() => { const r = G.makeRng(12); return Array.from({ length: 600 }, () => [r.norm(), r.norm()]); })();
    list.push(chain(12, "Variational", { oval: true, live: () => base.slice(0, 300).map((e) => G.viPoint(s, e)),
      draws: () => base.map((e) => G.viPoint(s, e)), doneFitting: () => s.t >= 5000 }, function () {
      if (s.t >= 5000) return Infinity;           // fitted: no more model runs needed
      G.viStep(s, rng);
      if (s.t === 5000) s.p = s.pbar.slice();
      return 2;
    })); }
  return list;
}

// ---- moments and the error against the truth
export function moments(xs) {
  const n = xs.length; if (n < 10) return null;
  let m0 = 0, m1 = 0; for (const x of xs) { m0 += x[0]; m1 += x[1]; } m0 /= n; m1 /= n;
  let v0 = 0, v1 = 0; for (const x of xs) { v0 += (x[0] - m0) ** 2; v1 += (x[1] - m1) ** 2; }
  return { mean: [m0, m1], sd: [Math.sqrt(v0 / n), Math.sqrt(v1 / n)] };
}
export const errorOf = (m, tr) => m ? Math.max(...[0, 1].flatMap((k) => [Math.abs(m.mean[k] - tr.mean[k]) / tr.sd[k], Math.abs(m.sd[k] / tr.sd[k] - 1)])) : Infinity;

// Give each racer a sample store (thinned by 2 whenever it gets too big).
export function equip(r) {
  r.samples = []; r.cost = 0; r.spent = 0; r.err = Infinity; r.passSince = null; r.thin = 1; r.tick = 0;
  r.push = function (x) { if (++this.tick % this.thin) return; this.samples.push(x); if (this.samples.length > MAX_KEEP) { this.samples = this.samples.filter((_, i) => i % 2 === 0); this.thin *= 2; } };
  return r;
}
// Spend up to `budget` model runs in total.
export function advance(r, budget, guard = Infinity) {
  let n = 0;
  while (r.cost < budget && n++ < guard) {
    const c = r.step();
    if (c === Infinity) r.cost = Infinity; else { r.cost += c; r.spent += c; }
  }
}
// Score a racer's answer so far against the truth; track when he finished.
export function judge(r, tr) {
  let m;
  if (r.oval) m = moments(r.draws());
  else m = moments(r.noBurn ? r.samples : r.samples.slice(Math.floor(BURN * r.samples.length)));
  r.err = errorOf(m, tr);
  if (r.err < THRESH) { if (r.passSince == null) r.passSince = r.spent; } else r.passSince = null;
  return r.err;
}
