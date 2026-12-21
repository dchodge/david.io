// Day 9 widget: the affine-invariant ensemble sampler (stretch move). A flock
// of Santas flies at once. One at a time, in turn, a Santa (🎅) picks a
// partner from the flock and proposes a house on the straight line through
// the two of them, stretched or squashed by a random factor z. The flock's
// own spread sets the step size, so there's nothing to tune.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

const FLOCK = "#3f6e94";
let W = 16, A = 2, layout = "ball";

// Where the flock starts: a small ball around x0 (as emcee users usually
// do), or, for the "on a line" preset, strung out along one street.
function startFlock(garden, x0, rng) {
  const b = garden.bounds, wx = b.b[1] - b.b[0], wy = b.g[1] - b.g[0];
  return Array.from({ length: W }, (_, k) => layout === "line"
    ? [b.b[0] + wx * (0.1 + 0.8 * k / Math.max(W - 1, 1)), x0[1]]
    : [x0[0] + 0.02 * wx * rng.norm(), x0[1] + 0.02 * wy * rng.norm()]);
}

function mount(root) {
  let wSlider, aSlider, gardenKey = "flu";
  const setW = (v) => { W = v; wSlider.set(v); };
  const setA = (v) => { A = v; aSlider.set(v); };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: A FLOCK OF SANTAS",
    maxRate: 3000,
    trail: false,
    // Two Villages: drop the flock on the frozen lake, halfway between.
    start: (garden, key) => (key === "islands" ? [0, 0] : garden.start).slice(),
    onGarden: (api, key) => { gardenKey = key; layout = "ball"; },
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      const ens = G.initEnsemble(startFlock(garden, x0, rng), garden.logPost);
      let k = -1, last = null, runs = W;
      const small = () => ens.xs.filter((x) => x[0] < 0).length;
      return {
        state: { x: ens.xs[0], lp: ens.lps[0] },
        step: () => {
          k = (k + 1) % W;
          last = G.stretchStep(ens, k, A, rng, garden.logPost);
          runs++;
          return { state: { x: ens.xs[k], lp: ens.lps[k] }, proposal: last.proposal, accepted: last.accepted };
        },
        overlay: () => ({
          others: { sleighs: ens.xs.map((x) => ({ x, color: FLOCK })).filter((_, i) => i !== k) },
          glide: last ? { path: [last.partner, last.old, last.proposal], accepted: last.accepted } : null,
        }),
        info: () => [
          ["flock size (W)", String(W)],
          ["last stretch z", last ? last.z.toFixed(2) : "–"],
          ...(gardenKey === "islands" ? [["walkers in the small village", `${small()} of ${W} (${Math.round(100 * small() / W)}%; truth 30%)`]] : []),
          ["model runs", runs.toLocaleString("en-GB")],
        ],
      };
    },
    controls(api) {
      wSlider = logSlider({ label: "walkers (W)", min: 3, max: 64, value: W, fmt: (v) => String(Math.round(v)), onchange: (v) => { W = Math.round(v); api.reset(); } });
      aSlider = logSlider({ label: "stretch a", min: 1.1, max: 10, value: A, fmt: (v) => v.toFixed(1), onchange: (v) => { A = v; } });
      return [el("div", { class: "mcmc-controls" }, wSlider.el, aSlider.el, el("span", { class: "mcmc-hint" }, "(changing W restarts the run)"))];
    },
    presets: [
      ["Home town", (api) => { setW(16); setA(2); api.setGarden("flu"); }],
      ["The Long Lane", (api) => { setW(16); setA(2); api.setGarden("early"); }],
      ["Two Villages", (api) => { setW(16); setA(2); api.setGarden("islands"); }],
      ["Flock on a line", (api) => { setW(16); setA(2); api.setGarden("flu"); layout = "line"; api.reset(); }],
      ["Too few walkers (W = 3)", (api) => { setW(3); setA(2); api.setGarden("banana"); }],
      ["Candy Cane Lane", (api) => { setW(16); setA(2); api.setGarden("banana"); }],
      ["The Wreath", (api) => { setW(16); setA(2); api.setGarden("donut"); }],
    ],
    hint: "Blue dots = the flock. 🎅 = the Santa whose turn it is; the line runs from his partner, through where he was, to the house he tried (solid blue = moved there, dashed red = stayed put). Red dots = every house any Santa has been to; the traces take each Santa's turn in order. Click anywhere to drop the flock there, in a small ball.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
