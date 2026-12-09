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

// The registry every widget and figure script uses. Bounds use keys b (x-axis)
// and g (y-axis) for every garden.
export const GARDENS = {
  flu: {
    name: "Home town (full outbreak)", logPost, bounds: BOUNDS,
    labels: ["β (transmission rate)", "γ (recovery rate)"], short: ["β", "γ"],
    start: [1.42, 0.74], curve: true, nDays: 14,
  },
  early: {
    name: "The Long Lane (first 5 days)", logPost: logPostEarly, bounds: { b: [0.9, 2.9], g: [0.0, 1.4] },
    labels: ["β (transmission rate)", "γ (recovery rate)"], short: ["β", "γ"],
    start: [2.6, 0.25], curve: true, nDays: EARLY_DAYS,
  },
  banana: {
    name: "Candy Cane Lane", logPost: logPostBanana, bounds: { b: [-3.5, 3.5], g: [-2.2, 6] },
    labels: ["x", "y"], short: ["x", "y"], start: [-3, 5],
  },
  donut: {
    name: "The Wreath", logPost: logPostDonut, bounds: { b: [-3, 3], g: [-3, 3] },
    labels: ["x", "y"], short: ["x", "y"], start: [2.5, 2.5],
  },
  islands: {
    name: "Two Villages", logPost: logPostIslands, bounds: { b: [-4, 4], g: [-3.5, 3.5] },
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

// ------------------------------------------------------------ the truth -----
// In 2D we can afford the map: grid moments give the true posterior mean and
// sd, so every sampler can be checked, not just timed.
export function truth(garden, n = 300) {
  const { bounds } = garden;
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
