// Home-page "coming soon" preview: Santa doing his rounds on the 1978 flu
// outbreak, one hop at a time, gliding between houses. Runs forever, restarts
// every few hundred hops, and pauses while it's off screen.
import { BOUNDS, GARDENS, grid, logPost, makeRng, rwmStep } from "./garden.js";
import { gardenPanel } from "./ui.js";

const SIGMA = [0.07, 0.05], HOP_MS = 420, KEEP = 400, RESTART = 700;

function mount(node) {
  const g = GARDENS.flu;
  const panel = gardenPanel(node, grid(90, 70, BOUNDS, logPost), { bounds: BOUNDS, labels: g.labels });
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let rng = makeRng(Date.now() % 100000);
  let state, samples, path, hops, last, from, t0, visible = true;

  function reset() {
    state = { x: g.start.slice(), lp: logPost(g.start) };
    samples = [state.x]; path = [state.x]; hops = 0; last = null;
    from = state.x; t0 = performance.now();
  }
  function hop() {
    const r = rwmStep(state, SIGMA, rng, logPost);
    from = state.x; state = r.state; last = r; hops++;
    samples.push(state.x); if (samples.length > KEEP) samples.shift();
    path.push(state.x); if (path.length > 12) path.shift();
    t0 = performance.now();
    if (hops >= RESTART) reset();
  }
  function frame() {
    if (visible) {
      const u = calm ? 1 : Math.max(0, Math.min(1, (performance.now() - t0) / (HOP_MS * 0.6)));
      const e = u * u * (3 - 2 * u);
      const bee = [from[0] + (state.x[0] - from[0]) * e, from[1] + (state.x[1] - from[1]) * e];
      panel.draw({ samples, path: path.slice(0, -1).concat([bee]), bee,
        proposal: last && u < 1 ? last.proposal : null, accepted: last && last.accepted });
    }
    requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(node);
  reset();
  setInterval(() => { if (visible) hop(); }, HOP_MS);
  requestAnimationFrame(frame);
}

document.querySelectorAll(".mcmc-teaser-map").forEach(mount);
