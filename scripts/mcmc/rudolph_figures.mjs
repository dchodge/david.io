// "Rudolph check" figures (four chains, R-hat) for each day's Convergence
// gotchas section. Same starts and seeds as the scoreboard.
//
//   node --no-warnings scripts/mcmc/rudolph_figures.mjs [day]

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as G from "../../assets/js/mcmc/garden.js";
import { fourChains, traceFigure, N_BURN, N_KEEP } from "./chains.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const post = (slug) => join(here, "../../content/post", slug);
const N = N_BURN + N_KEEP;
const only = process.argv[2];
const nums = {};

function pilot(garden, init, seed) {
  const rng = G.makeRng(seed + 7);
  let sigma = 1, state = { x: init.slice(), lp: garden.logPost(init) };
  for (let round = 0; round < 30; round++) {
    let acc = 0;
    for (let i = 0; i < 300; i++) { const r = G.rwmStep(state, sigma, rng, garden.logPost); state = r.state; if (r.accepted) acc++; }
    sigma *= Math.exp(acc / 300 - 0.35) ** 3;
  }
  return { sigma, x: state.x };
}
const RUN = {
  rwm: (g, init, seed) => { const p = pilot(g, init, seed); return G.runRwm({ init: p.x, n: N, seed, target: g.logPost, sigma: p.sigma }); },
  am: (g, init, seed) => G.runAm({ init, sigma0: 1, n: N, seed, target: g.logPost }),
  gibbs: (g, init, seed) => G.runGibbs({ init, n: N, seed, target: g.logPost, bounds: g.bounds, K: 100 }),
};
const villageLabels = [
  { x: 66, y: -2 + 0.35, text: "30% village" },
  { x: 66, y: 2 + 0.35, text: "70% village" },
];
const summary = (r) => ({ rhat: +r.rhat.toFixed(3), means: r.means.map((m) => m.map((v) => +v.toFixed(2))) });

// Day 1: one sleigh in the wrong village, and R-hat catches it.
if (!only || only === "1") {
  const home = fourChains(G.GARDENS.flu, RUN.rwm), vil = fourChains(G.GARDENS.islands, RUN.rwm);
  nums.day1 = { home: summary(home), villages: summary(vil) };
  writeFileSync(join(post("mcmc01-random-walk-metropolis"), "fig4-rudolph.svg"), traceFigure([
    { title: "Home town: four sleighs, one answer", res: home, garden: G.GARDENS.flu, ticks: [1.4, 1.7, 2.0] },
    { title: "Two Villages: one sleigh is somewhere the others aren't", res: vil, garden: G.GARDENS.islands, refs: [-2, 2], labels: villageLabels, ticks: [-4, -2, 0, 2, 4] },
  ], { note: "Each colour is one sleigh (chain), from a scattered start. Grey band: burn-in." }));
}

// Day 2: every sleigh in the same wrong place, and R-hat is happy.
if (!only || only === "2") {
  const vil = fourChains(G.GARDENS.islands, RUN.am);
  nums.day2 = { villages: summary(vil) };
  writeFileSync(join(post("mcmc02-adaptive-metropolis"), "fig2-rudolph.svg"), traceFigure([
    { title: "Two Villages: four adaptive sleighs, all in the 70% village", res: vil, garden: G.GARDENS.islands, refs: [-2, 2], labels: villageLabels, ticks: [-4, -2, 0, 2, 4] },
  ], { note: "R̂ is happy because every sleigh made the same mistake: the 30% village gets two brief visits, not 30% of the time." }));
}

// Day 3: rare crossings via the middle street; R-hat is mildly unhappy.
if (!only || only === "3") {
  const vil = fourChains(G.GARDENS.islands, RUN.gibbs);
  nums.day3 = { villages: summary(vil) };
  writeFileSync(join(post("mcmc03-gibbs-sampling"), "fig3-rudolph.svg"), traceFigure([
    { title: "Two Villages: Gibbs sleighs cross, but only now and then", res: vil, garden: G.GARDENS.islands, refs: [-2, 2], labels: villageLabels, ticks: [-4, -2, 0, 2, 4] },
  ], { note: "Each jump is an east–west move along the street halfway between the villages." }));
}

console.log(JSON.stringify(nums, null, 1));
