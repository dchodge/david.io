// Day 10 widget: sequential Monte Carlo with likelihood tempering. A crowd of
// Santas starts spread over the prior, on a map that is almost flat. Stage by
// stage the town comes into focus (phi rises from 0 to 1): Santas are
// weighed (dot size), the crowd is resampled (heavy Santas are copied, light
// ones dropped), and everyone takes a few random-walk hops in the sharper
// town. Each press of Step is one phase.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el } from "js/mcmc/app.js";

let N = 500, MOVES = 5, ESS = 0.5;

// Prior and likelihood on the map's grid, once per town; the tempered town
// at any phi is then prior + phi × likelihood, which costs nothing to redraw.
const cache = new Map();
function grids(garden) {
  if (!cache.has(garden)) {
    const nx = 110, ny = 80, b = garden.bounds;
    const lpr = new Float64Array(nx * ny), ll = new Float64Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = [b.b[0] + (i + 0.5) / nx * (b.b[1] - b.b[0]), b.g[0] + (j + 0.5) / ny * (b.g[1] - b.g[0])];
      lpr[j * nx + i] = garden.prior.logPdf(x); ll[j * nx + i] = garden.logLik(x);
    }
    cache.set(garden, { nx, ny, lpr, ll, b });
  }
  return cache.get(garden);
}
function tempered(garden, phi) {
  const { nx, ny, lpr, ll, b } = grids(garden);
  const z = new Float64Array(nx * ny);
  let max = -Infinity;
  for (let k = 0; k < z.length; k++) { z[k] = lpr[k] + phi * ll[k]; if (z[k] > max) max = z[k]; }
  return { nx, ny, z, max, bounds: b };
}

const PHASE = { weigh: "weighed", resample: "resampled", move: "hopping" };

function mount(root) {
  let nSlider, mSlider, eSlider, gardenKey = "flu";
  const set = (n, m, e) => { N = n; MOVES = m; ESS = e; nSlider.set(n); mSlider.set(Math.max(m, 0.5)); eSlider.set(e); };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: A TOWN COMING INTO FOCUS",
    maxRate: 40,
    trail: false, berries: false, bee: false,
    onGarden: (api, key) => { gardenKey = key; },
    makeSampler(garden) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      const s = G.smcInit(garden, N, rng, { ess: ESS, moves: MOVES });
      let heat = tempered(garden, 0), heatPhi = 0, last = "start", lastEss = N;
      const mean = () => G.smcMoments(s).mean;
      const small = () => { let w = 0, t = 0; s.xs.forEach((x, i) => { t += s.w[i]; if (x[0] < 0) w += s.w[i]; }); return w / t; };
      return {
        state: { x: mean(), lp: 0 },
        step: () => {
          const r = G.smcPhase(s, rng);
          last = r.phase;
          if (r.phase === "weigh") lastEss = s.history[s.history.length - 1].ess;
          if (r.phase === "resample") lastEss = N;
          if (s.phi !== heatPhi) { heat = tempered(garden, s.phi); heatPhi = s.phi; }
          return { state: { x: mean(), lp: 0 }, proposal: null, accepted: r.phase === "move" ? r.acc > 0.2 : true };
        },
        overlay: () => ({
          cloud: { xs: s.xs, ws: s.w },
          heat,
          curves: Array.from({ length: 25 }, (_, i) => s.xs[Math.floor(i * s.N / 25)]),
        }),
        ess: () => ["crowd's effective size", `${Math.round(lastEss)} of ${N}`],
        info: () => [
          ["stage", `${s.stage}${s.done ? " (done)" : ""}: just ${PHASE[last] || "started"}`],
          ["focus φ", s.phi === 0 ? "0 (prior)" : s.phi >= 1 ? "1 (the real town)" : s.phi.toPrecision(2)],
          ["different houses after resampling", s.unique ? `${s.unique} of ${N}` : "–"],
          ["hop acceptance", s.acc == null ? "–" : s.acc.toFixed(2)],
          ...(gardenKey === "islands" ? [["weight in the small village", `${Math.round(100 * small())}% (truth 30%)`]] : []),
          ["log evidence, log p(y)", s.phi >= 1 ? s.logZ.toFixed(2) : `${s.logZ.toFixed(2)} so far`],
          ["model runs", s.evals.toLocaleString("en-GB")],
        ],
      };
    },
    controls(api) {
      nSlider = logSlider({ label: "Santas (N)", min: 50, max: 2000, value: N, fmt: (v) => String(Math.round(v)), onchange: (v) => { N = Math.round(v); api.reset(); } });
      mSlider = logSlider({ label: "hops per stage", min: 0.5, max: 30, value: MOVES, fmt: (v) => String(v < 1 ? 0 : Math.round(v)), onchange: (v) => { MOVES = v < 1 ? 0 : Math.round(v); api.reset(); } });
      eSlider = logSlider({ label: "ESS target", min: 0.05, max: 0.95, value: ESS, fmt: (v) => `${Math.round(100 * v)}%`, onchange: (v) => { ESS = v; api.reset(); } });
      return [el("div", { class: "mcmc-controls" }, nSlider.el, mSlider.el, eSlider.el, el("span", { class: "mcmc-hint" }, "(changing these restarts the run)"))];
    },
    presets: [
      ["Two Villages", (api) => { set(500, 5, 0.5); api.setGarden("islands"); }],
      ["Home town", (api) => { set(500, 5, 0.5); api.setGarden("flu"); }],
      ["No hops", (api) => { set(500, 0, 0.5); api.setGarden("flu"); }],
      ["Too few Santas (N = 50)", (api) => { set(50, 5, 0.5); api.setGarden("islands"); }],
      ["Big steps (ESS 5%)", (api) => { set(500, 5, 0.05); api.setGarden("flu"); }],
      ["The Long Lane", (api) => { set(500, 5, 0.5); api.setGarden("early"); }],
      ["Candy Cane Lane", (api) => { set(500, 5, 0.5); api.setGarden("banana"); }],
      ["The Wreath", (api) => { set(500, 5, 0.5); api.setGarden("donut"); }],
    ],
    hint: "Each red dot is a Santa; its size is his weight. The map shows the town at the current focus φ: flat at first (the prior), sharpening to the real town at φ = 1. Each step is one phase: weigh, resample, or one round of hops. Traces: the crowd's average house. Click anywhere to start again.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
