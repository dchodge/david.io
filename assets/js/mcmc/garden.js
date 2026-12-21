// The garden: the shared running example for the "12 Days of MCMC" series.
//
// An SIR model fitted to the 1978 influenza outbreak in an English boarding
// school (Anonymous, BMJ 1978). Two parameters, beta (transmission rate) and
// gamma (recovery rate), negative-binomial likelihood on the number of boys
// confined to bed each day. The posterior over (beta, gamma) is the "pollen
// field" every sampler in the series explores.
//
// No DOM code in here: it is imported by the in-page widgets (bundled by Hugo)
// and by the Node scripts that draw the static figures.

// ---------------------------------------------------------------- data ------

export const DATA = {
  N: 763,
  days: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  inBed: [3, 8, 26, 76, 225, 298, 258, 233, 189, 128, 68, 29, 14, 4],
};

export const PHI = 10; // fixed negative-binomial overdispersion

// Plotting window for the garden (beta on x, gamma on y).
export const BOUNDS = { b: [1.3, 2.2], g: [0.3, 0.8] };

// ------------------------------------------------------------- random -------

// Seeded PRNG (mulberry32) so figures are reproducible.
export function makeRng(seed = 1) {
  let a = seed >>> 0;
  const unif = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  const norm = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u, v, s;
    do { u = 2 * unif() - 1; v = 2 * unif() - 1; s = u * u + v * v; } while (s === 0 || s >= 1);
    const m = Math.sqrt(-2 * Math.log(s) / s);
    spare = v * m;
    return u * m;
  };
  return { unif, norm };
}

// --------------------------------------------------------------- model ------

// Solve the SIR ODE with RK4; returns I(t) at each observation day.
export function sir(beta, gamma, { N = DATA.N, I0 = 1, tMax = 14, dt = 0.05 } = {}) {
  let S = N - I0, I = I0;
  const out = [];
  const steps = Math.round(1 / dt);
  const f = (s, i) => {
    const inf = beta * s * i / N;
    return [-inf, inf - gamma * i];
  };
  for (let day = 1; day <= tMax; day++) {
    for (let k = 0; k < steps; k++) {
      const [a1, b1] = f(S, I);
      const [a2, b2] = f(S + 0.5 * dt * a1, I + 0.5 * dt * b1);
      const [a3, b3] = f(S + 0.5 * dt * a2, I + 0.5 * dt * b2);
      const [a4, b4] = f(S + dt * a3, I + dt * b3);
      S += dt / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
      I += dt / 6 * (b1 + 2 * b2 + 2 * b3 + b4);
    }
    out.push(I);
  }
  return out;
}

// Smooth curve for plotting (fine time grid).
export function sirCurve(beta, gamma, { tMax = 14, per = 4 } = {}) {
  const N = DATA.N, dt = 1 / per;
  let S = N - 1, I = 1;
  const t = [0], y = [1];
  const sub = 10, h = dt / sub;
  for (let k = 1; k <= tMax * per; k++) {
    for (let j = 0; j < sub; j++) {
      const inf1 = beta * S * I / N, d1 = [-inf1, inf1 - gamma * I];
      const S2 = S + 0.5 * h * d1[0], I2 = I + 0.5 * h * d1[1];
      const inf2 = beta * S2 * I2 / N, d2 = [-inf2, inf2 - gamma * I2];
      const S3 = S + 0.5 * h * d2[0], I3 = I + 0.5 * h * d2[1];
      const inf3 = beta * S3 * I3 / N, d3 = [-inf3, inf3 - gamma * I3];
      const S4 = S + h * d3[0], I4 = I + h * d3[1];
      const inf4 = beta * S4 * I4 / N, d4 = [-inf4, inf4 - gamma * I4];
      S += h / 6 * (d1[0] + 2 * d2[0] + 2 * d3[0] + d4[0]);
      I += h / 6 * (d1[1] + 2 * d2[1] + 2 * d3[1] + d4[1]);
    }
    t.push(k * dt);
    y.push(I);
  }
  return { t, y };
}

// Negative-binomial log-likelihood (dropping terms constant in the parameters).
export function logLik(beta, gamma, nDays = 14) {
  const mu = sir(beta, gamma, { tMax: nDays });
  let ll = 0;
  for (let i = 0; i < nDays; i++) {
    const m = Math.max(mu[i], 1e-8), y = DATA.inBed[i];
    ll += PHI * Math.log(PHI / (PHI + m)) + y * Math.log(m / (PHI + m));
  }
  return ll;
}

// Weakly informative half-normal priors: beta ~ N+(2, 1), gamma ~ N+(0.4, 0.5).
export function logPrior(beta, gamma) {
  if (beta <= 0 || gamma <= 0) return -Infinity;
  return -0.5 * ((beta - 2) / 1) ** 2 - 0.5 * ((gamma - 0.4) / 0.5) ** 2;
}

// Unnormalised log posterior: log p(y | theta) + log p(theta). No p(y) needed.
export function logPost([beta, gamma]) {
  const lp = logPrior(beta, gamma);
  return lp === -Infinity ? lp : lp + logLik(beta, gamma);
}

// The same model fitted to only the first five days of the outbreak. Early on
// the data pin down the growth rate (roughly beta - gamma) but not R0, so the
// posterior is a long, thin, slightly curved ridge. A realistic hard garden.
export const EARLY_DAYS = 5;
export function logPostEarly([beta, gamma]) {
  const lp = logPrior(beta, gamma);
  return lp === -Infinity ? lp : lp + logLik(beta, gamma, EARLY_DAYS);
}

// --------------------------------------------------------- wild gardens -----
// Toy 2D targets that stress-test samplers in ways the flu gardens don't.

// Banana: a twisted Gaussian (Haario et al. 1999).
export function logPostBanana([x, y]) {
  const a = 1.2, b = 0.9;
  return -0.5 * (x / a) ** 2 - 0.5 * ((y - b * (x * x - a * a)) / 0.35) ** 2;
}

// Donut: all the mass on a thin ring of radius 2.
export function logPostDonut([x, y]) {
  const r = Math.sqrt(x * x + y * y);
  return -0.5 * ((r - 2) / 0.15) ** 2;
}

// Two islands: a 30/70 mixture of two narrow Gaussians with a desert between.
export function logPostIslands([x, y]) {
  const s = 0.45;
  const c1 = -0.5 * (((x + 2) / s) ** 2 + ((y + 1.5) / s) ** 2);
  const c2 = -0.5 * (((x - 2) / s) ** 2 + ((y - 1.5) / s) ** 2);
  const a = Math.log(0.3) + c1, b = Math.log(0.7) + c2;
  const m = Math.max(a, b);
  return m + Math.log(Math.exp(a - m) + Math.exp(b - m));
}

// ------------------------------------------------------------ gradients ----
// From Day 5 on, some Santas carry batteries: the gradient of the log
// posterior. For the SIR towns it comes from the forward sensitivity
// equations (the ODE solved together with its derivatives in beta and gamma),
// which is exact up to the solver and costs about one extra model run.

// Log-likelihood and its gradient [d/dbeta, d/dgamma] in one pass.
export function logLikGrad(beta, gamma, nDays = 14, { N = DATA.N, I0 = 1, dt = 0.05 } = {}) {
  // state: S, I, dS/db, dI/db, dS/dg, dI/dg
  let u = [N - I0, I0, 0, 0, 0, 0];
  const f = ([S, I, Sb, Ib, Sg, Ig]) => {
    const inf = beta * S * I / N;
    const db = S * I / N + beta / N * (Sb * I + S * Ib);
    const dg = beta / N * (Sg * I + S * Ig);
    return [-inf, inf - gamma * I, -db, db - gamma * Ib, -dg, dg - I - gamma * Ig];
  };
  const add = (a, b, h) => a.map((v, k) => v + h * b[k]);
  const steps = Math.round(1 / dt);
  let ll = 0, gb = 0, gg = 0;
  for (let day = 1; day <= nDays; day++) {
    for (let k = 0; k < steps; k++) {
      const k1 = f(u), k2 = f(add(u, k1, dt / 2)), k3 = f(add(u, k2, dt / 2)), k4 = f(add(u, k3, dt));
      u = u.map((v, j) => v + dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    }
    const y = DATA.inBed[day - 1];
    const m = Math.max(u[1], 1e-8);
    ll += PHI * Math.log(PHI / (PHI + m)) + y * Math.log(m / (PHI + m));
    const dm = u[1] > 1e-8 ? y / m - (PHI + y) / (PHI + m) : 0; // d ll / d mu
    gb += dm * u[3]; gg += dm * u[5];
  }
  return { ll, g: [gb, gg] };
}

function sirLpGrad([beta, gamma], nDays) {
  const lp = logPrior(beta, gamma);
  if (lp === -Infinity) return { lp, g: [0, 0] };
  const r = logLikGrad(beta, gamma, nDays);
  return { lp: lp + r.ll, g: [r.g[0] - (beta - 2), r.g[1] - (gamma - 0.4) / 0.25] };
}
export const lpGradFlu = (x) => sirLpGrad(x, 14);
export const lpGradEarly = (x) => sirLpGrad(x, EARLY_DAYS);

export function lpGradBanana([x, y]) {
  const a = 1.2, b = 0.9, s2 = 0.35 * 0.35, r = (y - b * (x * x - a * a)) / s2;
  return { lp: logPostBanana([x, y]), g: [-x / (a * a) + 2 * b * x * r, -r] };
}
export function lpGradDonut([x, y]) {
  const r = Math.max(Math.sqrt(x * x + y * y), 1e-12), d = -(r - 2) / (0.15 * 0.15);
  return { lp: logPostDonut([x, y]), g: [d * x / r, d * y / r] };
}
export function lpGradIslands([x, y]) {
  const s2 = 0.45 * 0.45;
  const c1 = -0.5 * ((x + 2) ** 2 + (y + 1.5) ** 2) / s2, c2 = -0.5 * ((x - 2) ** 2 + (y - 1.5) ** 2) / s2;
  const a = Math.log(0.3) + c1, b = Math.log(0.7) + c2, m = Math.max(a, b);
  const w1 = Math.exp(a - m), w2 = Math.exp(b - m), t = w1 + w2;
  const r1 = w1 / t, r2 = w2 / t;
  return {
    lp: m + Math.log(t),
    g: [(-r1 * (x + 2) - r2 * (x - 2)) / s2, (-r1 * (y + 1.5) - r2 * (y - 1.5)) / s2],
  };
}

// The registry every widget and figure script uses. Bounds use keys b (x-axis)
// and g (y-axis) for every garden.
export const GARDENS = {
  flu: {
    name: "Home town (full outbreak)", logPost, lpGrad: lpGradFlu, bounds: BOUNDS,
    labels: ["β (transmission rate)", "γ (recovery rate)"], short: ["β", "γ"],
    start: [1.42, 0.74], curve: true, nDays: 14,
  },
  early: {
    name: "The Long Lane (first 5 days)", logPost: logPostEarly, lpGrad: lpGradEarly, bounds: { b: [0.9, 2.9], g: [0.0, 1.4] },
    labels: ["β (transmission rate)", "γ (recovery rate)"], short: ["β", "γ"],
    start: [2.6, 0.25], curve: true, nDays: EARLY_DAYS,
  },
  banana: {
    name: "Candy Cane Lane", logPost: logPostBanana, lpGrad: lpGradBanana, bounds: { b: [-3.5, 3.5], g: [-2.2, 6] },
    labels: ["x", "y"], short: ["x", "y"], start: [-3, 5],
    // The banana's arms run off the top of the map: grid the truth wider.
    truthBounds: { b: [-6, 6], g: [-4, 30] },
  },
  donut: {
    name: "The Wreath", logPost: logPostDonut, lpGrad: lpGradDonut, bounds: { b: [-3, 3], g: [-3, 3] },
    labels: ["x", "y"], short: ["x", "y"], start: [2.5, 2.5],
  },
  islands: {
    name: "Two Villages", logPost: logPostIslands, lpGrad: lpGradIslands, bounds: { b: [-4, 4], g: [-3.5, 3.5] },
    labels: ["x", "y"], short: ["x", "y"], start: [-3.5, -3],
  },
};

// Evaluate a log posterior on a grid over its bounds (for the heatmap).
export function grid(nx = 90, ny = 70, bounds = BOUNDS, target = logPost) {
  const z = new Float64Array(nx * ny);
  let max = -Infinity;
  for (let j = 0; j < ny; j++) {
    const g = bounds.g[0] + (j + 0.5) / ny * (bounds.g[1] - bounds.g[0]);
    for (let i = 0; i < nx; i++) {
      const b = bounds.b[0] + (i + 0.5) / nx * (bounds.b[1] - bounds.b[0]);
      const v = target([b, g]);
      z[j * nx + i] = v;
      if (v > max) max = v;
    }
  }
  return { nx, ny, z, max, bounds };
}

// ------------------------------------------------------------- samplers -----

// Day 1: random-walk Metropolis. One step from state {x, lp}.
// Returns the new state plus what happened, so the widget can animate it.
export function rwmStep(state, sigma, rng, target = logPost) {
  const prop = state.x.map((xi, k) => xi + (Array.isArray(sigma) ? sigma[k] : sigma) * rng.norm());
  const lpProp = target(prop);
  const logAlpha = lpProp - state.lp;
  const accepted = Math.log(rng.unif()) < logAlpha;
  return {
    state: accepted ? { x: prop, lp: lpProp } : state,
    proposal: prop,
    accepted,
    alpha: Math.min(1, Math.exp(logAlpha)),
  };
}

export function runRwm({ init, sigma, n, seed = 1, target = logPost }) {
  const rng = makeRng(seed);
  let state = { x: init.slice(), lp: target(init) };
  const chain = [state.x];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const r = rwmStep(state, sigma, rng, target);
    state = r.state;
    if (r.accepted) acc++;
    chain.push(state.x);
  }
  return { chain, acceptRate: acc / (n - 1) };
}

// Day 2: adaptive Metropolis. The proposal is N(x, lambda^2 * Sigma). Sigma
// learns the shape of the posterior from the bee's own history; lambda nudges
// the overall scale towards a target acceptance rate. Both updates shrink
// with a weight gamma_i = (i + 10)^-0.6, so adaptation wears off (Andrieu &
// Thoms 2008, Algorithm 4). Starting at i + 10 rather than i + 1 stops the
// very first update replacing Sigma with a single (rank-1) outer product.
export function chol2(S) {
  const a = Math.sqrt(Math.max(S[0][0], 1e-12));
  const b = S[1][0] / a;
  const c = Math.sqrt(Math.max(S[1][1] - b * b, 1e-12));
  return [[a, 0], [b, c]];
}

export function makeAdapt(init, sigma0, { target = 0.35, decay = 0.6, offset = 10, adapt = true } = {}) {
  return {
    mu: init.slice(), cov: [[sigma0 * sigma0, 0], [0, sigma0 * sigma0]],
    logLam: 0, i: 0, target, decay, offset, adapt,
  };
}

export const adaptWeight = (ad) => Math.pow(ad.i + ad.offset, -ad.decay);

export function amStep(state, ad, rng, target = logPost) {
  const L = chol2(ad.cov), lam = Math.exp(ad.logLam);
  const z0 = rng.norm(), z1 = rng.norm();
  const prop = [
    state.x[0] + lam * (L[0][0] * z0),
    state.x[1] + lam * (L[1][0] * z0 + L[1][1] * z1),
  ];
  const lpProp = target(prop);
  const logAlpha = lpProp - state.lp;
  const alpha = Number.isFinite(logAlpha) ? Math.min(1, Math.exp(logAlpha)) : 0;
  const accepted = Math.log(rng.unif()) < logAlpha;
  const next = accepted ? { x: prop, lp: lpProp } : state;
  if (ad.adapt) {
    const g = adaptWeight(ad);
    ad.logLam += g * (alpha - ad.target);
    const d0 = next.x[0] - ad.mu[0], d1 = next.x[1] - ad.mu[1];
    ad.mu[0] += g * d0; ad.mu[1] += g * d1;
    ad.cov[0][0] += g * (d0 * d0 - ad.cov[0][0]) + 1e-10;
    ad.cov[0][1] += g * (d0 * d1 - ad.cov[0][1]);
    ad.cov[1][0] = ad.cov[0][1];
    ad.cov[1][1] += g * (d1 * d1 - ad.cov[1][1]) + 1e-10;
    ad.i++;
  }
  return { state: next, proposal: prop, accepted, alpha };
}

// Proposal covariance actually in use: lambda^2 * Sigma.
export function amProposalCov(ad) {
  const l2 = Math.exp(2 * ad.logLam);
  return [[l2 * ad.cov[0][0], l2 * ad.cov[0][1]], [l2 * ad.cov[1][0], l2 * ad.cov[1][1]]];
}

export function runAm({ init, sigma0, n, seed = 1, target = logPost, opts = {}, record = false }) {
  const rng = makeRng(seed);
  const ad = makeAdapt(init, sigma0, opts);
  let state = { x: init.slice(), lp: target(init) };
  const chain = [state.x], steps = [];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const r = amStep(state, ad, rng, target);
    state = r.state;
    if (r.accepted) acc++;
    chain.push(state.x);
    if (record) { const C = amProposalCov(ad); steps.push([Math.sqrt(C[0][0]), Math.sqrt(C[1][1])]); }
  }
  return { chain, acceptRate: acc / (n - 1), ad, steps };
}

// Day 3: Gibbs sampling, one coordinate at a time. Our SIR posterior has no
// closed-form conditionals, so this is "griddy Gibbs" (Ritter & Tanner 1992):
// evaluate the posterior at K points along the current street (one parameter
// varies, the other is held fixed), treat that profile as a piecewise-constant
// density, and draw from it exactly. Never rejects; costs K evaluations.
export function gibbsStep(state, k, rng, target, bounds, K = 100) {
  const [lo, hi] = k === 0 ? bounds.b : bounds.g;
  const h = (hi - lo) / K;
  const lps = new Float64Array(K);
  let max = -Infinity;
  for (let i = 0; i < K; i++) {
    const x = state.x.slice();
    x[k] = lo + (i + 0.5) * h;
    lps[i] = target(x);
    if (lps[i] > max) max = lps[i];
  }
  const street = { axis: k, at: state.x[1 - k], lo, hi, p: new Float64Array(K) };
  if (max === -Infinity) return { state, proposal: state.x, accepted: true, alpha: 1, street, evals: K };
  let tot = 0;
  for (let i = 0; i < K; i++) { street.p[i] = Math.exp(lps[i] - max); tot += street.p[i]; }
  let u = rng.unif() * tot, i = 0;
  while (i < K - 1 && (u -= street.p[i]) > 0) i++;
  const x = state.x.slice();
  x[k] = lo + (i + rng.unif()) * h;
  return { state: { x, lp: lps[i] }, proposal: x, accepted: true, alpha: 1, street, evals: K };
}

// One sweep = update beta (x), then gamma (y). The chain records full sweeps.
export function runGibbs({ init, n, seed = 1, target = logPost, bounds = BOUNDS, K = 100, record = false }) {
  const rng = makeRng(seed);
  let state = { x: init.slice(), lp: target(init) };
  const chain = [state.x], moves = record ? [state.x] : null;
  for (let i = 1; i < n; i++) {
    for (let k = 0; k < 2; k++) {
      state = gibbsStep(state, k, rng, target, bounds, K).state;
      if (record) moves.push(state.x);
    }
    chain.push(state.x);
  }
  return { chain, moves, evalsPerSweep: 2 * K };
}

// Day 4: slice sampling (Neal 2003), one street at a time like Gibbs. Instead
// of surveying the whole street, Santa (1) picks a random height y under the
// density at his current house, (2) lays down an interval of width w around
// himself at a random offset and steps each end out, w at a time, until it
// sits below y (or m steps are used), then (3) draws a house uniformly from
// the interval, shrinking the interval towards himself after every house that
// turns out to be below y. Never rejects; costs a handful of evaluations, and
// w only affects the cost, never the correctness.
// Returns the move plus a record of everything that happened, for drawing.
export function sliceStep(state, k, rng, target, w = 1, m = 50) {
  const x0 = state.x[k];
  const f = (v) => { const x = state.x.slice(); x[k] = v; return target(x); };
  let evals = 0;
  const logy = state.lp + Math.log(rng.unif());          // the height of the slice
  let L = x0 - w * rng.unif(), R = L + w;                // interval, randomly placed
  const start = [L, R];
  let j = Math.floor(m * rng.unif()), kk = m - 1 - j;    // step-out budget each side
  while (j-- > 0) { evals++; if (f(L) <= logy) break; L -= w; }
  while (kk-- > 0) { evals++; if (f(R) <= logy) break; R += w; }
  const out = [L, R], misses = [];
  for (;;) {                                             // shrink until a house is above y
    const v = L + rng.unif() * (R - L);
    const lp = f(v); evals++;
    if (lp > logy) {
      const x = state.x.slice(); x[k] = v;
      return {
        state: { x, lp }, proposal: x, accepted: true, alpha: 1, evals,
        slice: { axis: k, at: state.x[1 - k], from: x0, logy, lp0: state.lp, start, out, misses, to: v },
      };
    }
    misses.push(v);
    if (v < x0) L = v; else R = v;
  }
}

// One sweep = slice-update beta (x), then gamma (y). Records evals used.
export function runSlice({ init, n, seed = 1, target = logPost, w = 1, m = 50, record = false }) {
  const rng = makeRng(seed);
  let state = { x: init.slice(), lp: target(init) };
  const chain = [state.x], moves = record ? [state.x] : null, slices = record ? [] : null;
  let evals = 1;
  for (let i = 1; i < n; i++) {
    for (let k = 0; k < 2; k++) {
      const r = sliceStep(state, k, rng, target, Array.isArray(w) ? w[k] : w, m);
      state = r.state; evals += r.evals;
      if (record) { moves.push(state.x); slices.push(r.slice); }
    }
    chain.push(state.x);
  }
  return { chain, moves, slices, evals };
}

// Day 5: MALA, the Metropolis-adjusted Langevin algorithm (Roberts &
// Tweedie 1996). Santa leans uphill before he hops: the proposal is centred
// on x + (eps^2 / 2) * grad log pi(x), not on x, with N(0, eps^2) noise on
// top. Because the proposal is lopsided, the list check includes the
// Hastings correction q(x | x') / q(x' | x). State carries { x, lp, g }.
// Cost: one model run + one gradient per iteration.
export function malaDrift(x, g, eps, drift = true) {
  const h = drift ? eps * eps / 2 : 0;
  return [x[0] + h * g[0], x[1] + h * g[1]];
}

export function malaStep(state, eps, rng, lpGrad, drift = true) {
  const mu = malaDrift(state.x, state.g, eps, drift);
  const prop = [mu[0] + eps * rng.norm(), mu[1] + eps * rng.norm()];
  const r = lpGrad(prop);
  let logAlpha = r.lp - state.lp;
  if (Number.isFinite(r.lp)) {
    const back = malaDrift(prop, r.g, eps, drift);
    const lq = (a, m) => -((a[0] - m[0]) ** 2 + (a[1] - m[1]) ** 2) / (2 * eps * eps);
    logAlpha += lq(state.x, back) - lq(prop, mu);
  }
  const ok = Number.isFinite(logAlpha) && r.g.every(Number.isFinite);
  const accepted = ok && Math.log(rng.unif()) < logAlpha;
  return {
    state: accepted ? { x: prop, lp: r.lp, g: r.g } : state,
    proposal: prop, accepted, alpha: ok ? Math.min(1, Math.exp(logAlpha)) : 0, mean: mu,
  };
}

export function initMala(x, lpGrad) { const r = lpGrad(x); return { x: x.slice(), lp: r.lp, g: r.g }; }

export function runMala({ init, eps, n, seed = 1, lpGrad = lpGradFlu, drift = true }) {
  const rng = makeRng(seed);
  let state = initMala(init, lpGrad);
  const chain = [state.x];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const r = malaStep(state, eps, rng, lpGrad, drift);
    state = r.state; if (r.accepted) acc++;
    chain.push(state.x);
  }
  return { chain, acceptRate: acc / (n - 1) };
}

// ------------------------------------------------------------ the truth -----
// In 2D we can afford the map: grid moments give the true posterior mean and
// sd, so every sampler can be checked, not just timed.
export function truth(garden, n = 300) {
  const bounds = garden.truthBounds || garden.bounds;
  const g = grid(n, n, bounds, garden.logPost);
  let w = 0, m0 = 0, m1 = 0, s0 = 0, s1 = 0;
  for (let j = 0; j < n; j++) {
    const y = bounds.g[0] + (j + 0.5) / n * (bounds.g[1] - bounds.g[0]);
    for (let i = 0; i < n; i++) {
      const x = bounds.b[0] + (i + 0.5) / n * (bounds.b[1] - bounds.b[0]);
      const p = Math.exp(g.z[j * n + i] - g.max);
      w += p; m0 += p * x; m1 += p * y; s0 += p * x * x; s1 += p * y * y;
    }
  }
  m0 /= w; m1 /= w;
  return { mean: [m0, m1], sd: [Math.sqrt(s0 / w - m0 * m0), Math.sqrt(s1 / w - m1 * m1)] };
}

// Scoreboard cell: min ESS over the two parameters per 1,000 log-posterior
// evaluations, and whether the answer is right (means within 0.2 sd and sds
// within 25% of the truth).
export function score(chain, tr, evals) {
  const x = chain.map((p) => p[0]), y = chain.map((p) => p[1]);
  const essMin = Math.min(ess(x), ess(y));
  const m = [mean(x), mean(y)];
  const sd = [Math.sqrt(mean(x.map((v) => (v - m[0]) ** 2))), Math.sqrt(mean(y.map((v) => (v - m[1]) ** 2)))];
  const ok = [0, 1].every((k) => Math.abs(m[k] - tr.mean[k]) < 0.2 * tr.sd[k] && sd[k] / tr.sd[k] > 0.8 && sd[k] / tr.sd[k] < 1.25);
  return { essPer1k: 1000 * essMin / evals, ok, mean: m, sd };
}

// ----------------------------------------------------------- diagnostics ----

// Gelman–Rubin R-hat for one parameter over several chains (each an array).
export function rhat(chains) {
  const m = chains.length, n = Math.min(...chains.map((c) => c.length));
  const means = chains.map((c) => mean(c.slice(0, n)));
  const grand = mean(means);
  const B = n / (m - 1) * means.reduce((s, v) => s + (v - grand) ** 2, 0);
  const W = mean(chains.map((c, k) => c.slice(0, n).reduce((s, v) => s + (v - means[k]) ** 2, 0) / (n - 1)));
  return Math.sqrt(((n - 1) / n * W + B / n) / W);
}

export function mean(a) { return a.reduce((s, v) => s + v, 0) / a.length; }

export function quantile(a, q) {
  const s = Float64Array.from(a).sort();
  const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

// Effective sample size via initial positive sequence of autocorrelations.
export function ess(a) {
  const n = a.length, m = mean(a);
  let v = 0;
  for (const x of a) v += (x - m) ** 2;
  v /= n;
  if (v === 0) return 1;
  const rho = (lag) => {
    let r = 0;
    for (let i = 0; i + lag < n; i++) r += (a[i] - m) * (a[i + lag] - m);
    return r / (n * v);
  };
  // Geyer: tau = -1 + 2 * sum_k (rho_2k + rho_2k+1), stop at first negative pair.
  let tau = -1;
  for (let k = 0; 2 * k + 1 < n; k++) {
    const pair = rho(2 * k) + rho(2 * k + 1);
    if (pair < 0) break;
    tau += 2 * pair;
  }
  return Math.min(n, n / Math.max(tau, 1e-8));
}

// Day 6: Hamiltonian Monte Carlo (Duane et al. 1987; Neal 2011). Santa's
// sleigh gets a random push (momentum p ~ N(0, I)) and glides for L leapfrog
// steps of size eps over a landscape whose height is -log pi: uphill slows
// it, downhill speeds it up. Energy H = -log pi(x) + |p|^2 / 2 is nearly
// conserved along the glide, and the list check accepts with probability
// min(1, exp(H_start - H_end)). State carries { x, lp, g }.
// Cost: L gradients (one per leapfrog step) + one model run at the end.
export function leapfrog(x0, p0, g0, eps, L, lpGrad) {
  let x = x0.slice(), p = p0.slice(), g = g0, lp = NaN;
  const path = [x];
  for (let l = 0; l < L; l++) {
    p = [p[0] + 0.5 * eps * g[0], p[1] + 0.5 * eps * g[1]];
    x = [x[0] + eps * p[0], x[1] + eps * p[1]];
    const r = lpGrad(x);
    lp = r.lp; g = r.g;
    path.push(x);
    if (!Number.isFinite(lp) || !g.every(Number.isFinite)) return { x, p, g, lp: -Infinity, path, diverged: true };
    p = [p[0] + 0.5 * eps * g[0], p[1] + 0.5 * eps * g[1]];
  }
  return { x, p, g, lp, path, diverged: false };
}

export function hmcStep(state, eps, L, rng, lpGrad) {
  const p0 = [rng.norm(), rng.norm()];
  const H0 = -state.lp + 0.5 * (p0[0] * p0[0] + p0[1] * p0[1]);
  const f = leapfrog(state.x, p0, state.g, eps, L, lpGrad);
  const H1 = -f.lp + 0.5 * (f.p[0] * f.p[0] + f.p[1] * f.p[1]);
  const logAlpha = H0 - H1;
  const ok = !f.diverged && Number.isFinite(logAlpha);
  const accepted = ok && Math.log(rng.unif()) < logAlpha;
  return {
    state: accepted ? { x: f.x, lp: f.lp, g: f.g } : state,
    proposal: f.x, accepted, alpha: ok ? Math.min(1, Math.exp(logAlpha)) : 0,
    path: f.path, energyError: ok ? H1 - H0 : Infinity, diverged: f.diverged,
  };
}

// jitter: each iteration uses eps * U(1 - jitter, 1 + jitter), which stops
// the glide lining up with a periodic orbit (Neal 2011, sec. 5.4.2.2).
export function runHmc({ init, eps, L, n, seed = 1, lpGrad = lpGradFlu, jitter = 0.2 }) {
  const rng = makeRng(seed);
  let state = initMala(init, lpGrad);
  const chain = [state.x];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const e = eps * (1 + jitter * (2 * rng.unif() - 1));
    const r = hmcStep(state, e, L, rng, lpGrad);
    state = r.state; if (r.accepted) acc++;
    chain.push(state.x);
  }
  return { chain, acceptRate: acc / (n - 1) };
}

// Day 7: the No-U-Turn Sampler (Hoffman & Gelman 2014, their Algorithm 3,
// "efficient NUTS", with a slice variable). Santa glides forwards or
// backwards in time, doubling the glide each round (1, 2, 4, 8, ... steps),
// until the two ends of the path start heading back towards each other: a
// U-turn. Then he picks a point on the path, favouring the later half and
// only ever choosing points with acceptable energy. No L to tune.
// State carries { x, lp, g }. Cost: one gradient (and height) per step.
const DELTA_MAX = 1000;
export function nutsStep(state, eps, rng, lpGrad, maxDepth = 10) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const r0 = [rng.norm(), rng.norm()];
  const joint0 = state.lp - 0.5 * dot(r0, r0);
  const logu = joint0 + Math.log(rng.unif()); // the slice: log u < joint0
  let minus = { x: state.x, r: r0, g: state.g }, plus = { x: state.x, r: r0, g: state.g };
  let chosen = state, n = 1, s = true, depth = 0, steps = 0, divergent = false;
  let sumAlpha = 0, nAlpha = 0;
  const back = [], fwd = []; // positions visited, in time order
  const rounds = []; // each doubling: direction and how many steps it added
  function leap(p, v) {
    let r = [p.r[0] + 0.5 * v * eps * p.g[0], p.r[1] + 0.5 * v * eps * p.g[1]];
    const x = [p.x[0] + v * eps * r[0], p.x[1] + v * eps * r[1]];
    const o = lpGrad(x);
    steps++;
    const ok = Number.isFinite(o.lp) && o.g.every(Number.isFinite);
    const g = ok ? o.g : [0, 0];
    r = [r[0] + 0.5 * v * eps * g[0], r[1] + 0.5 * v * eps * g[1]];
    return { x, r, g, lp: ok ? o.lp : -Infinity };
  }
  function build(p, v, j) {
    if (j === 0) {
      const q = leap(p, v);
      (v > 0 ? fwd : back).push(q.x);
      const joint = q.lp - 0.5 * dot(q.r, q.r);
      const nn = logu <= joint ? 1 : 0;
      const ss = logu < DELTA_MAX + joint;
      if (!ss) divergent = true;
      const a = Number.isFinite(joint) ? Math.min(1, Math.exp(joint - joint0)) : 0;
      return { minus: q, plus: q, prop: q, n: nn, s: ss, a, na: 1 };
    }
    let t = build(p, v, j - 1);
    if (!t.s) return t;
    const t2 = build(v < 0 ? t.minus : t.plus, v, j - 1);
    const minus = v < 0 ? t2.minus : t.minus, plus = v < 0 ? t.plus : t2.plus;
    let prop = t.prop;
    const tot = t.n + t2.n;
    if (tot > 0 && rng.unif() < t2.n / tot) prop = t2.prop;
    const d = [plus.x[0] - minus.x[0], plus.x[1] - minus.x[1]];
    const s = t2.s && dot(d, minus.r) >= 0 && dot(d, plus.r) >= 0;
    return { minus, plus, prop, n: tot, s, a: t.a + t2.a, na: t.na + t2.na };
  }
  while (s && depth < maxDepth) {
    const v = rng.unif() < 0.5 ? -1 : 1;
    const before = steps;
    const t = build(v < 0 ? minus : plus, v, depth);
    rounds.push({ v, steps: steps - before });
    if (v < 0) minus = t.minus; else plus = t.plus;
    sumAlpha += t.a; nAlpha += t.na;
    if (t.s && t.n > 0 && rng.unif() < Math.min(1, t.n / n)) chosen = { x: t.prop.x, lp: t.prop.lp, g: t.prop.g };
    n += t.n;
    const d = [plus.x[0] - minus.x[0], plus.x[1] - minus.x[1]];
    s = t.s && dot(d, minus.r) >= 0 && dot(d, plus.r) >= 0;
    depth++;
  }
  return {
    state: chosen, proposal: chosen.x, accepted: chosen !== state,
    alpha: nAlpha ? sumAlpha / nAlpha : 0, // Stan's "accept_stat": what eps is tuned on
    path: [...back.reverse(), state.x, ...fwd], back: back.length, rounds, depth, steps, divergent,
  };
}

export function runNuts({ init, eps, n, seed = 1, lpGrad = lpGradFlu, maxDepth = 10 }) {
  const rng = makeRng(seed);
  let state = initMala(init, lpGrad);
  const chain = [state.x];
  let steps = 0, alpha = 0, div = 0;
  const depths = [];
  for (let i = 1; i < n; i++) {
    const r = nutsStep(state, eps, rng, lpGrad, maxDepth);
    state = r.state; steps += r.steps; alpha += r.alpha; if (r.divergent) div++;
    depths.push(r.depth);
    chain.push(state.x);
  }
  return { chain, steps, meanAlpha: alpha / (n - 1), divergent: div, depths };
}

// Day 8: parallel tempering (Swendsen & Wang 1986; Geyer 1991). K Santas fly
// at once, each in a "warmed" town pi(x)^(1/T): at T = 1 it's the real town,
// and the hotter it gets the flatter the town, so hot Santas wander freely
// over hills and lakes. Each iteration every Santa makes a random-walk hop
// in his own town, then one random pair of neighbouring temperatures offers
// to swap places, accepted with probability
//   min(1, exp((1/T_i - 1/T_j) * (log pi(x_j) - log pi(x_i)))).
// Only the coldest (T = 1) Santa's houses are kept. Cost: K model runs per
// iteration (swaps are free: both heights are already known).
export function ladder(K, Tmax) {
  return Array.from({ length: K }, (_, k) => (K === 1 ? 1 : Math.pow(Tmax, k / (K - 1))));
}

export function initPt(xs, target) {
  return { xs: xs.map((x) => x.slice()), lps: xs.map((x) => target(x)) };
}

// sigmas[k]: random-walk step at temperature k. Returns the new state, which
// hop was accepted at each temperature, and the swap offered (if any).
export function ptStep(state, temps, sigmas, rng, target) {
  const K = temps.length;
  const xs = state.xs.slice(), lps = state.lps.slice(), acc = [];
  for (let k = 0; k < K; k++) {
    const prop = [xs[k][0] + sigmas[k] * rng.norm(), xs[k][1] + sigmas[k] * rng.norm()];
    const lp = target(prop);
    const ok = Math.log(rng.unif()) < (lp - lps[k]) / temps[k];
    if (ok) { xs[k] = prop; lps[k] = lp; }
    acc.push(ok);
  }
  let swap = null;
  if (K > 1) {
    const i = Math.floor(rng.unif() * (K - 1)), j = i + 1;
    const la = (1 / temps[i] - 1 / temps[j]) * (lps[j] - lps[i]);
    const ok = Math.log(rng.unif()) < la;
    if (ok) { [xs[i], xs[j]] = [xs[j], xs[i]]; [lps[i], lps[j]] = [lps[j], lps[i]]; }
    swap = { i, j, accepted: ok };
  }
  return { state: { xs, lps }, acc, swap };
}

export function runPt({ init, temps, sigmas, n, seed = 1, target = logPost, inits = null }) {
  const rng = makeRng(seed);
  let state = initPt(inits || temps.map(() => init), target);
  const chain = [state.xs[0]];
  const K = temps.length, hopAcc = new Array(K).fill(0), swapTry = new Array(Math.max(K - 1, 1)).fill(0), swapAcc = swapTry.slice();
  for (let i = 1; i < n; i++) {
    const r = ptStep(state, temps, sigmas, rng, target);
    state = r.state;
    r.acc.forEach((a, k) => (hopAcc[k] += a));
    if (r.swap) { swapTry[r.swap.i]++; if (r.swap.accepted) swapAcc[r.swap.i]++; }
    chain.push(state.xs[0]);
  }
  return {
    chain, hopAccept: hopAcc.map((a) => a / (n - 1)),
    swapAccept: swapAcc.map((a, k) => (swapTry[k] ? a / swapTry[k] : 0)),
  };
}

// Day 9: the affine-invariant ensemble sampler (Goodman & Weare 2010), as in
// emcee (Foreman-Mackey et al. 2013). A flock of W Santas ("walkers") flies
// at once. To move Santa k, pick another Santa j at random, and propose a
// house on the straight line through both of them:
//   y = x_j + z (x_k - x_j),   z ~ g(z) ∝ 1/sqrt(z) on [1/a, a],
// accepted with probability min(1, z^(d-1) pi(y) / pi(x_k)). The flock's own
// spread sets the step size and shape, so the sampler is unaffected by any
// stretching or shearing of the town (affine invariance). One model run per
// walker moved. Walkers are moved one at a time, in turn.
export function stretchZ(a, rng) {
  const u = rng.unif();
  return ((a - 1) * u + 1) ** 2 / a;
}

export function initEnsemble(xs, target) {
  return { xs: xs.map((x) => x.slice()), lps: xs.map((x) => target(x)) };
}

// Move walker k in place. Returns what happened, for drawing.
export function stretchStep(ens, k, a, rng, target) {
  const W = ens.xs.length, d = ens.xs[k].length;
  let j = Math.floor(rng.unif() * (W - 1));
  if (j >= k) j++;
  const z = stretchZ(a, rng), xk = ens.xs[k], xj = ens.xs[j];
  const prop = xk.map((v, i) => xj[i] + z * (v - xj[i]));
  const lp = target(prop);
  const logAlpha = (d - 1) * Math.log(z) + lp - ens.lps[k];
  const accepted = Math.log(rng.unif()) < logAlpha;
  const old = xk;
  if (accepted) { ens.xs[k] = prop; ens.lps[k] = lp; }
  return { k, j, z, partner: xj, old, proposal: prop, accepted };
}

// n sweeps (each moves every walker once, in turn). walkers[w] is walker w's
// chain of positions, one per sweep.
export function runEnsemble({ inits, a = 2, n, seed = 1, target = logPost }) {
  const rng = makeRng(seed);
  const ens = initEnsemble(inits, target);
  const W = inits.length;
  const walkers = ens.xs.map((x) => [x]);
  let acc = 0;
  for (let i = 1; i < n; i++) {
    for (let k = 0; k < W; k++) if (stretchStep(ens, k, a, rng, target).accepted) acc++;
    for (let k = 0; k < W; k++) walkers[k].push(ens.xs[k]);
  }
  return { walkers, acceptRate: acc / ((n - 1) * W), ens };
}

// Effective sample size of a whole ensemble for one parameter, as emcee
// estimates it: average the walkers' autocorrelation functions, take the
// integrated autocorrelation time tau from that (Geyer's initial positive
// sequence, as in ess() above), and ESS = n W / tau. series[w] = walker w.
export function essEnsemble(series) {
  const W = series.length, n = Math.min(...series.map((s) => s.length));
  const cs = series.map((s) => { const m = mean(s.slice(0, n)); return s.slice(0, n).map((v) => v - m); });
  const v = cs.map((c) => c.reduce((t, x) => t + x * x, 0) / n);
  const rho = (lag) => {
    let r = 0;
    for (let w = 0; w < W; w++) {
      if (v[w] === 0) continue;
      let s = 0; const c = cs[w];
      for (let i = 0; i + lag < n; i++) s += c[i] * c[i + lag];
      r += s / (n * v[w]);
    }
    return r / W;
  };
  let tau = -1;
  for (let k = 0; 2 * k + 1 < n; k++) {
    const pair = rho(2 * k) + rho(2 * k + 1);
    if (pair < 0) break;
    tau += 2 * pair;
  }
  return Math.min(n * W, n * W / Math.max(tau, 1e-8));
}

// ------------------------------------------------ priors, for Day 10 ------
// Sequential Monte Carlo needs the posterior split into a prior it can draw
// from and a likelihood it can raise to a power. For the SIR towns that's the
// half-normal priors and the negative-binomial likelihood. The toy towns have
// no data, so their "prior" is flat over a box holding all their mass, and
// the whole town is the "likelihood". (Outside the box the toy towns have
// less than a millionth of their mass, so this changes nothing visible.)
function halfNormal(rng, m, s) { let v; do { v = m + s * rng.norm(); } while (v <= 0); return v; }
const sirPrior = { logPdf: ([b, g]) => logPrior(b, g), sample: (rng) => [halfNormal(rng, 2, 1), halfNormal(rng, 0.4, 0.5)] };
function boxPrior(box) {
  return {
    logPdf: ([x, y]) => (x < box.b[0] || x > box.b[1] || y < box.g[0] || y > box.g[1] ? -Infinity : 0),
    sample: (rng) => [box.b[0] + rng.unif() * (box.b[1] - box.b[0]), box.g[0] + rng.unif() * (box.g[1] - box.g[0])],
  };
}
GARDENS.flu.prior = sirPrior;
GARDENS.flu.logLik = ([b, g]) => (b <= 0 || g <= 0 ? -Infinity : logLik(b, g));
GARDENS.early.prior = sirPrior;
GARDENS.early.logLik = ([b, g]) => (b <= 0 || g <= 0 ? -Infinity : logLik(b, g, EARLY_DAYS));
GARDENS.banana.prior = boxPrior(GARDENS.banana.truthBounds);
GARDENS.banana.logLik = logPostBanana;
GARDENS.donut.prior = boxPrior({ b: [-3, 3], g: [-3, 3] });
GARDENS.donut.logLik = logPostDonut;
GARDENS.islands.prior = boxPrior(GARDENS.islands.bounds);
GARDENS.islands.logLik = logPostIslands;

// Day 10: sequential Monte Carlo with likelihood tempering (Del Moral, Doucet
// & Jasra 2006; Chopin 2002). A crowd of N Santas starts spread over the
// prior. The town comes into focus in stages, pi_phi ∝ prior × lik^phi, phi
// from 0 to 1. Each stage:
//   1. pick the next phi so the crowd's effective size falls to ess × N
//      (bisection; Jasra et al. 2011),
//   2. weight each Santa by lik^(phi_new - phi_old),
//   3. resample (systematic): good houses get copies, bad ones are dropped,
//   4. move every Santa a few random-walk hops in the new town, with the
//      step shape taken from the crowd's own spread (scaled to keep the
//      acceptance rate near 0.25).
// The product of the average weights estimates the evidence p(y).
// smcInit/smcPhase run it one phase at a time, so the widget can animate it.
export function systematicResample(ws, rng) {
  const N = ws.length, idx = new Array(N);
  let tot = 0; for (const w of ws) tot += w;
  let u = rng.unif() / N, c = ws[0] / tot, i = 0;
  for (let k = 0; k < N; k++) {
    while (u > c && i < N - 1) { i++; c += ws[i] / tot; }
    idx[k] = i; u += 1 / N;
  }
  return idx;
}

function essOf(logw) {
  const m = Math.max(...logw);
  let s = 0, s2 = 0;
  for (const l of logw) { const w = Math.exp(l - m); s += w; s2 += w * w; }
  return s * s / s2;
}

export function smcInit(garden, N, rng, { ess = 0.5, moves = 5 } = {}) {
  const xs = [], lpr = [], ll = [];
  for (let i = 0; i < N; i++) {
    const x = garden.prior.sample(rng);
    xs.push(x); lpr.push(garden.prior.logPdf(x)); ll.push(garden.logLik(x));
  }
  return { garden, N, xs, lpr, ll, w: new Array(N).fill(1 / N), phi: 0, logZ: 0, stage: 0, phase: "weigh", movesLeft: 0, scale: 1, acc: null, evals: N, essTarget: ess, moves, done: false, history: [{ phi: 0, ess: N, acc: null }] };
}

// Particle mean and covariance (weighted).
export function smcMoments(s) {
  let m0 = 0, m1 = 0, W = 0;
  s.xs.forEach((x, i) => { m0 += s.w[i] * x[0]; m1 += s.w[i] * x[1]; W += s.w[i]; });
  m0 /= W; m1 /= W;
  let c00 = 0, c01 = 0, c11 = 0;
  s.xs.forEach((x, i) => { const a = x[0] - m0, b = x[1] - m1; c00 += s.w[i] * a * a; c01 += s.w[i] * a * b; c11 += s.w[i] * b * b; });
  return { mean: [m0, m1], cov: [[c00 / W, c01 / W], [c01 / W, c11 / W]] };
}

// One phase: "weigh" (pick phi, reweight), "resample", or one round of moves.
export function smcPhase(s, rng) {
  if (s.phase === "weigh") {
    if (s.phi >= 1) {                        // finished: keep hopping in the real town (unless hops are off)
      s.done = true;
      if (s.moves === 0) return { phase: "done" };
      s.phase = "move"; s.movesLeft = 1; return smcPhase(s, rng);
    }
    const inc = (dphi) => s.ll.map((l) => (Number.isFinite(l) ? dphi * l : -Infinity));
    let lo = 0, hi = 1 - s.phi;
    if (essOf(inc(hi)) < s.essTarget * s.N) {
      for (let it = 0; it < 50; it++) { const mid = (lo + hi) / 2; essOf(inc(mid)) < s.essTarget * s.N ? (hi = mid) : (lo = mid); }
    } else lo = hi;
    const dphi = Math.max(lo, 1e-12);
    const lw = inc(dphi), m = Math.max(...lw);
    const w = lw.map((l) => Math.exp(l - m));
    s.logZ += m + Math.log(w.reduce((a, b) => a + b, 0) / s.N);
    s.w = w; s.phi = Math.min(1, s.phi + dphi); s.stage++;
    s.phase = "resample";
    s.history.push({ phi: s.phi, ess: essOf(lw), acc: null });
    return { phase: "weigh" };
  }
  if (s.phase === "resample") {
    const idx = systematicResample(s.w, rng);
    s.xs = idx.map((i) => s.xs[i]); s.lpr = idx.map((i) => s.lpr[i]); s.ll = idx.map((i) => s.ll[i]);
    s.w = new Array(s.N).fill(1 / s.N);
    s.unique = new Set(idx).size;
    s.phase = s.moves > 0 ? "move" : "weigh"; s.movesLeft = s.moves;
    return { phase: "resample" };
  }
  // a round of random-walk hops for every Santa, in pi_phi
  const L = chol2(smcMoments(s).cov), c = s.scale * 2.38 / Math.SQRT2;
  let acc = 0;
  for (let i = 0; i < s.N; i++) {
    const z0 = rng.norm(), z1 = rng.norm();
    const prop = [s.xs[i][0] + c * L[0][0] * z0, s.xs[i][1] + c * (L[1][0] * z0 + L[1][1] * z1)];
    const lpr = s.garden.prior.logPdf(prop);
    if (lpr === -Infinity) continue;
    const ll = s.garden.logLik(prop); s.evals++;
    const la = lpr + s.phi * ll - (s.lpr[i] + s.phi * s.ll[i]);
    if (Math.log(rng.unif()) < la) { s.xs[i] = prop; s.lpr[i] = lpr; s.ll[i] = ll; acc++; }
  }
  s.acc = acc / s.N;
  s.scale *= Math.exp(s.acc - 0.25);          // keep the hops a sensible size
  s.history[s.history.length - 1].acc = s.acc;
  if (--s.movesLeft <= 0 && !s.done) s.phase = "weigh";
  return { phase: "move", acc: s.acc };
}

// A whole run, start to finish (phi = 1, resampled and moved).
export function runSmc({ garden, N = 1000, seed = 1, ess = 0.5, moves = 5 }) {
  const rng = makeRng(seed);
  const s = smcInit(garden, N, rng, { ess, moves });
  while (!(s.phi >= 1 && s.phase === "weigh")) smcPhase(s, rng);
  return { xs: s.xs, logZ: s.logZ, stages: s.stage, evals: s.evals, history: s.history, state: s };
}

// Day 11: when Santa can't read the list. The stochastic version of the same
// SIR model (each infection and each recovery happens at a random moment,
// simulated event by event with Gillespie's algorithm; the ODE is its
// average) can be simulated in a blink, but the
// probability of the exact outbreak we saw can't be written down: it's a sum
// over every possible path the epidemic could have taken. Two ways round it:
//   - pseudo-marginal MCMC (Beaumont 2003; Andrieu & Roberts 2009): replace
//     the likelihood with an unbiased estimate from simulations (here a
//     particle filter; Andrieu, Doucet & Holenstein 2010), and keep the
//     estimate at the current house until Santa moves. The chain is then
//     exact, however noisy the estimate.
//   - ABC (Pritchard et al. 1999; Marjoram et al. 2003): simulate a whole
//     outbreak, observation noise and all, and accept only if it looks close
//     enough to the real one.

// Binomial draw by inversion (fine for the few hundred boys here).
export function rbinom(n, p, rng) {
  if (n <= 0 || p <= 0) return 0;
  if (p >= 1) return n;
  if (p > 0.5) return n - rbinom(n, 1 - p, rng);
  const q = 1 - p, s = p / q, a = (n + 1) * s;
  let r = Math.pow(q, n), u = rng.unif(), x = 0;
  while (u > r) { u -= r; x++; if (x >= n) return n; r *= a / x - s; }
  return x;
}

// Gamma(shape k, scale 1) (Marsaglia & Tsang 2000) and Poisson draws, for
// simulating the negative-binomial reporting noise.
export function rgamma(k, rng) {
  if (k < 1) return rgamma(k + 1, rng) * Math.pow(rng.unif(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v;
    do { x = rng.norm(); v = 1 + c * x; } while (v <= 0);
    v = v * v * v;
    const u = rng.unif();
    if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}
export function rpois(lam, rng) {
  if (lam <= 0) return 0;
  if (lam > 500) return Math.max(0, Math.round(lam + Math.sqrt(lam) * rng.norm()));
  let x = 0, p = Math.exp(-lam), s = p;
  const u = rng.unif();
  while (u > s) { x++; p *= lam / x; s += p; }
  return x;
}
export const rnbinom = (mu, rng, phi = PHI) => rpois(rgamma(phi, rng) * mu / phi, rng);

// One day of the outbreak, event by event (Gillespie 1977), in place on the
// arrays S and I at index i. Waiting times are exponential, so stopping at
// the end of the day and carrying on tomorrow is exact.
function sirDay(S, I, i, beta, gamma, rng, N = DATA.N) {
  let s = S[i], c = I[i], t = 0;
  while (c > 0) {
    const ri = beta * s * c / N, R = ri + gamma * c;
    t -= Math.log(rng.unif()) / R;
    if (t > 1) break;
    if (rng.unif() * R < ri) { s--; c++; } else c--;
  }
  S[i] = s; I[i] = c;
}

// One simulated outbreak: boys sick at the end of each day, days 1..nDays.
export function sirSim(beta, gamma, rng, nDays = 14) {
  const S = [DATA.N - 1], I = [1], out = [];
  for (let d = 0; d < nDays; d++) { sirDay(S, I, 0, beta, gamma, rng); out.push(I[0]); }
  return out;
}

// The same, plus reporting noise: a whole fake data set (for ABC).
export function fakeData(beta, gamma, rng, nDays = 14) {
  return sirSim(beta, gamma, rng, nDays).map((m) => rnbinom(m, rng));
}

// Root-mean-square gap, in boys, between a fake data set and the real one.
export function abcDistance(fake, nDays = fake.length) {
  let s = 0;
  for (let i = 0; i < nDays; i++) s += (fake[i] - DATA.inBed[i]) ** 2;
  return Math.sqrt(s / nDays);
}

const nbTerm = (y, m) => { m = Math.max(m, 1e-8); return PHI * Math.log(PHI / (PHI + m)) + y * Math.log(m / (PHI + m)); };

// Bootstrap particle filter (Gordon et al. 1993): P simulated outbreaks run
// side by side; each day every one is weighed by how well it explains that
// day's count, and the crowd is resampled. The product of the average
// weights is an unbiased estimate of the likelihood (same dropped constants
// as logLik). Cost: P simulations. Returns the log of the estimate.
export function pfLogLik(beta, gamma, P, rng, nDays = 14, keep = 0) {
  if (beta <= 0 || gamma <= 0) return { ll: -Infinity, paths: [] };
  let S = new Int32Array(P).fill(DATA.N - 1), I = new Int32Array(P).fill(1);
  const lw = new Float64Array(P), w = new Float64Array(P);
  const hist = keep ? Array.from({ length: P }, () => [1]) : null;
  let ll = 0;
  for (let d = 0; d < nDays; d++) {
    const y = DATA.inBed[d];
    let m = -Infinity;
    for (let i = 0; i < P; i++) { sirDay(S, I, i, beta, gamma, rng); lw[i] = nbTerm(y, I[i]); if (lw[i] > m) m = lw[i]; }
    let tot = 0;
    for (let i = 0; i < P; i++) { w[i] = Math.exp(lw[i] - m); tot += w[i]; }
    ll += m + Math.log(tot / P);
    if (hist) for (let i = 0; i < P; i++) hist[i].push(I[i]);
    if (d < nDays - 1) {
      const idx = systematicResample(w, rng);
      const S2 = new Int32Array(P), I2 = new Int32Array(P);
      for (let i = 0; i < P; i++) { S2[i] = S[idx[i]]; I2[i] = I[idx[i]]; }
      S = S2; I = I2;
      if (hist) { const h = idx.map((j) => hist[j].slice()); for (let i = 0; i < P; i++) hist[i] = h[i]; }
    }
  }
  return { ll, paths: hist ? hist.slice(0, keep) : [] };
}

// The two "dice towns" built on the stochastic model, as log-posterior
// estimators: estimate(x, rng) -> log prior + log likelihood estimate.
export const pfLogPost = (P, nDays = 14) => ([b, g], rng) => {
  const lp = logPrior(b, g);
  return lp === -Infinity ? lp : lp + pfLogLik(b, g, P, rng, nDays).ll;
};
export const abcLogPost = (eps, nDays = 14) => ([b, g], rng) => {
  const lp = logPrior(b, g);
  return lp === -Infinity ? lp : abcDistance(fakeData(b, g, rng, nDays)) <= eps ? lp : -Infinity;
};

// A "noisy list" for any town: the true density times random noise with
// average 1 (log-normal, sd sigma on the log scale), which is what a
// particle filter's estimate looks like (Doucet et al. 2015). Lets every
// town be played with dice, and the exact answer still be known.
export const noisyLogPost = (target, sigma) => (x, rng) => {
  const lp = target(x);
  return lp === -Infinity ? lp : lp + sigma * rng.norm() - 0.5 * sigma * sigma;
};

// Pseudo-marginal Metropolis: Day 1's step with the list replaced by an
// estimate. The estimate at the current house is kept, never refreshed
// (refresh = true does the tempting wrong thing, "Monte Carlo within
// Metropolis", which is not exact).
export function pmStep(state, sigma, rng, estimate, refresh = false) {
  const cur = refresh ? { x: state.x, lp: estimate(state.x, rng) } : state;
  const prop = state.x.map((xi, k) => xi + (Array.isArray(sigma) ? sigma[k] : sigma) * rng.norm());
  const lpProp = estimate(prop, rng);
  const logAlpha = lpProp - cur.lp;
  // from a house with no chance at all (dropped outside the town, or where
  // ABC never gets close), any move is taken until one has some chance
  const accepted = cur.lp === -Infinity || Math.log(rng.unif()) < logAlpha;
  return { state: accepted ? { x: prop, lp: lpProp } : cur, proposal: prop, accepted, alpha: Number.isFinite(logAlpha) ? Math.min(1, Math.exp(logAlpha)) : (accepted ? 1 : 0) };
}

export function runPm({ init, sigma, n, seed = 1, estimate, refresh = false }) {
  const rng = makeRng(seed);
  let state = { x: init.slice(), lp: estimate(init, rng) };
  let tries = 0;
  while (state.lp === -Infinity && tries++ < 1000) state = { x: init.slice(), lp: estimate(init, rng) };
  const chain = [state.x];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const r = pmStep(state, sigma, rng, estimate, refresh);
    state = r.state; if (r.accepted) acc++;
    chain.push(state.x);
  }
  return { chain, acceptRate: acc / (n - 1) };
}

// Day 12: variational inference (Jordan et al. 1999; Blei, Kucukelbir &
// McAuliffe 2017), in the "automatic" form of Kucukelbir et al. (2017):
// Santa stops visiting houses. Instead he lays a stretchy oval, a Gaussian
// q(z) = N(mu, L L^T), over the map and pulls it into the shape that best
// matches the town, by maximising the ELBO,
//   ELBO(q) = E_q[log pi(theta(z)) + log|d theta/dz|] + entropy(q),
// which is the same as minimising KL(q || posterior). Parameters that must
// be positive (beta, gamma) are fitted on the log scale, so the oval is a
// log-normal on the map. Gradients by the reparameterisation trick: draw
// e ~ N(0, I), set z = mu + L e, and the gradient of log pi at z tells mu
// and L which way to move. Adam (Kingma & Ba 2015) takes the steps.
// Cost: S gradients (two model runs each) per iteration. Draws from the
// finished oval are free and independent.
GARDENS.flu.positive = true;
GARDENS.early.positive = true;

export function viTransform(garden) {
  const pos = !!garden.positive;
  return {
    toTheta: (z) => (pos ? [Math.exp(z[0]), Math.exp(z[1])] : z.slice()),
    toZ: (t) => (pos ? [Math.log(t[0]), Math.log(t[1])] : t.slice()),
    // log density and gradient on the z scale, Jacobian included
    lpGradZ(z) {
      if (!pos) return garden.lpGrad(z);
      const t = [Math.exp(z[0]), Math.exp(z[1])], r = garden.lpGrad(t);
      return { lp: r.lp + z[0] + z[1], g: [r.g[0] * t[0] + 1, r.g[1] * t[1] + 1] };
    },
  };
}

// params: [mu0, mu1, w0, l10, w1] with L = [[e^w0, 0], [l10, e^w1]].
export function viInit(garden, init, { fullRank = true, S = 1, lr = 0.05, scale0 = 0.1 } = {}) {
  const tf = viTransform(garden), z0 = tf.toZ(init);
  const span = garden.positive ? [scale0, scale0] : [scale0 * (garden.bounds.b[1] - garden.bounds.b[0]), scale0 * (garden.bounds.g[1] - garden.bounds.g[0])];
  return { garden, tf, fullRank, S, lr, p: [z0[0], z0[1], Math.log(span[0]), 0, Math.log(span[1])], m: [0, 0, 0, 0, 0], v: [0, 0, 0, 0, 0], t: 0, evals: 0, elbo: [], avgFrom: Infinity, pbar: [0, 0, 0, 0, 0], nbar: 0 };
}

export const viL = (p) => [[Math.exp(p[2]), 0], [p[3], Math.exp(p[4])]];
// a point of q, from base noise e (theta scale)
export function viPoint(s, e) {
  const L = viL(s.p);
  return s.tf.toTheta([s.p[0] + L[0][0] * e[0], s.p[1] + L[1][0] * e[0] + L[1][1] * e[1]]);
}

// One Adam step on a noisy ELBO gradient. Returns the ELBO estimate.
export function viStep(s, rng) {
  const L = viL(s.p), grad = [0, 0, 0, 0, 0];
  let elbo = 0, ok = 0;
  for (let k = 0; k < s.S; k++) {
    const e = [rng.norm(), rng.norm()];
    const z = [s.p[0] + L[0][0] * e[0], s.p[1] + L[1][0] * e[0] + L[1][1] * e[1]];
    const r = s.tf.lpGradZ(z); s.evals += 2;
    if (!Number.isFinite(r.lp) || !Number.isFinite(r.g[0]) || !Number.isFinite(r.g[1])) continue;
    ok++;
    elbo += r.lp;
    grad[0] += r.g[0]; grad[1] += r.g[1];
    grad[2] += r.g[0] * e[0] * L[0][0];
    grad[3] += r.g[1] * e[0];
    grad[4] += r.g[1] * e[1] * L[1][1];
  }
  if (!ok) return -Infinity;
  for (let i = 0; i < 5; i++) grad[i] /= ok;
  grad[2] += 1; grad[4] += 1;                 // entropy: d/dw log e^w = 1
  if (!s.fullRank) grad[3] = 0;
  const b1 = 0.9, b2 = 0.999;
  s.t++;
  const lr = s.lr / Math.sqrt(1 + s.t / 1000);  // gentle decay, to settle
  for (let i = 0; i < 5; i++) {
    s.m[i] = b1 * s.m[i] + (1 - b1) * grad[i];
    s.v[i] = b2 * s.v[i] + (1 - b2) * grad[i] * grad[i];
    const mh = s.m[i] / (1 - b1 ** s.t), vh = s.v[i] / (1 - b2 ** s.t);
    s.p[i] += lr * mh / (Math.sqrt(vh) + 1e-8);
  }
  if (s.t > s.avgFrom) { s.nbar++; for (let i = 0; i < 5; i++) s.pbar[i] += (s.p[i] - s.pbar[i]) / s.nbar; }
  const val = elbo / ok + s.p[2] + s.p[4] + 1 + Math.log(2 * Math.PI);
  s.elbo.push(val);
  return val;
}

// n independent draws from the fitted oval, with each one's log importance
// ratio log pi(theta) - log q(theta) (theta scale: Jacobian included), for
// the Pareto k diagnostic. Costs n model runs.
export function viDraws(s, n, rng, target = s.garden.logPost) {
  const L = viL(s.p), det = L[0][0] * L[1][1];
  const xs = [], logw = [];
  for (let i = 0; i < n; i++) {
    const e = [rng.norm(), rng.norm()];
    const z = [s.p[0] + L[0][0] * e[0], s.p[1] + L[1][0] * e[0] + L[1][1] * e[1]];
    const th = s.tf.toTheta(z);
    const logq = -0.5 * (e[0] * e[0] + e[1] * e[1]) - Math.log(2 * Math.PI * det) - (s.garden.positive ? z[0] + z[1] : 0);
    xs.push(th); logw.push(target(th) - logq);
  }
  return { xs, logw };
}

// A whole fit. The noisy steps never quite settle, so the answer is the
// average of the oval's settings over the second half of the run
// (Polyak-Ruppert averaging; Dhaka et al. 2020).
export function runVi({ garden, init, iters = 5000, seed = 1, fullRank = true, S = 1, lr = 0.05, average = true }) {
  const rng = makeRng(seed);
  const s = viInit(garden, init, { fullRank, S, lr });
  if (average) s.avgFrom = Math.floor(iters / 2);
  for (let i = 0; i < iters; i++) viStep(s, rng);
  s.pLast = s.p.slice();
  if (average && s.nbar) s.p = s.pbar.slice();
  return s;
}

// Pareto k-hat (Vehtari et al. 2024; Yao et al. 2018): fit a generalised
// Pareto distribution to the largest importance ratios (Zhang & Stephens
// 2009, as in the R package loo). Below 0.7 the oval is close enough for its
// draws to be trusted (after reweighting); above 0.7, it isn't.
export function paretoK(logw) {
  const S = logw.length, M = Math.ceil(Math.min(0.2 * S, 3 * Math.sqrt(S)));
  const srt = logw.filter(Number.isFinite).sort((a, b) => a - b);
  if (srt.length < S) return Infinity;
  const mx = srt[S - 1], cut = Math.exp(srt[S - M - 1] - mx);
  const x = srt.slice(S - M).map((l) => Math.exp(l - mx) - cut);
  const n = x.length, prior = 3, m = 30 + Math.floor(Math.sqrt(n));
  const xstar = x[Math.floor(n / 4 + 0.5) - 1] || 1e-300;
  const theta = [], lth = [];
  for (let j = 1; j <= m; j++) {
    const th = 1 / x[n - 1] + (1 - Math.sqrt(m / (j - 0.5))) / prior / xstar;
    const a = -th;
    const k = x.reduce((t, v) => t + Math.log1p(a * v), 0) / n;
    theta.push(th); lth.push(n * (Math.log(a / k) - k - 1));
  }
  const lm = Math.max(...lth);
  const ws = lth.map((l) => Math.exp(l - lm)), wt = ws.reduce((a, b) => a + b, 0);
  const thHat = theta.reduce((t, th, j) => t + th * ws[j] / wt, 0);
  const k = x.reduce((t, v) => t + Math.log1p(-thHat * v), 0) / n;
  return (k * n + 0.5 * 10) / (n + 10);
}
