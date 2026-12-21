// Day 8 widget: parallel tempering. Several Santas fly at once. Santa himself
// (🎅) flies in the real town; the others fly in warmed-up copies of it,
// flatter the hotter they are, so they wander freely. Every iteration one
// pair of neighbouring temperatures offers to swap places, and a good house
// found by a hot Santa can be handed down the ladder to the real one.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

// The real Santa's random-walk step in each town (what the scoreboard's
// pilot runs settle on); a Santa at temperature T steps sqrt(T) times further.
const SIGMA = { flu: 0.077, early: 0.13, banana: 0.65, donut: 0.5, islands: 0.85 };
// Two Villages: start everyone in the big village, as in the post's figures.
const STARTS = { flu: [1.62, 0.62], early: [1.8, 0.6], banana: [0.5, 0], islands: [2.6, 2] };
const HOT = ["#d4a017", "#e07b1f", "#d4502a", "#b3202a", "#8e1537", "#6b0f3f", "#4a0b40"];

let K = 5, Tmax = 50;

function mount(root) {
  let kSlider, tSlider, gardenKey = "flu";
  const setK = (v) => { K = v; kSlider.set(v); };
  const setT = (v) => { Tmax = v; tSlider.set(v); };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: PARALLEL TEMPERING",
    maxRate: 1500,
    start: (garden, key) => (STARTS[key] || garden.start).slice(),
    onGarden: (api, key) => { gardenKey = key; },
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      const temps = G.ladder(K, Tmax);
      const sigmas = temps.map((T) => SIGMA[gardenKey] * Math.sqrt(T));
      let pt = G.initPt(temps.map(() => x0), garden.logPost);
      let runs = K, tries = 0, swaps = 0, coldSwaps = 0, lastSwap = null, left = 0, n = 0;
      const s = {
        state: { x: pt.xs[0], lp: pt.lps[0] },
        step: () => {
          const r = G.ptStep(pt, temps, sigmas, rng, garden.logPost);
          pt = r.state; runs += K; n++;
          if (r.swap) {
            tries++;
            if (r.swap.accepted) { swaps++; if (r.swap.i === 0) coldSwaps++; lastSwap = [pt.xs[r.swap.i], pt.xs[r.swap.j]]; }
            else lastSwap = null;
          }
          if (pt.xs[0][0] < 0) left++;
          return { state: { x: pt.xs[0], lp: pt.lps[0] }, proposal: null, accepted: r.acc[0] };
        },
        overlay: () => ({
          others: {
            sleighs: pt.xs.slice(1).map((x, k) => ({ x, color: HOT[Math.min(k, HOT.length - 1)], label: `T=${temps[k + 1] < 10 ? temps[k + 1].toFixed(1) : Math.round(temps[k + 1])}` })),
            swap: lastSwap,
          },
        }),
        info: () => [
          ["temperatures", temps.map((T) => (T < 10 ? T.toFixed(1) : Math.round(T))).join(", ")],
          ["swaps accepted", tries ? `${(swaps / tries).toFixed(2)} (${coldSwaps} reached 🎅)` : "–"],
          ...(gardenKey === "islands" ? [["🎅's time in the small village", n ? `${Math.round(100 * left / n)}% (truth 30%)` : "–"]] : []),
          ["model runs", runs.toLocaleString("en-GB")],
        ],
      };
      return s;
    },
    controls(api) {
      kSlider = logSlider({ label: "Santas (K)", min: 1, max: 8, value: K, fmt: (v) => String(Math.round(v)), onchange: (v) => { K = Math.round(v); api.reset(); } });
      tSlider = logSlider({ label: "hottest T", min: 1, max: 200, value: Tmax, fmt: (v) => (v < 10 ? v.toFixed(1) : String(Math.round(v))), onchange: (v) => { Tmax = v; api.reset(); } });
      return [el("div", { class: "mcmc-controls" }, kSlider.el, tSlider.el, el("span", { class: "mcmc-hint" }, "(changing these restarts the run)"))];
    },
    presets: [
      ["Two Villages", (api) => { setK(5); setT(50); api.setGarden("islands"); }],
      ["Just Santa (K = 1)", (api) => { setK(1); if (api.garden !== G.GARDENS.islands) api.setGarden("islands"); else api.reset(); }],
      ["Not hot enough (T up to 1.5)", (api) => { setK(5); setT(1.5); if (api.garden !== G.GARDENS.islands) api.setGarden("islands"); else api.reset(); }],
      ["Rungs too far apart (K = 2)", (api) => { setK(2); setT(50); if (api.garden !== G.GARDENS.islands) api.setGarden("islands"); else api.reset(); }],
      ["Home town", (api) => { setK(5); setT(50); api.setGarden("flu"); }],
      ["The Long Lane", (api) => { setK(5); setT(50); api.setGarden("early"); }],
      ["Candy Cane Lane", (api) => { setK(5); setT(50); api.setGarden("banana"); }],
      ["The Wreath", (api) => { setK(5); setT(50); api.setGarden("donut"); }],
    ],
    hint: "🎅 = Santa in the real town (only his houses are kept). Coloured dots = warmer Santas, labelled with their temperature. Dashed line = the last swap. Click anywhere to drop all the Santas there.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
