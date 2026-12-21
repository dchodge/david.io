// Runs Day 13's race in every town, exactly as the widget does, and reports
// each Santa's finishing cost (model runs until his answer is within 0.1 sd
// on both means and 10% on both spreads, for good), for several seeds.
//
//   node --no-warnings scripts/mcmc/day13_race.mjs [budget] [seeds]

import * as G from "../../assets/js/mcmc/garden.js";
import { racers, equip, advance, judge } from "../../assets/js/mcmc/race.js";

const BUDGET = +(process.argv[2] || 200000), SEEDS = +(process.argv[3] || 3), CHECK = 250;
const out = {};
for (const [key, garden] of Object.entries(G.GARDENS)) {
  const tr = G.truth(garden, key === "flu" || key === "early" ? 150 : 300);
  out[key] = {};
  for (let seed = 1; seed <= SEEDS; seed++) {
    const list = racers(garden, key, seed).map(equip);
    for (const r of list) {
      for (let b = CHECK; b <= BUDGET; b += CHECK) {
        advance(r, b);
        if (b % (CHECK * 4) === 0 || r.day === 10 || r.day === 12) judge(r, tr);
        if (r.cost === Infinity) { judge(r, tr); break; }
      }
      judge(r, tr);
      (out[key][`${r.day} ${r.name}`] ||= []).push(r.passSince == null ? `✗ (${r.err.toFixed(2)})` : Math.round(r.passSince));
    }
  }
  console.log(key, JSON.stringify(out[key]));
}
