// Day 6 widget: Hamiltonian Monte Carlo. Santa's sleigh gets a random push
// and glides over the town for L leapfrog steps of size ε, sped up downhill
// (towards the good children) and slowed uphill. The blue line is the glide;
// at its end Santa checks his list, which only cares how well the glide
// conserved energy. A dashed red glide was refused.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

// What the scoreboard's pilot runs settle on in each town: step size and
// glide length. (Two Villages gets a longer glide than its pilot picked, to
// give Santa a sporting chance of crossing the lake.)
const TUNED = {
  flu: [0.058, 2], early: [0.05, 16], banana: [0.26, 5], donut: [0.26, 20], islands: [0.72, 10],
};
// Start in town rather than on the cliff edge (see Day 5).
const STARTS = { flu: [1.62, 0.62], early: [1.8, 0.6], banana: [0.5, 0] };

let [eps, L] = TUNED.flu;

function mount(root) {
  let epsSlider, lSlider;
  const home = (api) => { if (api.garden !== G.GARDENS.flu) api.setGarden("flu"); setEps(TUNED.flu[0]); setL(TUNED.flu[1]); };
  const setEps = (v) => { eps = v; epsSlider.set(v); };
  const setL = (v) => { L = v; lSlider.set(v); };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: HAMILTONIAN MONTE CARLO",
    maxRate: 300,
    start: (garden, key) => (STARTS[key] || garden.start).slice(),
    onGarden: (api, key) => { setEps(TUNED[key][0]); setL(TUNED[key][1]); },
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      let runs = 1, lastStep = null, divergences = 0;
      const s = {
        state: G.initMala(x0, garden.lpGrad),
        step: () => {
          const e = eps * (1 + 0.2 * (2 * rng.unif() - 1));
          const r = G.hmcStep(s.state, e, L, rng, garden.lpGrad);
          runs += r.path.length; // one gradient per leapfrog step + one model run
          if (r.diverged || r.energyError > 1000) divergences++;
          s.state = r.state; lastStep = r;
          return r;
        },
        overlay: () => lastStep ? { glide: { path: lastStep.path, accepted: lastStep.accepted } } : {},
        info: () => [
          ["energy error |ΔH| (last glide)", lastStep ? (Number.isFinite(lastStep.energyError) ? Math.abs(lastStep.energyError).toPrecision(2) : "∞ (crashed)") : "–"],
          ["glide length ε × L", (eps * L).toPrecision(2)],
          ["model runs + gradients", runs.toLocaleString("en-GB")],
          ["divergent glides", String(divergences)],
        ],
      };
      return s;
    },
    controls(api) {
      epsSlider = logSlider({ label: "step ε", min: 0.002, max: 2, value: eps, fmt: (v) => v.toPrecision(2), onchange: (v) => { eps = v; api.markDirty(); } });
      lSlider = logSlider({ label: "steps L", min: 1, max: 200, value: L, fmt: (v) => String(Math.round(v)), onchange: (v) => { L = Math.round(v); api.markDirty(); } });
      return [el("div", { class: "mcmc-controls" }, epsSlider.el, lSlider.el, el("span", { class: "mcmc-hint" }, "(L = 1 is yesterday's Santa)"))];
    },
    presets: [
      ["Home town", (api) => api.setGarden("flu")],
      ["A longer glide (ε = 0.02, L = 7)", (api) => { home(api); setEps(0.02); setL(7); api.reset(); }],
      ["One step (L = 1)", (api) => { home(api); setL(1); api.reset(); }],
      ["Gliding too long (L = 120)", (api) => { home(api); setL(120); api.reset(); }],
      ["Too big a step (ε = 0.09)", (api) => { home(api); setEps(0.09); setL(20); api.reset([1.73, 0.54]); }],
      ["The Long Lane", (api) => api.setGarden("early")],
      ["Candy Cane Lane", (api) => api.setGarden("banana")],
      ["The Wreath", (api) => api.setGarden("donut")],
      ["Two Villages", (api) => api.setGarden("islands")],
    ],
    hint: "Blue line = the last glide, one dot per leapfrog step (dashed red = refused at the list check). Click anywhere to drop Santa.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
