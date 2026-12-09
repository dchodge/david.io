// Shared widget shell for the "12 Days of MCMC" series: garden picker, panels,
// play/step/reset, speed, stats and the animation loop. Each day only supplies
// its sampler and its own controls.
//
// spec = {
//   title: "…",
//   makeSampler(garden, x0) -> {
//     state: { x, lp },
//     step() -> { state, proposal, accepted },
//     overlay?() -> { ellipse?: { center, cov }, street?: { axis, at, lo, hi, p } },
//     info?() -> [[label, value], …],
//   },
//   controls?(api) -> [HTMLElement, …]   (extra rows)
//   presets?: [[label, (api) => void], …]
//   onGarden?(api, key)                 (called when the garden changes)
//   hint?: "…",
//   maxRate?: 3000                       (cap on the speed slider)
// }

import * as G from "./garden.js";
import { el, gardenPanel, tracePanel, curvePanel, button, logSlider, stat } from "./ui.js";

export function samplerApp(root, spec) {
  root.dataset.mounted = "1";
  root.replaceChildren();

  // ---- header: title + garden picker
  const select = el("select", { class: "mcmc-select", "aria-label": "Choose a town" });
  for (const [k, g] of Object.entries(G.GARDENS)) select.append(el("option", { value: k }, g.name));
  root.append(el("div", { class: "mcmc-head" },
    el("div", { class: "mcmc-title" }, spec.title),
    el("label", { class: "mcmc-picker" }, el("span", {}, "Town:"), select)));

  const gridEl = el("div", { class: "mcmc-grid" });
  const left = el("div"), side = el("div", { class: "mcmc-side" });
  gridEl.append(left, side);
  root.append(gridEl);

  // ---- state
  let gardenKey = "flu", garden = G.GARDENS.flu;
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
    const gp = gardenPanel(left, G.grid(110, 80, garden.bounds, garden.logPost), { bounds: garden.bounds, labels: garden.labels });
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

  function reset(x0 = garden.start) {
    sampler = spec.makeSampler(garden, x0.slice());
    chain = [sampler.state.x]; acc = 0; total = 0; recent = []; last = null; dirty = true;
  }
  function setGarden(k) {
    gardenKey = k; garden = G.GARDENS[k]; select.value = k;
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
    panels.garden.draw({
      samples: n > 6000 ? chain.slice(-6000) : chain,
      path: chain.slice(-40),
      bee: x,
      proposal: showProp ? last.proposal : null,
      accepted: showProp ? last.accepted : null,
      ellipse: ov.ellipse,
      street: ov.street,
    });
    if (panels.curve) {
      const rs = [];
      for (let i = n - 1, k = 0; i >= 0 && k < 25; i -= Math.max(1, Math.floor(n / 400)), k++) rs.push(chain[i]);
      panels.curve.draw(x, rs, garden.nDays);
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
    if (now - essTimer > 600 && n > 50) {
      essTimer = now;
      const tail = chain.slice(-2000);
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
