// Day 13 (bonus) widget: the great Santa race. Every Santa of the series
// starts at the same house in the same town, each tuned as on the
// scoreboard, and each gets the same budget of model runs per second. Each
// card shows where that Santa has been; the bar shows how far his answer
// (posterior mean and spread so far, after a 20% burn-in) is from the truth.
// A Santa finishes when his answer is within 0.1 sd on both means and 10% on
// both spreads, and stays there.
import * as G from "js/mcmc/garden.js";
import { racers, equip, advance, judge, THRESH } from "js/mcmc/race.js";
import { el, button, logSlider, isDark } from "js/mcmc/ui.js";

// ---- a small heat map, drawn once per town and theme
function heatImage(garden) {
  const g = G.grid(70, 54, garden.bounds, garden.logPost), c = document.createElement("canvas");
  c.width = g.nx; c.height = g.ny;
  const ctx = c.getContext("2d"), img = ctx.createImageData(g.nx, g.ny);
  const dark = isDark(), bg = dark ? [18, 18, 18] : [255, 255, 255], hi = dark ? [168, 236, 194] : [15, 61, 36], mid = [31, 111, 67];
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const lp = g.z[j * g.nx + i] - g.max, v = Math.pow(Math.max(0, 1 + lp / 150), 6) * 0.3 + Math.exp(lp / 3) * 0.7;
    const k = 4 * ((g.ny - 1 - j) * g.nx + i);
    for (let ch = 0; ch < 3; ch++) img.data[k + ch] = Math.round(v < 0.7 ? bg[ch] + (mid[ch] - bg[ch]) * v / 0.7 : mid[ch] + (hi[ch] - mid[ch]) * (v - 0.7) / 0.3);
    img.data[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function mount(root) {
  root.dataset.mounted = "1";
  root.replaceChildren();
  let key = "flu", garden = G.GARDENS.flu, tr, heat, list, cards, budget = 0, rate = 3000, playing = false, seed = 1;
  const enabled = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

  const select = el("select", { class: "mcmc-select", "aria-label": "Choose a town" });
  for (const [k, g] of Object.entries(G.GARDENS)) select.append(el("option", { value: k }, g.name));
  root.append(el("div", { class: "mcmc-head" }, el("div", { class: "mcmc-title" }, "🏁 THE GREAT SANTA RACE"), el("label", { class: "mcmc-picker" }, el("span", {}, "Town:"), select)));
  const playBtn = button("▶ Race", () => setPlaying(!playing), "primary");
  const setPlaying = (p) => { playing = p; playBtn.textContent = p ? "❚❚ Pause" : "▶ Race"; };
  const resetBtn = button("Restart", () => { seed++; build(); });
  const spd = logSlider({ label: "model runs per second, each", min: 200, max: 30000, value: rate, fmt: (v) => Math.round(v).toLocaleString("en-GB"), onchange: (v) => { rate = v; } });
  const budgetEl = el("span", { class: "mcmc-hint" }, "");
  root.append(el("div", { class: "mcmc-controls" }, playBtn, resetBtn, spd.el, budgetEl));
  const grid = el("div", { class: "mcmc-race" });
  root.append(grid);
  const table = el("table", { class: "mcmc-standings" });
  root.append(table);
  root.append(el("div", { class: "mcmc-hint" }, "Every Santa starts at the same house, tuned as on the scoreboard (tuning runs not counted), and gets the same model runs per second. Red dots: his latest houses (or crowd, or oval). Bar: how far his answer is from the truth, the worst of the two means (in sd) and two spreads (as a fraction); it turns green at 0.1. Untick a Santa to sit him out. Day 11's Santa reads a noisy list, as on the scoreboard. The race is slow in the SIR towns: the model is solved a few thousand times a second for each Santa."));

  function build() {
    garden = G.GARDENS[key];
    tr = G.truth(garden, key === "flu" || key === "early" ? 150 : 300);
    heat = heatImage(garden);
    list = racers(garden, key, seed);
    budget = 0;
    grid.replaceChildren();
    cards = list.map((r) => {
      equip(r);
      const box = el("input", { type: "checkbox" }); box.checked = enabled.has(r.day);
      box.addEventListener("change", () => { if (box.checked) enabled.add(r.day); else enabled.delete(r.day); card.classList.toggle("is-off", !box.checked); });
      const cv = el("canvas"), bar = el("span"), stat = el("div", { class: "mcmc-racer-stat" }, "–"), medal = el("span", { class: "mcmc-medal" }, "");
      const card = el("div", { class: "mcmc-racer" + (enabled.has(r.day) ? "" : " is-off") },
        el("div", { class: "mcmc-racer-name" }, el("label", {}, box, `${r.day}. ${r.name}`), medal), cv, el("div", { class: "mcmc-racer-bar" }, bar), stat);
      grid.append(card);
      return { r, card, cv, bar, stat, medal };
    });
    dirty = true;
  }
  select.addEventListener("change", () => { key = select.value; build(); });

  function draw(c) {
    const { r, cv } = c, w = cv.clientWidth || 160, h = Math.round(w * 0.72), dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + "px"; }
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(heat, 0, 0, w, h);
    const b = garden.bounds, X = (v) => (v - b.b[0]) / (b.b[1] - b.b[0]) * w, Y = (v) => (1 - (v - b.g[0]) / (b.g[1] - b.g[0])) * h;
    const pts = r.live ? r.live() : r.samples.slice(-700);
    ctx.fillStyle = isDark() ? "#ff5a5f" : "#b3202a"; ctx.globalAlpha = 0.65;
    for (const p of pts) { ctx.fillRect(X(p[0]) - 1, Y(p[1]) - 1, 2.2, 2.2); }
    if (r.live && r.samples.length) { ctx.globalAlpha = 0.25; for (const p of r.samples.slice(-1500)) ctx.fillRect(X(p[0]) - 0.6, Y(p[1]) - 0.6, 1.3, 1.3); }
    ctx.globalAlpha = 1; ctx.strokeStyle = isDark() ? "#f2f2f2" : "#161616"; ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  let dirty = true, lastScore = 0;
  function score(now) {
    for (const c of cards) {
      judge(c.r, tr);
    }
    // standings: finished first, by when; then the rest by error
    const ranked = cards.filter((c) => enabled.has(c.r.day)).sort((a, b) => {
      const pa = a.r.passSince, pb = b.r.passSince;
      if (pa != null && pb != null) return pa - pb;
      if (pa != null) return -1; if (pb != null) return 1;
      return a.r.err - b.r.err;
    });
    const medals = ["🥇", "🥈", "🥉"];
    cards.forEach((c) => { c.medal.textContent = ""; c.card.classList.toggle("is-done", c.r.passSince != null); });
    ranked.forEach((c, i) => { if (i < 3 && c.r.passSince != null) c.medal.textContent = medals[i]; });
    for (const c of cards) {
      const r = c.r, e = r.err;
      c.bar.style.width = `${Math.max(2, 100 * Math.min(1, THRESH / Math.max(e, 1e-9)))}%`;
      const runs = r.spent;
      c.stat.textContent = `${Number.isFinite(e) ? `off by ${e < 10 ? e.toFixed(2) : "≫1"}` : "starting"} · ${Math.round(runs).toLocaleString("en-GB")} runs` + (r.passSince != null ? ` · ✓ at ${Math.round(r.passSince).toLocaleString("en-GB")}` : "") + (r.day === 10 ? ` · ${r.crowds || 0} crowds` : "") + (r.oval && r.doneFitting() ? " · fitted" : "");
    }
    table.replaceChildren(el("tr", {}, el("th", {}, "#"), el("th", {}, "Santa"), el("th", {}, "off by"), el("th", {}, "finished at (model runs)")),
      ...ranked.map((c, i) => el("tr", {}, el("td", {}, String(i + 1)), el("td", {}, `Day ${c.r.day}: ${c.r.name}`), el("td", {}, Number.isFinite(c.r.err) ? c.r.err.toFixed(2) : "–"), el("td", {}, c.r.passSince != null ? Math.round(c.r.passSince).toLocaleString("en-GB") : "not yet"))));
    budgetEl.textContent = `budget so far: ${Math.round(budget).toLocaleString("en-GB")} model runs each`;
  }

  let visible = true, lastT = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  new MutationObserver(() => { heat = heatImage(garden); dirty = true; }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  function frame(now) {
    const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    if (visible) {
      if (playing) {
        budget += rate * dt;
        const t0 = performance.now();
        for (const c of cards) {
          const r = c.r; if (!enabled.has(r.day)) continue;
          if (performance.now() - t0 < 60) advance(r, budget, 20000);
        }
        dirty = true;
      }
      if (dirty) {
        for (const c of cards) draw(c);
        if (now - lastScore > 400 || !playing) { score(now); lastScore = now; }
        dirty = false;
      }
    }
    requestAnimationFrame(frame);
  }
  build();
  requestAnimationFrame(frame);
}

document.querySelectorAll('.mcmc-widget[data-src="widget.js"]').forEach((root) => {
  if (!root.dataset.mounted) mount(root);
});
