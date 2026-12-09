// Day 2 widget: adaptive Metropolis. The gold ellipse is the proposal the bee
// is currently using; watch it learn the shape of the patch.
import * as G from "js/mcmc/garden.js";
import { samplerApp, logSlider, button, el } from "js/mcmc/app.js";

let sigma0 = 1;      // deliberately lazy starting step size
let adapt = true;

function mount(root) {
  let sig, adaptBtn;
  const setAdapt = (on, api) => {
    adapt = on;
    adaptBtn.textContent = on ? "Adaptation: ON" : "Adaptation: OFF";
    adaptBtn.classList.toggle("is-on", on);
    if (api.sampler) api.sampler.ad.adapt = on;
    api.markDirty();
  };
  samplerApp(root, {
    title: "🎅 SANTA'S MAP: ADAPTIVE METROPOLIS",
    makeSampler(garden, x0) {
      const rng = G.makeRng((Date.now() % 1e9) | 0);
      const ad = G.makeAdapt(x0, sigma0, { adapt });
      const s = {
        ad,
        state: { x: x0, lp: garden.logPost(x0) },
        step: () => G.amStep(s.state, ad, rng, garden.logPost),
        overlay: () => ({ ellipse: { center: s.state.x, cov: G.amProposalCov(ad) } }),
        info: () => {
          const C = G.amProposalCov(ad);
          const sx = Math.sqrt(C[0][0]), sy = Math.sqrt(C[1][1]);
          return [
            [`step in ${garden.short[0]}`, sx.toPrecision(2)],
            [`step in ${garden.short[1]}`, sy.toPrecision(2)],
            ["learned correlation", (C[0][1] / (sx * sy)).toFixed(2)],
            ["adaptation weight γᵢ", ad.adapt ? G.adaptWeight(ad).toPrecision(2) : "off"],
          ];
        },
      };
      return s;
    },
    controls(api) {
      sig = logSlider({ label: "starting step σ₀", min: 0.002, max: 3, value: sigma0, fmt: (v) => v.toFixed(3), onchange: (v) => { sigma0 = v; } });
      adaptBtn = button("Adaptation: ON", () => setAdapt(!adapt, api), "is-on");
      return [el("div", { class: "mcmc-controls" }, sig.el, adaptBtn, el("span", { class: "mcmc-hint" }, "(σ₀ applies on Reset)"))];
    },
    presets: [
      ["Lazy start (σ₀ = 1)", (api) => { sigma0 = 1; sig.set(1); setAdapt(true, api); api.reset(); }],
      ["Timid start (σ₀ = 0.003)", (api) => { sigma0 = 0.003; sig.set(0.003); setAdapt(true, api); api.reset(); }],
      ["Day 1 Santa (no adaptation)", (api) => { setAdapt(false, api); api.reset(); }],
      ["The Long Lane", (api) => { sigma0 = 1; sig.set(1); setAdapt(true, api); api.setGarden("early"); }],
    ],
    hint: "Gold dashed ellipse = the proposal Santa is using right now (1 sd). Click anywhere to drop Santa. Red dots = every house visited.",
  });
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
