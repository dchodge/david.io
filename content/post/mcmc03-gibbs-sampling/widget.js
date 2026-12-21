// Day 3 widget: Gibbs sampling. Santa alternates between flying east–west
// (beta changes, gamma fixed) and north–south (gamma changes, beta fixed).
// The elves knock on K doors along the street and send him to a house drawn
// from exactly that profile, so nothing is ever rejected.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

let K = 80; // doors knocked per street

function mount(root) {
  let doors;
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: GIBBS SAMPLING",
    maxRate: 400, // every move costs K model runs
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      let k = 0, evals = 0, street = null;
      const s = {
        state: { x: x0, lp: garden.logPost(x0) },
        step: () => {
          const r = G.gibbsStep(s.state, k, rng, garden.logPost, garden.bounds, Math.round(K));
          street = r.street; evals += r.evals; k = 1 - k;
          return r;
        },
        overlay: () => ({ street }),
        info: () => [
          ["next street", k === 0 ? `east–west (${garden.short[0]} moves)` : `north–south (${garden.short[1]} moves)`],
          ["doors knocked (model runs)", evals.toLocaleString("en-GB")],
        ],
      };
      return s;
    },
    controls() {
      doors = logSlider({ label: "doors per street K", min: 5, max: 300, value: K, fmt: (v) => String(Math.round(v)), onchange: (v) => { K = v; } });
      return [el("div", { class: "mcmc-controls" }, doors.el, el("span", { class: "mcmc-hint" }, "(fewer doors = cheaper, but a blurrier picture of the street)"))];
    },
    presets: [
      ["Home town", (api) => api.setGarden("flu")],
      ["The Long Lane", (api) => api.setGarden("early")],
      ["The Wreath", (api) => api.setGarden("donut")],
      ["Two Villages", (api) => api.setGarden("islands")],
      ["Lazy elves (K = 6)", (api) => { K = 6; doors.set(6); api.reset(); }],
    ],
    hint: "Gold profile = what the elves found along the current street (the conditional distribution). Santa lands somewhere under it, never rejected. Click anywhere to drop Santa. Red dots = every house visited.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
