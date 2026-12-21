// Shared widget shell for the "12 Days of MCMC" series: garden picker, panels,
// play/step/reset, speed, stats and the animation loop. Each day only supplies
// its sampler and its own controls.
//
// spec = {
//   title: "…",
//   makeSampler(garden, x0) -> {
//     state: { x, lp },
//     step() -> { state, proposal, accepted },
//     overlay?() -> { ellipse?: { center, cov }, street?: { axis, at, lo, hi, p },
//                     slice?: { axis, at, lo, hi, p, level, out, misses },
//                     arrow?: { from, to }, glide?: { path, accepted },
//                     others?: { sleighs: [{ x, color, label }], swap?: [x0, x1] },
//                     cloud?: { xs, ws }          (a particle crowd; dot area ∝ weight)
//                     heat?: grid                 (replace the map, e.g. a tempered town)
//                     loops?: [[x, …], …]         (closed outlines, e.g. an oval's contours)
//                     curves?: [x, …],            (parameter sets for the epidemic panel)
//                     sims?: [[I0, I1, …], …] },  (simulated outbreaks, one count per day)
//     info?() -> [[label, value], …],
//     ess?() -> [label, value]          (replaces the min-ESS readout)
//   },
//   controls?(api) -> [HTMLElement, …]   (extra rows)
//   presets?: [[label, (api) => void], …]
//   onGarden?(api, key)                 (called when the garden changes)
//   hint?: "…",
//   maxRate?: 3000                       (cap on the speed slider)
//   start?(garden, key) -> x0            (where Santa starts, if not garden.start)
//   trail?: false, berries?: false, bee?: false   (hide the sleigh tracks, the
//                                        visited-house dots, or 🎅 himself)
//   gardens?: { key: garden, … }         (this day's own towns, instead of
//                                        G.GARDENS; garden.heatGrid?() -> grid
//                                        supplies a precomputed map)
// }

import * as G from "./garden.js";
import { el, gardenPanel, tracePanel, curvePanel, button, logSlider, stat } from "./ui.js";

export function samplerApp(root, spec) {
  root.dataset.mounted = "1";
  root.replaceChildren();

  // ---- header: title + garden picker
  const select = el("select", { class: "mcmc-select", "aria-label": "Choose a town" });
  const GARDENS = spec.gardens || G.GARDENS;
  for (const [k, g] of Object.entries(GARDENS)) select.append(el("option", { value: k }, g.name));
  root.append(el("div", { class: "mcmc-head" },
    el("div", { class: "mcmc-title" }, spec.title),
    el("label", { class: "mcmc-picker" }, el("span", {}, "Town:"), select)));

  const gridEl = el("div", { class: "mcmc-grid" });
  const left = el("div"), side = el("div", { class: "mcmc-side" });
  gridEl.append(left, side);
  root.append(gridEl);

  // ---- state
  let gardenKey = "flu", garden = GARDENS.flu;
  let panels, sampler, chain, acc, recent, last, total;
  let rate = 12, playing = false, budget = 0, dirty = true;

  const api = {
    get garden() { return garden; },
    get sampler() { return sampler; },
    reset, setPlaying: (p) => setPlaying(p), markDirty: () => (dirty = true),
    setGarden,
  };

  function buildPanels() {
    left.replaceChildren(); side.replaceChildren();
    const heat0 = garden.heatGrid ? garden.heatGrid() : G.grid(110, 80, garden.bounds, garden.logPost);
    const gp = gardenPanel(left, heat0, { bounds: garden.bounds, labels: garden.labels });
    gp.canvas.addEventListener("click", (e) => {
      const r = gp.canvas.getBoundingClientRect();
      reset(gp.fromPx(e.clientX - r.left, e.clientY - r.top));
    });
    gp.setOnResize(() => (dirty = true));
    panels = {
      garden: gp,
      curve: garden.curve ? curvePanel(side) : null,
      t0: tracePanel(side, garden.short[0], garden.bounds.b),
      t1: tracePanel(side, garden.short[1], garden.bounds.g),
    };
  }

  function reset(x0 = spec.start ? spec.start(garden, gardenKey) : garden.start) {
    sampler = spec.makeSampler(garden, x0.slice());
    chain = [sampler.state.x]; acc = 0; total = 0; recent = []; last = null; dirty = true;
  }
  function setGarden(k) {
    gardenKey = k; garden = GARDENS[k]; select.value = k;
    if (spec.onGarden) spec.onGarden(api, k);
    buildPanels(); reset();
  }
  select.addEventListener("change", () => setGarden(select.value));

  function step() {
    const r = sampler.step();
    sampler.state = r.state;
    chain.push(r.state.x);
    total++;
    if (chain.length > 60000) chain.splice(0, 20000); // keep memory bounded on long runs
    if (r.accepted) acc++;
    recent.push(r.accepted ? 1 : 0);
    if (recent.length > 200) recent.shift();
    last = r; dirty = true;
  }

  // ---- controls
  const playBtn = button("▶ Play", () => setPlaying(!playing), "primary");
  function setPlaying(p) { playing = p; playBtn.textContent = p ? "❚❚ Pause" : "▶ Play"; }
  const stepBtn = button("Step", () => { setPlaying(false); step(); });
  const resetBtn = button("Reset", () => reset());
  const spd = logSlider({ label: "speed", min: 1, max: spec.maxRate || 3000, value: rate, fmt: (v) => `${Math.round(v)}/s`, onchange: (v) => { rate = v; } });
  root.append(el("div", { class: "mcmc-controls" }, playBtn, stepBtn, resetBtn, spd.el));
  for (const row of spec.controls ? spec.controls(api) : []) root.append(row);
  if (spec.presets) {
    root.append(el("div", { class: "mcmc-controls" }, el("span", {}, "Try:"),
      ...spec.presets.map(([name, fn]) => button(name, () => { fn(api); setPlaying(true); }))));
  }

  const sIter = stat("iterations"), sAcc = stat("acceptance (all)"), sRec = stat("acceptance (last 200)");
  const sM0 = stat(""), sM1 = stat(""), sEss = stat("min ESS (last 2k)");
  const statsEl = el("div", { class: "mcmc-stats" }, sIter.el, sAcc.el, sRec.el, sM0.el, sM1.el, sEss.el);
  const extra = [];
  root.append(statsEl);
  root.append(el("div", { class: "mcmc-hint" }, spec.hint ||
    "Click anywhere on the map to drop Santa there. Darker green = more well-behaved children (higher posterior density). Red dots = every house Santa has visited; gold = his sleigh tracks and latest hop."));

  // ---- drawing
  let essTimer = 0;
  function render(now) {
    const n = chain.length, x = sampler.state.x;
    const showProp = last && rate <= 40;
    const ov = sampler.overlay ? sampler.overlay() : {};
    if (ov.heat && ov.heat !== panels.heat) { panels.heat = ov.heat; panels.garden.setGrid(ov.heat); }
    panels.garden.draw({
      samples: spec.berries === false ? [] : n > 6000 ? chain.slice(-6000) : chain,
      path: spec.trail === false ? [] : chain.slice(-40),
      bee: spec.bee === false ? null : x,
      proposal: showProp ? last.proposal : null,
      accepted: showProp ? last.accepted : null,
      ellipse: ov.ellipse,
      street: ov.street,
      slice: ov.slice,
      arrow: ov.arrow,
      glide: ov.glide,
      others: ov.others,
      cloud: ov.cloud,
      loops: ov.loops,
    });
    if (panels.curve) {
      const rs = [];
      if (ov.curves) rs.push(...ov.curves);
      else for (let i = n - 1, k = 0; i >= 0 && k < 25; i -= Math.max(1, Math.floor(n / 400)), k++) rs.push(chain[i]);
      panels.curve.draw(spec.bee === false ? null : x, rs, garden.nDays, ov.sims);
    }
    panels.t0.draw(chain.map((p) => p[0]));
    panels.t1.draw(chain.map((p) => p[1]));

    sIter.set(String(total));
    sAcc.set(total ? (acc / total).toFixed(2) : "–");
    sRec.set(recent.length ? (recent.reduce((a, b) => a + b, 0) / recent.length).toFixed(2) : "–");
    const half = chain.slice(Math.floor(n / 2));
    sM0.el.firstChild.textContent = `mean ${garden.short[0]} (2nd half)`;
    sM1.el.firstChild.textContent = `mean ${garden.short[1]} (2nd half)`;
    if (half.length > 1) {
      sM0.set(G.mean(half.map((p) => p[0])).toFixed(3));
      sM1.set(G.mean(half.map((p) => p[1])).toFixed(3));
    }
    if (sampler.ess) { const [k, v] = sampler.ess(); sEss.el.firstChild.textContent = k; sEss.set(v); }
    else if (now - essTimer > 600 && n > 50) {
      essTimer = now;
      const tail = chain.slice(-2000);
      sEss.el.firstChild.textContent = "min ESS (last 2k)";
      const e = Math.min(G.ess(tail.map((p) => p[0])), G.ess(tail.map((p) => p[1])));
      sEss.set(`${Math.round(e)} / ${tail.length}`);
    }
    // sampler-specific readouts
    const info = sampler.info ? sampler.info() : [];
    while (extra.length < info.length) { const s = stat(""); extra.push(s); statsEl.append(s.el); }
    extra.forEach((s, k) => {
      s.el.style.display = k < info.length ? "" : "none";
      if (k < info.length) { s.el.firstChild.textContent = info[k][0]; s.set(info[k][1]); }
    });
  }

  // ---- animation loop (only runs while visible)
  let visible = true, lastT = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  function frame(now) {
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    if (visible) {
      if (playing) {
        budget += rate * dt;
        const k = Math.min(Math.floor(budget), 4000);
        budget -= Math.floor(budget);
        for (let i = 0; i < k; i++) step();
      }
      if (dirty) { render(now); dirty = false; }
    }
    requestAnimationFrame(frame);
  }

  // Redraw when the site's light/dark toggle flips the body class.
  new MutationObserver(() => (dirty = true)).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  setGarden(gardenKey);
  requestAnimationFrame(frame);
  return api;
}

export { button, logSlider, el };
