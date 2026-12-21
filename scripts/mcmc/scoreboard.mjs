// The "12 Days of MCMC" scoreboard: every sampler, every garden, same rules.
//
//   node scripts/mcmc/scoreboard.mjs [sampler|all] [garden]
//
// Rules (stated in the posts):
// - 4 chains, each 2,000 burn-in + 20,000 kept iterations, dispersed random
//   starts inside the garden's bounds.
// - Cost = log-posterior evaluations; a gradient counts as one more.
// - Score = min ESS over the two parameters, summed over chains, per 1,000
//   evaluations. Only counts if the answer is right: pooled means within
//   0.2 sd and sds within 25% of the grid truth, AND R-hat < 1.01 for both
//   parameters across the 4 chains. Otherwise the cell is ✗.

import * as G from "../../assets/js/mcmc/garden.js";
import { pilotEps, pilotHmc, pilotNutsEps } from "./chains.mjs";

const N_BURN = 2000, N_KEEP = 20000, CHAINS = 4;
const PT_K = +(process.env.PT_K || 5), PT_TMAX = +(process.env.PT_TMAX || 50);
const ENS_W = +(process.env.ENS_W || 16), SMC_N = +(process.env.SMC_N || 1000), SMC_MOVES = +(process.env.SMC_MOVES || 5);
const SMC_REPS = +(process.env.SMC_REPS || 100);
const PM_SIGMA = +(process.env.PM_SIGMA || 1), VI_ITERS = +(process.env.VI_ITERS || 5000);

// The flock starts in a small ball around the chain's start (1% of the map's
// width), as emcee users usually do.
export function ball(garden, init, W, seed) {
  const rng = G.makeRng(seed + 3), b = garden.bounds;
  return Array.from({ length: W }, () => [init[0] + 0.01 * (b.b[1] - b.b[0]) * rng.norm(), init[1] + 0.01 * (b.g[1] - b.g[0]) * rng.norm()]);
}

// What a person does with plain RWM: pilot runs from the start point, nudging
// one step size until acceptance is near 0.35. Pilot cost is NOT counted
// (generous to RWM).
function pilotSigma(garden, init, seed) {
  const rng = G.makeRng(seed + 7);
  let sigma = 1, state = { x: init.slice(), lp: garden.logPost(init) };
  for (let round = 0; round < 30; round++) {
    let acc = 0;
    for (let i = 0; i < 300; i++) {
      const r = G.rwmStep(state, sigma, rng, garden.logPost);
      state = r.state; if (r.accepted) acc++;
    }
    sigma *= Math.exp(acc / 300 - 0.35) ** 3;
  }
  return { sigma, x: state.x };
}

const SAMPLERS = {
  rwm: {
    label: "Random-walk Metropolis (pilot-tuned σ)",
    run: (garden, tr, init, seed) => {
      const p = pilotSigma(garden, init, seed);
      return G.runRwm({ init: p.x, n: N_BURN + N_KEEP, seed, target: garden.logPost, sigma: p.sigma });
    },
  },
  am: {
    label: "Adaptive Metropolis (lazy start, σ₀ = 1)",
    run: (garden, tr, init, seed) => G.runAm({ init, sigma0: 1, n: N_BURN + N_KEEP, seed, target: garden.logPost }),
  },
  gibbs: {
    label: "Gibbs (griddy, K = 100 per street)",
    // one iteration = one full sweep (both parameters) = 2K evaluations
    evalsPerIter: 200,
    run: (garden, tr, init, seed) => G.runGibbs({ init, n: N_BURN + N_KEEP, seed, target: garden.logPost, bounds: garden.bounds, K: 100 }),
  },
  slice: {
    label: "Slice (stepping out, w = 1)",
    // evals vary per sweep: the run reports its own total
    run: (garden, tr, init, seed) => G.runSlice({ init, n: N_BURN + N_KEEP, seed, target: garden.logPost, w: 1 }),
  },
  mala: {
    label: "MALA (pilot-tuned ε)",
    evalsPerIter: 2, // one model run + one gradient
    run: (garden, tr, init, seed) => {
      const p = pilotEps(garden, init, seed);
      return G.runMala({ init: p.x, n: N_BURN + N_KEEP, seed, lpGrad: garden.lpGrad, eps: p.eps });
    },
  },
  hmc: {
    label: "HMC (pilot-tuned ε and L)",
    // one gradient per leapfrog step + one model run; L varies by chain
    run: (garden, tr, init, seed) => {
      const p = pilotHmc(garden, init, seed);
      const n = N_BURN + N_KEEP;
      const res = G.runHmc({ init: p.x, n, seed, lpGrad: garden.lpGrad, eps: p.eps, L: p.L });
      return { ...res, evals: n * (p.L + 1), L: p.L, eps: p.eps };
    },
  },
  pt: {
    label: `Parallel tempering (${PT_K} temperatures up to ${PT_TMAX}, pilot-tuned σ)`,
    // K random-walk Santas, one model run each per iteration; swaps are free
    run: (garden, tr, init, seed) => {
      const temps = G.ladder(PT_K, PT_TMAX);
      const pil = temps.map((T, k) => pilotSigma({ logPost: (x) => garden.logPost(x) / T }, init, seed + 100 * k));
      const n = N_BURN + N_KEEP;
      const res = G.runPt({ init, inits: pil.map((p) => p.x), temps, sigmas: pil.map((p) => p.sigma), n, seed, target: garden.logPost });
      return { ...res, evals: n * PT_K, ptInfo: [pil.map((p) => +p.sigma.toPrecision(2)), res.swapAccept.map((a) => +a.toFixed(2))] };
    },
  },
  nuts: {
    label: "NUTS (pilot-tuned ε)",
    // every step needs the height and the slope: two evaluations per step
    run: (garden, tr, init, seed) => {
      const p = pilotNutsEps(garden, init, seed);
      const res = G.runNuts({ init: p.x, n: N_BURN + N_KEEP, seed, lpGrad: garden.lpGrad, eps: p.eps });
      const d = res.depths;
      return { ...res, evals: 2 * res.steps, nutsInfo: [+p.eps.toPrecision(3), +(res.steps / d.length).toFixed(1), res.divergent, +res.meanAlpha.toFixed(2)] };
    },
  },
  ens: {
    label: `Ensemble (stretch move, ${ENS_W} walkers, a = 2)`,
    // one model run per walker per sweep; no tuning at all
    run: (garden, tr, init, seed) => {
      const n = N_BURN + N_KEEP;
      const res = G.runEnsemble({ inits: ball(garden, init, ENS_W, seed), a: 2, n, seed, target: garden.logPost });
      return { walkers: res.walkers, evals: n * ENS_W, ensInfo: +res.acceptRate.toFixed(2) };
    },
  },
  smc: {
    label: `SMC (${SMC_N} particles, ${SMC_MOVES} hops per stage)`,
    smc: true,
  },
  pm: {
    label: `Pseudo-marginal RWM (noisy list, log-noise sd ${PM_SIGMA}; Day 1's pilot-tuned σ)`,
    // each look-up of the noisy list counts as one model run
    run: (garden, tr, init, seed) => {
      const p = pilotSigma(garden, init, seed);
      return G.runPm({ init: p.x, n: N_BURN + N_KEEP, seed, sigma: p.sigma, estimate: G.noisyLogPost(garden.logPost, PM_SIGMA) });
    },
  },
  vi: {
    label: `Variational inference (full-rank Gaussian, ${VI_ITERS} Adam steps, averaged)`,
    vi: true,
  },
};

// VI isn't a chain either: its draws are free and independent once the oval
// is fitted, so it has no ESS per model run. Its cell only says whether the
// answer is right: four fits from the four scattered starts, 4,000 draws
// from each, checked against the truth as usual, and R-hat across the four
// sets of draws (fits that disagree fail it).
function viCell(garden, tr, gk) {
  const rng = G.makeRng(99), b = garden.bounds, fits = [];
  for (let c = 0; c < CHAINS; c++) {
    const init = [b.b[0] + rng.unif() * (b.b[1] - b.b[0]), b.g[0] + rng.unif() * (b.g[1] - b.g[0])];
    fits.push(G.runVi({ garden, init, iters: VI_ITERS, seed: 1000 + c }));
  }
  const drng = G.makeRng(7);
  const draws = fits.map((f) => G.viDraws(f, 4000, drng));
  const pooled = draws.flatMap((d) => d.xs);
  const rh = Math.max(G.rhat(draws.map((d) => d.xs.map((p) => p[0]))), G.rhat(draws.map((d) => d.xs.map((p) => p[1]))));
  const sc = G.score(pooled, tr, 1);
  return { ok: sc.ok && rh < 1.01, rh, sc, info: { evalsPerFit: fits[0].evals, khat: draws.map((d) => +G.paretoK(d.logw).toFixed(2)) } };
}

// SMC isn't a chain, so its ESS comes from repeating it: the posterior
// variance divided by the variance of the posterior mean across SMC_REPS
// independent runs. The correctness check (means, sds, R-hat) uses four runs,
// like four chains.
function smcCell(garden, tr) {
  const four = [0, 1, 2, 3].map((c) => G.runSmc({ garden, N: SMC_N, moves: SMC_MOVES, seed: 1000 + c }));
  const pooled = four.flatMap((r) => r.xs);
  const rh = Math.max(G.rhat(four.map((r) => r.xs.map((p) => p[0]))), G.rhat(four.map((r) => r.xs.map((p) => p[1]))));
  const ms = [[], []]; let ev = 0, stages = 0; const logZ = [];
  for (let r = 0; r < SMC_REPS; r++) {
    const res = G.runSmc({ garden, N: SMC_N, moves: SMC_MOVES, seed: 5000 + r });
    ev += res.evals; stages += res.stages; logZ.push(res.logZ);
    ms[0].push(G.mean(res.xs.map((p) => p[0]))); ms[1].push(G.mean(res.xs.map((p) => p[1])));
  }
  const essRun = [0, 1].map((k) => { const m = G.mean(ms[k]); return tr.sd[k] ** 2 / (ms[k].reduce((a, v) => a + (v - m) ** 2, 0) / (SMC_REPS - 1)); });
  const evalsRun = ev / SMC_REPS;
  const sc = G.score(pooled, tr, 1);
  const zm = G.mean(logZ);
  return { per1k: 1000 * Math.min(...essRun) / evalsRun, ok: sc.ok && rh < 1.01, rh, sc, info: { evalsPerRun: Math.round(evalsRun), stages: +(stages / SMC_REPS).toFixed(1), essPerRun: essRun.map(Math.round), logZ: +zm.toFixed(2), logZsd: +Math.sqrt(G.mean(logZ.map((v) => (v - zm) ** 2))).toFixed(3) } };
}

const only = process.argv[2] && process.argv[2] !== "all" ? process.argv[2] : null;
const onlyGarden = process.argv[3];
const rows = [];
for (const [key, smp] of Object.entries(SAMPLERS)) {
  if (only && only !== key) continue;
  const row = { sampler: smp.label };
  for (const [gk, garden] of Object.entries(G.GARDENS)) {
    if (onlyGarden && onlyGarden !== gk) continue;
    const tr = G.truth(garden, gk.startsWith("e") || gk === "flu" ? 220 : 400);
    if (smp.vi) {
      const c = viCell(garden, tr, gk);
      row[gk] = c.ok ? "✓" : "✗";
      row[gk + "_detail"] = { ok: c.ok, rhat: +c.rh.toFixed(4), mean: c.sc.mean.map((v) => +v.toFixed(3)), truthMean: tr.mean.map((v) => +v.toFixed(3)), sd: c.sc.sd.map((v) => +v.toFixed(3)), truthSd: tr.sd.map((v) => +v.toFixed(3)), ...c.info };
      continue;
    }
    if (smp.smc) {
      const c = smcCell(garden, tr);
      row[gk] = c.ok ? (c.per1k < 10 ? c.per1k.toFixed(1) : c.per1k.toFixed(0)) : "✗";
      row[gk + "_detail"] = { per1k: +c.per1k.toFixed(1), ok: c.ok, rhat: +c.rh.toFixed(4), mean: c.sc.mean.map((v) => +v.toFixed(3)), truthMean: tr.mean.map((v) => +v.toFixed(3)), sd: c.sc.sd.map((v) => +v.toFixed(3)), truthSd: tr.sd.map((v) => +v.toFixed(3)), ...c.info };
      continue;
    }
    const rng = G.makeRng(99);
    let essSum = 0, evalsUsed = 0;
    const pooled = [], per = [[], []];
    for (let c = 0; c < CHAINS; c++) {
      const b = garden.bounds;
      const init = [b.b[0] + rng.unif() * (b.b[1] - b.b[0]), b.g[0] + rng.unif() * (b.g[1] - b.g[0])];
      const res = smp.run(garden, tr, init, 1000 + c);
      if (res.evals) evalsUsed += res.evals;
      if (res.L) (row[gk + "_L"] ||= []).push([res.L, +res.eps.toPrecision(3), +res.acceptRate.toFixed(2)]);
      if (res.ptInfo) (row[gk + "_L"] ||= []).push(res.ptInfo); // [sigmas, swap acceptance per pair]
      if (res.nutsInfo) (row[gk + "_L"] ||= []).push(res.nutsInfo); // [eps, steps/iter, divergent, mean accept stat]
      if (res.ensInfo != null) (row[gk + "_L"] ||= []).push(res.ensInfo); // acceptance rate
      if (res.walkers) {
        // an ensemble: ESS from the walkers' averaged autocorrelation (as emcee)
        const ws = res.walkers.map((w) => w.slice(N_BURN));
        essSum += Math.min(G.essEnsemble(ws.map((w) => w.map((p) => p[0]))), G.essEnsemble(ws.map((w) => w.map((p) => p[1]))));
        const flat = ws.flat();
        for (const p of flat) pooled.push(p);
        per[0].push(flat.map((p) => p[0])); per[1].push(flat.map((p) => p[1]));
        continue;
      }
      const kept = res.chain.slice(N_BURN);
      essSum += Math.min(G.ess(kept.map((p) => p[0])), G.ess(kept.map((p) => p[1])));
      pooled.push(...kept);
      per[0].push(kept.map((p) => p[0])); per[1].push(kept.map((p) => p[1]));
    }
    const rh = Math.max(G.rhat(per[0]), G.rhat(per[1]));
    const evals = evalsUsed || CHAINS * (N_BURN + N_KEEP) * (smp.evalsPerIter || 1);
    const sc = G.score(pooled, tr, evals);
    const per1k = 1000 * essSum / evals;
    const perSweep = 1000 * essSum / (CHAINS * N_KEEP);
    const ok = sc.ok && rh < 1.01;
    row[gk] = ok ? (per1k < 10 ? per1k.toFixed(1) : per1k.toFixed(0)) : "✗";
    row[gk + "_detail"] = { evalsPerIter: +(evals / (CHAINS * (N_BURN + N_KEEP))).toFixed(1), per1k: +per1k.toFixed(1), essPer1kIter: +perSweep.toFixed(0), ok, rhat: +rh.toFixed(3), mean: sc.mean.map((v) => +v.toFixed(3)), truthMean: tr.mean.map((v) => +v.toFixed(3)), sd: sc.sd.map((v) => +v.toFixed(3)), truthSd: tr.sd.map((v) => +v.toFixed(3)) };
  }
  rows.push(row);
}

const cols = Object.keys(G.GARDENS).filter((k) => !onlyGarden || k === onlyGarden);
console.log("| Sampler | " + cols.map((c) => G.GARDENS[c].name).join(" | ") + " |");
console.log("|---|" + cols.map(() => "---").join("|") + "|");
for (const r of rows) console.log(`| ${r.sampler} | ` + cols.map((c) => r[c]).join(" | ") + " |");
console.log(JSON.stringify(rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k.endsWith("_detail") || k.endsWith("_L")))), null, 1));
