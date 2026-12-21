// Day 11 widget: pseudo-marginal MCMC (and ABC). Santa can't read the list:
// in the two dice towns (the stochastic SIR model) every look-up is a
// particle filter, P simulated outbreaks run side by side; in the toy towns
// it's the true list value times random noise (sd 3/√P on the log scale,
// about what P simulations give in the home town). Santa keeps the estimate
// at his own house until he moves. Or he plays ABC: simulate a whole fake
// data set and accept only if it's within ε of the real one.
import * as G from "js/mcmc/garden.js";
import { DICE_GRIDS } from "js/mcmc/day11_grids.js";
import { samplerApp, logSlider, el, button } from "js/mcmc/app.js";

let P = 30, EPS = 60, MODE = "pf", REFRESH = false, STEP = 1;

const asGrid = (d) => () => {
  const z = Float64Array.from(d.z);
  return { nx: d.nx, ny: d.ny, z, max: 0, bounds: d.bounds };
};
const SIR_LABELS = ["β (transmission rate)", "γ (recovery rate)"];
const GARDENS = {
  flu: { name: "Home town, with dice (stochastic SIR)", dice: true, nDays: 14, bounds: DICE_GRIDS.flu.bounds, heatGrid: asGrid(DICE_GRIDS.flu), labels: SIR_LABELS, short: ["β", "γ"], start: [1.5, 0.66], curve: true, sigma: [0.16, 0.04] },
  early: { name: "The Long Lane, with dice (first 5 days)", dice: true, nDays: G.EARLY_DAYS, bounds: DICE_GRIDS.early.bounds, heatGrid: asGrid(DICE_GRIDS.early), labels: SIR_LABELS, short: ["β", "γ"], start: [3.0, 0.2], curve: true, sigma: [0.35, 0.25] },
  banana: { ...G.GARDENS.banana, name: "Candy Cane Lane (noisy list)", sigma: [1.0, 1.0] },
  donut: { ...G.GARDENS.donut, name: "The Wreath (noisy list)", sigma: [0.6, 0.6] },
  islands: { ...G.GARDENS.islands, name: "Two Villages (noisy list)", sigma: [0.8, 0.8] },
};

function mount(root) {
  let pSlider, eSlider, sSlider, modeBtns, refreshBox, current;
  const sync = () => {
    pSlider.set(P); eSlider.set(EPS); sSlider.set(STEP); refreshBox.checked = REFRESH;
    modeBtns.pf.classList.toggle("primary", MODE === "pf"); modeBtns.abc.classList.toggle("primary", MODE === "abc");
  };
  const set = (o, api, town) => { ({ P = 30, EPS = 60, MODE = "pf", REFRESH = false, STEP = 1 } = o); sync(); api.setGarden(town); };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: NO LIST, ONLY DICE",
    gardens: GARDENS,
    maxRate: 400,
    // ABC can wait a long time for its first acceptance far out of town, so it starts in the middle
    start: (garden) => (MODE === "abc" && garden.dice ? (garden.nDays === 14 ? [1.9, 0.52] : [1.6, 0.4]) : garden.start),
    onGarden: (api, key) => { current = key; },
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      const abc = MODE === "abc" && garden.dice;
      const noise = garden.dice ? 0 : 3 / Math.sqrt(P);
      let sims = 0, lastPaths = [], lastFake = null, paths = [], fake = null, stuck = 0, maxStuck = 0, abcClose = 0, abcTries = 0;
      // one look-up of the list, by dice; remembers what it simulated
      const estimate = (x, r) => {
        if (garden.dice) {
          const lp = G.logPrior(x[0], x[1]);
          if (lp === -Infinity) return lp;
          if (abc) {
            sims++; abcTries++;
            lastFake = G.fakeData(x[0], x[1], r, garden.nDays);
            const ok = G.abcDistance(lastFake) <= EPS;
            if (ok) abcClose++;
            return ok ? lp : -Infinity;
          }
          sims += P;
          const out = G.pfLogLik(x[0], x[1], P, r, garden.nDays, 6);
          lastPaths = out.paths;
          return lp + out.ll;
        }
        sims += P;
        return G.noisyLogPost(garden.logPost, noise)(x, r);
      };
      // start: keep rolling until the start house gets a usable estimate
      let lp = estimate(x0, rng), tries = 0;
      while (lp === -Infinity && tries++ < (abc ? 3000 : 50)) lp = estimate(x0, rng);
      paths = lastPaths; fake = lastFake;
      const sigma = garden.sigma.map((s) => s * STEP);
      return {
        state: { x: x0, lp },
        step() {
          const cur = this.state;
          const r = G.pmStep(cur, sigma, rng, estimate, REFRESH);
          if (r.accepted) { paths = lastPaths; fake = lastFake; stuck = 0; } else { stuck++; maxStuck = Math.max(maxStuck, stuck); }
          return r;
        },
        overlay: () => garden.curve ? (abc ? { curves: [], sims: fake ? [[1, ...fake]] : [] } : { curves: [], sims: paths }) : {},
        info: () => [
          ["the list", garden.dice ? (abc ? `ABC: one fake outbreak, accept if within ε = ${Math.round(EPS)} boys` : `particle filter, P = ${P} simulations`) : `true value × noise (log-sd ${noise.toFixed(2)}, like P = ${P})`],
          ...(REFRESH ? [["current house's estimate", "re-rolled every step (wrong!)"]] : []),
          ...(abc ? [["fake outbreaks within ε", abcTries ? `${(100 * abcClose / abcTries).toFixed(1)}%` : "–"]] : []),
          ["stuck for", `${stuck} steps (longest ${maxStuck})`],
          ["simulations used", sims.toLocaleString("en-GB")],
        ],
      };
    },
    controls(api) {
      const restart = () => api.reset();
      modeBtns = {
        pf: button("particle filter", () => { MODE = "pf"; sync(); restart(); }),
        abc: button("ABC", () => { MODE = "abc"; sync(); restart(); }),
      };
      pSlider = logSlider({ label: "simulations per look-up (P)", min: 1, max: 300, value: P, fmt: (v) => String(Math.round(v)), onchange: (v) => { P = Math.round(v); restart(); } });
      eSlider = logSlider({ label: "ABC tolerance ε (boys)", min: 25, max: 200, value: EPS, fmt: (v) => String(Math.round(v)), onchange: (v) => { EPS = v; restart(); } });
      sSlider = logSlider({ label: "step size ×", min: 0.1, max: 5, value: STEP, fmt: (v) => v.toFixed(2), onchange: (v) => { STEP = v; restart(); } });
      refreshBox = el("input", { type: "checkbox" });
      refreshBox.addEventListener("change", () => { REFRESH = refreshBox.checked; restart(); });
      return [
        el("div", { class: "mcmc-controls" }, el("span", {}, "List:"), modeBtns.pf, modeBtns.abc, el("span", { class: "mcmc-hint" }, "(ABC: dice towns only)")),
        el("div", { class: "mcmc-controls" }, pSlider.el, eSlider.el, sSlider.el),
        el("div", { class: "mcmc-controls" }, el("label", { class: "mcmc-slider" }, refreshBox, el("span", {}, "re-roll the estimate at Santa's own house every step (the tempting mistake)"))),
      ];
    },
    presets: [
      ["Home town, P = 30", (api) => set({ P: 30 }, api, "flu")],
      ["Too few dice (P = 3)", (api) => set({ P: 3 }, api, "flu")],
      ["Re-rolling (wrong!)", (api) => set({ P: 10, REFRESH: true }, api, "flu")],
      ["ABC, loose (ε = 100)", (api) => set({ MODE: "abc", EPS: 100 }, api, "flu")],
      ["ABC, strict (ε = 40)", (api) => set({ MODE: "abc", EPS: 40 }, api, "flu")],
      ["The Long Lane, with dice", (api) => set({ P: 30 }, api, "early")],
      ["Two Villages, noisy list", (api) => set({ P: 10 }, api, "islands")],
      ["The Wreath, very noisy (P = 2)", (api) => set({ P: 2 }, api, "donut")],
    ],
    hint: "The map for the dice towns was made in advance with a particle filter at every point; Santa can't see it. Red dots: houses visited. Right: gold lines are outbreaks simulated at Santa's house (the particle filter's survivors, or ABC's fake data); red is the average outbreak there; circles are the real data. Click the map to drop Santa somewhere new.",
  });
  sync();
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
