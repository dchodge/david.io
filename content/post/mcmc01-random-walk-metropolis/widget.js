// Day 1 widget: random-walk Metropolis in any garden.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

// One step size per garden, in that garden's units ("about right" for each).
const ABOUT_RIGHT = { flu: 0.07, early: 0.12, banana: 0.6, donut: 0.35, islands: 0.6 };
let sigma = ABOUT_RIGHT.flu;

function mount(root) {
  let sig;
  const app = samplerApp(root, {
    title: "🎅 SANTA'S MAP: RANDOM-WALK METROPOLIS",
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      const s = {
        state: { x: x0, lp: garden.logPost(x0) },
        step: () => G.rwmStep(s.state, sigma, rng, garden.logPost),
        info: () => [["step size σ", sigma.toFixed(3)]],
      };
      return s;
    },
    controls(api) {
      sig = logSlider({ label: "step size σ", min: 0.002, max: 3, value: sigma, fmt: (v) => v.toFixed(3), onchange: (v) => { sigma = v; api.markDirty(); } });
      return [el("div", { class: "mcmc-controls" }, sig.el)];
    },
    onGarden(api, k) { sigma = ABOUT_RIGHT[k]; if (sig) sig.set(sigma); },
    presets: [
      ["Tiny hops", (api) => { sigma = ABOUT_RIGHT[keyOf(api)] / 18; sig.set(sigma); api.reset(); }],
      ["About right", (api) => { sigma = ABOUT_RIGHT[keyOf(api)]; sig.set(sigma); api.reset(); }],
      ["Giant leaps", (api) => { sigma = ABOUT_RIGHT[keyOf(api)] * 12; sig.set(sigma); api.reset(); }],
    ],
  });
  return app;
}

const keyOf = (api) => Object.keys(G.GARDENS).find((k) => G.GARDENS[k] === api.garden);

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
