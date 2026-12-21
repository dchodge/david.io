// Day 5 widget: MALA. Before each hop Santa feels which way is uphill (the
// gradient) and leans that way: the gold arrow. His hop lands somewhere in
// the dashed circle around the arrow's tip, and then he checks his list,
// with a correction for the hop being lopsided.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, button, el } from "js/mcmc/app.js";

// A sensible step for each town (what the scoreboard's pilot runs settle on).
const TUNED = { flu: 0.062, early: 0.075, banana: 0.35, donut: 0.28, islands: 0.7 };
// Start in town rather than on the cliff edge (see the "cliff edge" preset).
const STARTS = { flu: [1.62, 0.62], early: [1.8, 0.6], banana: [0.5, 0] };
const CLIFF = [1.42, 0.74];

let eps = TUNED.flu;
let drift = true;

function mount(root) {
  let epsSlider, battBtn;
  const setEps = (v) => { eps = v; epsSlider.set(v); };
  const setDrift = (on, api) => {
    drift = on;
    battBtn.textContent = on ? "Batteries: IN" : "Batteries: OUT";
    battBtn.classList.toggle("is-on", on);
    api.markDirty();
  };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: MALA (LANGEVIN)",
    maxRate: 1500,
    start: (garden, key) => (STARTS[key] || garden.start).slice(),
    onGarden: (api, key) => setEps(TUNED[key]),
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      let runs = 1;
      const s = {
        state: G.initMala(x0, garden.lpGrad),
        step: () => { runs += 2; return G.malaStep(s.state, eps, rng, garden.lpGrad, drift); },
        overlay: () => {
          const mu = G.malaDrift(s.state.x, s.state.g, eps, drift);
          return { arrow: { from: s.state.x, to: mu }, ellipse: { center: mu, cov: [[eps * eps, 0], [0, eps * eps]] } };
        },
        info: () => {
          const g = s.state.g, h = drift ? eps * eps / 2 : 0;
          return [
            ["slope here |∇ log π|", Math.hypot(g[0], g[1]).toPrecision(3)],
            ["lean (ε²/2)·|∇|", (h * Math.hypot(g[0], g[1])).toPrecision(2)],
            ["model runs + gradients", runs.toLocaleString("en-GB")],
          ];
        },
      };
      return s;
    },
    controls(api) {
      epsSlider = logSlider({ label: "step ε", min: 0.002, max: 2, value: eps, fmt: (v) => v.toPrecision(2), onchange: (v) => { eps = v; api.markDirty(); } });
      battBtn = button("Batteries: IN", () => setDrift(!drift, api), "is-on");
      return [el("div", { class: "mcmc-controls" }, epsSlider.el, battBtn, el("span", { class: "mcmc-hint" }, "(batteries out = no lean: Day 1's Santa with the same ε)"))];
    },
    presets: [
      ["Home town", (api) => { setDrift(true, api); api.setGarden("flu"); }],
      ["Batteries out", (api) => { setDrift(false, api); api.reset(); }],
      ["Leaning too hard (ε = 0.1)", (api) => { setDrift(true, api); if (api.garden !== G.GARDENS.flu) api.setGarden("flu"); setEps(0.1); api.reset([1.73, 0.54]); }],
      ["Start on the cliff edge", (api) => { setDrift(true, api); if (api.garden !== G.GARDENS.flu) api.setGarden("flu"); setEps(TUNED.flu); api.reset(CLIFF); }],
      ["The Long Lane", (api) => { setDrift(true, api); api.setGarden("early"); }],
      ["Candy Cane Lane", (api) => { setDrift(true, api); api.setGarden("banana"); }],
      ["Two Villages", (api) => { setDrift(true, api); api.setGarden("islands"); }],
    ],
    hint: "Gold arrow = which way Santa leans (the gradient, scaled by ε²/2). Dashed circle = where his next hop could land. Filled dot = accepted, red cross = rejected (shown at slow speeds). Click anywhere to drop Santa.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
