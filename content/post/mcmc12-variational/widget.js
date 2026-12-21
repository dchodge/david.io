// Day 12 widget: variational inference. Santa visits no houses. He lays a
// stretchy oval (a Gaussian, on the log scale for β and γ) over the map and
// pulls it, step by noisy step, into the shape that best fits the town.
// Red dots: 300 draws from the current oval (the same random numbers every
// frame, so the cloud stretches and slides with the oval). Lines: its 1- and
// 2-sd contours.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, el, button } from "js/mcmc/app.js";

let FULL = true, LR = 0.05, S = 1;
const base = (() => { const r = G.makeRng(12); return Array.from({ length: 300 }, () => [r.norm(), r.norm()]); })();
const ring = (rad) => Array.from({ length: 72 }, (_, k) => [rad * Math.cos(k * Math.PI / 36), rad * Math.sin(k * Math.PI / 36)]);
const RINGS = [ring(1), ring(2)];

function mount(root) {
  let lrSlider, sSlider, rankBtns;
  const sync = () => { lrSlider.set(LR); sSlider.set(S); rankBtns.full.classList.toggle("primary", FULL); rankBtns.mf.classList.toggle("primary", !FULL); };
  const set = (o, api, town) => { ({ FULL = true, LR = 0.05, S = 1 } = o); sync(); api.setGarden(town); };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: NO VISITS, JUST AN OVAL",
    maxRate: 300,
    trail: false, berries: false, bee: false,
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0), chk = G.makeRng(5);
      if (garden.positive) x0 = x0.map((v) => Math.max(v, 0.02)); // the oval lives on the log scale
      const s = G.viInit(garden, x0, { fullRank: FULL, S, lr: LR });
      let khat = null, kAt = -1, sds = null, checkRuns = 0;
      const centre = () => G.viPoint(s, [0, 0]);
      const check = () => {
        if (s.t === kAt) return;
        const d = G.viDraws(s, 2000, chk); checkRuns += 2000;
        khat = G.paretoK(d.logw); kAt = s.t;
        sds = [0, 1].map((k) => { const v = d.xs.map((p) => p[k]), m = G.mean(v); return Math.sqrt(G.mean(v.map((u) => (u - m) ** 2))); });
      };
      return {
        state: { x: centre(), lp: 0 },
        step() {
          G.viStep(s, rng);
          if (s.t % 250 === 0) check();
          return { state: { x: centre(), lp: 0 }, proposal: null, accepted: true };
        },
        overlay: () => ({
          cloud: { xs: base.map((e) => G.viPoint(s, e)), ws: base.map(() => 1 / base.length) },
          loops: RINGS.map((r) => r.map((e) => G.viPoint(s, e))),
          curves: base.slice(0, 25).map((e) => G.viPoint(s, e)),
        }),
        ess: () => ["ELBO (average of last 100 steps)", s.elbo.length ? G.mean(s.elbo.slice(-100)).toFixed(2) : "–"],
        info: () => [
          ["oval", `${FULL ? "full-rank (can tilt)" : "mean-field (no tilt)"}, ${garden.positive ? "log-normal on the map" : "Gaussian"}`],
          ["step", String(s.t)],
          ["oval's spread (sd)", sds ? `${garden.short[0]} ${sds[0].toPrecision(2)}, ${garden.short[1]} ${sds[1].toPrecision(2)}` : "(every 250 steps)"],
          ["Pareto k̂ (Rudolph check, 2,000 draws)", khat == null ? "(every 250 steps)" : `${khat.toFixed(2)} ${khat < 0.7 ? "✓" : "🔴"}`],
          ["model runs (fitting)", s.evals.toLocaleString("en-GB")],
          ["model runs (checking)", checkRuns.toLocaleString("en-GB")],
        ],
      };
    },
    controls(api) {
      rankBtns = {
        full: button("full-rank", () => { FULL = true; sync(); api.reset(); }),
        mf: button("mean-field", () => { FULL = false; sync(); api.reset(); }),
      };
      lrSlider = logSlider({ label: "step size (Adam)", min: 0.005, max: 0.5, value: LR, fmt: (v) => v.toPrecision(2), onchange: (v) => { LR = v; api.reset(); } });
      sSlider = logSlider({ label: "draws per step (S)", min: 1, max: 50, value: S, fmt: (v) => String(Math.round(v)), onchange: (v) => { S = Math.round(v); api.reset(); } });
      return [
        el("div", { class: "mcmc-controls" }, el("span", {}, "Oval:"), rankBtns.full, rankBtns.mf),
        el("div", { class: "mcmc-controls" }, lrSlider.el, sSlider.el, el("span", { class: "mcmc-hint" }, "(changing these restarts the fit)")),
      ];
    },
    presets: [
      ["Home town", (api) => set({}, api, "flu")],
      ["The Long Lane", (api) => set({}, api, "early")],
      ["Long Lane, mean-field", (api) => set({ FULL: false }, api, "early")],
      ["Two Villages", (api) => set({}, api, "islands")],
      ["The Wreath", (api) => set({}, api, "donut")],
      ["Candy Cane Lane", (api) => set({}, api, "banana")],
      ["Too big a step (0.5)", (api) => set({ LR: 0.5 }, api, "flu")],
      ["Smoother steps (S = 20)", (api) => set({ S: 20 }, api, "early")],
    ],
    hint: "Red dots: 300 draws from Santa's oval; solid and dashed lines: its 1- and 2-sd contours. Each step draws S points from the oval, asks the town which way is uphill at each, and nudges the oval's centre, width and tilt. Traces: the oval's centre. Click the map to start the oval somewhere else.",
  });
  sync();
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
