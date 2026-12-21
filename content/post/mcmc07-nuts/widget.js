// Day 7 widget: the No-U-Turn Sampler. Each move, Santa glides forwards and
// backwards in time, doubling the glide each round, until the two ends of
// his path start heading back towards each other. The blue line is the whole
// path he explored; he then picks one point on it. No glide length to set.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

// What the scoreboard's pilot runs settle on (mean acceptance statistic 0.8).
const TUNED = { flu: 0.05, early: 0.045, banana: 0.21, donut: 0.22, islands: 0.57 };
// Start in town rather than on the cliff edge (see Day 5).
const STARTS = { flu: [1.62, 0.62], early: [1.8, 0.6], banana: [0.5, 0] };

let eps = TUNED.flu, maxDepth = 10;

function mount(root) {
  let epsSlider, depthSlider;
  const setEps = (v) => { eps = v; epsSlider.set(v); };
  const setDepth = (v) => { maxDepth = v; depthSlider.set(v); };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: THE NO-U-TURN SAMPLER",
    maxRate: 300,
    start: (garden, key) => (STARTS[key] || garden.start).slice(),
    onGarden: (api, key) => setEps(TUNED[key]),
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      let runs = 1, last = null, divergences = 0, nIt = 0, sumSteps = 0;
      const s = {
        state: G.initMala(x0, garden.lpGrad),
        step: () => {
          const r = G.nutsStep(s.state, eps, rng, garden.lpGrad, maxDepth);
          runs += 2 * r.steps; nIt++; sumSteps += r.steps;
          if (r.divergent) divergences++;
          s.state = r.state; last = r;
          return r; // "accepted" = Santa moved
        },
        overlay: () => (last ? { glide: { path: last.path, accepted: !last.divergent } } : {}),
        info: () => [
          ["steps in last glide", last ? `${last.steps} (${last.depth} doublings)` : "–"],
          ["average steps per glide", nIt ? (sumSteps / nIt).toFixed(1) : "–"],
          ["model runs + gradients", runs.toLocaleString("en-GB")],
          ["divergent glides", String(divergences)],
        ],
      };
      return s;
    },
    controls(api) {
      epsSlider = logSlider({ label: "step ε", min: 0.002, max: 2, value: eps, fmt: (v) => v.toPrecision(2), onchange: (v) => { eps = v; api.markDirty(); } });
      depthSlider = logSlider({ label: "max doublings", min: 1, max: 10, value: maxDepth, fmt: (v) => String(Math.round(v)), onchange: (v) => { maxDepth = Math.round(v); api.markDirty(); } });
      return [el("div", { class: "mcmc-controls" }, epsSlider.el, depthSlider.el, el("span", { class: "mcmc-hint" }, "(no L: the glide stops itself)"))];
    },
    presets: [
      ["Home town", (api) => { setDepth(10); api.setGarden("flu"); }],
      ["Tiny steps (ε = 0.01)", (api) => { if (api.garden !== G.GARDENS.flu) api.setGarden("flu"); setDepth(10); setEps(0.01); api.reset(); }],
      ["The Long Lane", (api) => { setDepth(10); api.setGarden("early"); }],
      ["Leash too short (2 doublings)", (api) => { if (api.garden !== G.GARDENS.early) api.setGarden("early"); setEps(TUNED.early); setDepth(2); api.reset(); }],
      ["Candy Cane Lane", (api) => { setDepth(10); api.setGarden("banana"); }],
      ["The Wreath", (api) => { setDepth(10); api.setGarden("donut"); }],
      ["Two Villages", (api) => { setDepth(10); api.setGarden("islands"); }],
    ],
    hint: "Blue line = every step Santa explored this move, forwards and backwards (dashed red = the glide blew up). He lands on one point of it. Click anywhere to drop Santa.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
