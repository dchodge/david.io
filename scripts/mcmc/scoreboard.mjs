// The "12 Days of MCMC" scoreboard: every sampler, every garden, same rules.
//
//   node scripts/mcmc/scoreboard.mjs
//
// Rules (stated in the posts):
// - 4 chains, each 2,000 burn-in + 20,000 kept iterations, dispersed random
//   starts inside the garden's bounds.
// - Cost = log-posterior evaluations (a gradient will count as one more).
// - Score = min ESS over the two parameters, summed over chains, per 1,000
//   evaluations. Only counts if the answer is right: pooled means within
//   0.2 sd and sds within 25% of the grid truth, AND R-hat < 1.01 for both
//   parameters across the 4 chains. Otherwise the cell is ✗.

import * as G from "../../assets/js/mcmc/garden.js";

const N_BURN = 2000, N_KEEP = 20000, CHAINS = 4;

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
};

const only = process.argv[2];
const rows = [];
for (const [key, smp] of Object.entries(SAMPLERS)) {
  if (only && only !== key) continue;
  const row = { sampler: smp.label };
  for (const [gk, garden] of Object.entries(G.GARDENS)) {
    const tr = G.truth(garden, gk.startsWith("e") || gk === "flu" ? 220 : 400);
    const rng = G.makeRng(99);
    let essSum = 0;
    const pooled = [], per = [[], []];
    for (let c = 0; c < CHAINS; c++) {
      const b = garden.bounds;
      const init = [b.b[0] + rng.unif() * (b.b[1] - b.b[0]), b.g[0] + rng.unif() * (b.g[1] - b.g[0])];
      const res = smp.run(garden, tr, init, 1000 + c);
      const kept = res.chain.slice(N_BURN);
      essSum += Math.min(G.ess(kept.map((p) => p[0])), G.ess(kept.map((p) => p[1])));
      pooled.push(...kept);
      per[0].push(kept.map((p) => p[0])); per[1].push(kept.map((p) => p[1]));
    }
    const rh = Math.max(G.rhat(per[0]), G.rhat(per[1]));
    const evals = CHAINS * (N_BURN + N_KEEP) * (smp.evalsPerIter || 1);
    const sc = G.score(pooled, tr, evals);
    const per1k = 1000 * essSum / evals;
    const perSweep = 1000 * essSum / (CHAINS * N_KEEP);
    const ok = sc.ok && rh < 1.01;
    row[gk] = ok ? (per1k < 10 ? per1k.toFixed(1) : per1k.toFixed(0)) : "✗";
    row[gk + "_detail"] = { per1k: +per1k.toFixed(1), essPer1kIter: +perSweep.toFixed(0), ok, rhat: +rh.toFixed(3), mean: sc.mean.map((v) => +v.toFixed(3)), truthMean: tr.mean.map((v) => +v.toFixed(3)), sd: sc.sd.map((v) => +v.toFixed(3)), truthSd: tr.sd.map((v) => +v.toFixed(3)) };
  }
  rows.push(row);
}

const cols = Object.keys(G.GARDENS);
console.log("| Sampler | " + cols.map((c) => G.GARDENS[c].name).join(" | ") + " |");
console.log("|---|" + cols.map(() => "---").join("|") + "|");
for (const r of rows) console.log(`| ${r.sampler} | ` + cols.map((c) => r[c]).join(" | ") + " |");
console.log(JSON.stringify(rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k.endsWith("_detail")))), null, 1));
