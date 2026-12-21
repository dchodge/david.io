// Day 4 widget: slice sampling. Like Gibbs, Santa moves one street at a time,
// but nobody surveys the street. He picks a random height y under his own
// house, steps an interval out until both ends are below y, then picks houses
// at random inside it, shrinking it after every miss, until one is above y.
// The gold profile is drawn for illustration only: Santa never sees it, and
// it isn't counted in the model runs.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

let W = 1; // the width of the first interval, and of each step out

function profile(garden, x, k, K = 90) {
  const [lo, hi] = k === 0 ? garden.bounds.b : garden.bounds.g;
  const h = (hi - lo) / K, lps = new Float64Array(K);
  let max = -Infinity;
  for (let i = 0; i < K; i++) {
    const y = x.slice(); y[k] = lo + (i + 0.5) * h;
    lps[i] = garden.logPost(y);
    if (lps[i] > max) max = lps[i];
  }
  const p = new Float64Array(K);
  for (let i = 0; i < K; i++) p[i] = Math.exp(lps[i] - max);
  return { lo, hi, p, max };
}

function mount(root) {
  let width;
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: SLICE SAMPLING",
    maxRate: 1500,
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      let k = 0, evals = 0, moves = 0, last = null, overlay = null, from = null;
      const s = {
        state: { x: x0, lp: garden.logPost(x0) },
        step: () => {
          from = s.state.x;
          const r = G.sliceStep(s.state, k, rng, garden.logPost, W);
          last = r.slice; overlay = null; evals += r.evals; moves++; k = 1 - k;
          return r;
        },
        overlay: () => {
          if (!last) return {};
          if (!overlay) {
            const pr = profile(garden, from, last.axis);
            overlay = { slice: { ...pr, axis: last.axis, at: last.at, level: Math.min(1, Math.exp(last.logy - pr.max)), out: last.out, misses: last.misses } };
          }
          return overlay;
        },
        info: () => [
          ["next street", k === 0 ? `east–west (${garden.short[0]} moves)` : `north–south (${garden.short[1]} moves)`],
          ["model runs", evals.toLocaleString("en-GB")],
          ["runs per move (avg)", moves ? (evals / moves).toFixed(1) : "–"],
          ["last move: steps out", last ? String(Math.round((last.start[0] - last.out[0] + last.out[1] - last.start[1]) / W)) : "–"],
          ["last move: misses", last ? String(last.misses.length) : "–"],
        ],
      };
      return s;
    },
    controls() {
      width = logSlider({ label: "width w", min: 0.001, max: 100, value: W, fmt: (v) => (v < 0.1 ? v.toFixed(3) : v < 10 ? v.toFixed(2) : v.toFixed(0)), onchange: (v) => { W = v; } });
      return [el("div", { class: "mcmc-controls" }, width.el, el("span", { class: "mcmc-hint" }, "(only changes the cost, never the answer: try something silly)"))];
    },
    presets: [
      ["Home town", (api) => { W = 1; width.set(1); api.setGarden("flu"); }],
      ["Way too small (w = 0.002)", (api) => { W = 0.002; width.set(0.002); api.reset(); }],
      ["Way too big (w = 50)", (api) => { W = 50; width.set(50); api.reset(); }],
      ["The Long Lane", (api) => { W = 1; width.set(1); api.setGarden("early"); }],
      ["Candy Cane Lane", (api) => { W = 1; width.set(1); api.setGarden("banana"); }],
      ["The Wreath, wide w", (api) => { W = 10; width.set(10); api.setGarden("donut"); }],
      ["Two Villages", (api) => { W = 1; width.set(1); api.setGarden("islands"); }],
    ],
    hint: "Gold line = the random height y; gold profile = the posterior along this street (shown for you, not for Santa). Blue bar = the stepped-out interval. Red ✗ = houses tried and found below y. Click anywhere to drop Santa.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
