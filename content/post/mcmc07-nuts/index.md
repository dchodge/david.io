---
title: "Day 7: The No-U-Turn Sampler"
subtitle: "🦢🦢🦢🦢🦢🦢🦢 · Santa glides until he notices he's heading home"
summary: "Day 7 of 12: NUTS, the sampler that decides for itself how far to glide, and the engine inside Stan, PyMC and most modern Bayesian epidemic models."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-31T00:00:00+01:00"
lastmod: "2026-12-31T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the seventh day of Christmas, my sampler gave to me: a Santa who knows when to stop, a Santa who glides on momentum, a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

[Yesterday's Santa](/post/mcmc06-hmc/) glided beautifully, but only if somebody told him when to stop. Too few steps and he was back to hopping; too many and he looped round the town and came home again. The best glide was 2 steps in one town and 20 in the next, and every sleigh on the scoreboard needed nine pilot runs to find it.

Today's Santa decides for himself. He glides, keeps an eye on both ends of his path, and stops the moment they start heading back towards each other. Then he picks somewhere along the path to land. Nobody has to tell him $L$.

{{< mcmc-gift to="anyone who wants yesterday's Santa without the guesswork, which is nearly everyone fitting a model in Stan or PyMC" from="Hoffman & Gelman (2014)" inside="Yesterday's push and glide, doubled until it makes a U-turn, then a random landing point on the path" batteries="Yes: one gradient per step of the glide" assembly="One setting, the step size, and Stan tunes even that during warm-up" >}}

{{< mcmc-section tag="Motivation" title="How long should a glide be?" teaser="Long enough to get somewhere, short enough not to come back." open="true" >}}

A glide that's too short wastes the momentum: Santa barely moves, and we're back to a random walk. A glide that's too long wastes the gradients: Santa swings out, turns round and glides home again. The best glide goes about as far as it can before it starts coming back.

The trouble is that "as far as it can" depends on the town. In the small, round home town it's 2 steps. Round the Wreath it's 20. It depends on where you are, too. On Candy Cane Lane a glide through the fat bottom of the cane has room to run, but up in the narrow arms it turns round almost immediately. A fixed $L$ is a compromise everywhere.

So instead of fixing $L$, let each glide decide for itself when it has started to come back.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Double until it turns" teaser="Glide both ways in time, doubling each round, and stop at the first U-turn." open="true" >}}

The No-U-Turn Sampler (Hoffman & Gelman 2014) keeps yesterday's push and leapfrog steps, but builds the glide in rounds:

1. Push: draw a fresh momentum $p \sim N(0, I)$, as yesterday.
2. Double, in a random direction. Toss a coin for forwards or backwards in time, then extend the path from that end by 1 step, then 2, then 4, then 8, and so on. Gliding backwards is just running the leapfrog steps with $-\varepsilon$.
3. Watch for a U-turn. After each round, look at the two ends of the path, $\theta^-$ and $\theta^+$, and their momenta. If either end is moving back towards the other,
$$(\theta^+ - \theta^-)\cdot p^- < 0 \quad\text{or}\quad (\theta^+ - \theta^-)\cdot p^+ < 0,$$
then carrying on would only bring the ends closer together, so stop. (The same check is also made inside every sub-path, so a U-turn halfway through a round is caught too.)
4. Pick a landing point on the path, favouring the newest half, and only ever choosing points whose energy is close enough to the start's.

{{< figure src="fig1-doubling.svg" alt="A NUTS glide in the home town, built in four rounds of 1, 2, 4 and 8 steps going backwards and forwards, curving round the middle of town; Santa lands at one point on it" caption="**Figure 1.** One move. Four rounds of doubling, in random directions (1, 2, 4 and 8 steps), build a path that curves right round the middle of town. When its two ends start to head back towards each other, the doubling stops and Santa lands somewhere on the path." >}}

Why the doubling, the coin tosses and the careful choice of landing point? Because the glide has to be **reversible**. If Santa could glide from A to B and stop, then gliding from B with the reversed momentum has to be able to build the same path and stop in the same place, or the sampler would favour some parts of town over others. Building the path in doublings, in random directions, makes that work, and choosing the landing point in the right way keeps the answer exact. The details are fiddly, which is why almost nobody writes their own.

There's no $L$ to tune. The step size $\varepsilon$ is tuned to an average **acceptance statistic** of about 0.8, Stan's default (`adapt_delta`). Hoffman & Gelman also gave a way to do that automatically during warm-up (dual averaging), and Stan learns a mass matrix at the same time, as on Day 6.

Each glide costs as many steps as it took, anywhere from 1 to 1,023. Unlike yesterday, every step needs the height as well as the slope, because the landing point is chosen by energy all along the path.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch the glides grow and shrink on their own." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **Press Play in the home town.** The blue line is the whole path Santa explored this move, forwards and backwards in time; he lands on one point of it. Most glides take 3 steps here, which is what yesterday's nine pilot runs found the hard way.
2. **"Tiny steps (ε = 0.01)".** The glides get longer (about 12 steps instead of 3) but cover about the same ground. NUTS decides how *far* to glide, not how many steps to take, so it fits the glide to the town whatever the step size. The bill goes up, though: per model run it's about six times worse.
3. **"The Long Lane".** The glides now run along the lane. Watch the divergence counter climb: about a quarter of the glides run off the bottom of the town into γ < 0.
4. **"Leash too short (2 doublings)".** Cap the glide at 3 steps and it can't run along the lane any more. Effective draws per glide drop fourfold. Stan's version of this cap is `max_treedepth`, and its warning means just this.
5. **"Candy Cane Lane".** Watch how the glides shrink as Santa climbs an arm and grow again when he comes back to the bottom of the cane.
6. **"The Wreath".** Long glides all the way round the ring.
7. **"Two Villages".** Each village is small and round, so the U-turn comes quickly and Santa never gets anywhere near the lake.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Forty lines of R, or one line of Stan." >}}

The algorithm is recursive, which makes it short to write and fiddly to read. In R, with `log_post` and `grad_log_post` from Day 5:

```r
nuts <- function(log_post, grad_log_post, init, n_iter, eps, max_depth = 10) {
  d <- length(init)
  chain <- matrix(NA, n_iter, d)
  chain[1, ] <- x <- init
  leapfrog <- function(x, r, v) {         # one step, forwards (v = 1) or back (v = -1)
    r <- r + v * eps / 2 * grad_log_post(x)
    x <- x + v * eps * r
    r <- r + v * eps / 2 * grad_log_post(x)
    list(x = x, r = r)
  }
  no_u_turn <- function(t) { dx <- t$xp - t$xm; sum(dx * t$rm) >= 0 && sum(dx * t$rp) >= 0 }
  build <- function(x, r, log_u, v, j) {  # a path of 2^j steps from (x, r)
    if (j == 0) {
      s <- leapfrog(x, r, v)
      joint <- log_post(s$x) - sum(s$r^2) / 2
      if (is.na(joint)) joint <- -Inf
      return(list(xm = s$x, rm = s$r, xp = s$x, rp = s$r, x1 = s$x,
                  n = as.numeric(log_u <= joint), ok = log_u < 1000 + joint))
    }
    t <- build(x, r, log_u, v, j - 1)                  # first half
    if (!t$ok) return(t)
    if (v < 0) { t2 <- build(t$xm, t$rm, log_u, v, j - 1); t$xm <- t2$xm; t$rm <- t2$rm }
    else       { t2 <- build(t$xp, t$rp, log_u, v, j - 1); t$xp <- t2$xp; t$rp <- t2$rp }
    if (t2$n > 0 && runif(1) < t2$n / (t$n + t2$n)) t$x1 <- t2$x1
    t$ok <- t2$ok && no_u_turn(t)
    t$n <- t$n + t2$n
    t
  }
  for (i in 2:n_iter) {
    r0 <- rnorm(d)                                     # push
    log_u <- log_post(x) - sum(r0^2) / 2 - rexp(1)     # energy bar for landing points
    t <- list(xm = x, rm = r0, xp = x, rp = r0); n <- 1; ok <- TRUE; j <- 0
    while (ok && j < max_depth) {
      v <- sample(c(-1, 1), 1)                         # double, in a random direction
      if (v < 0) { s <- build(t$xm, t$rm, log_u, v, j); t$xm <- s$xm; t$rm <- s$rm }
      else       { s <- build(t$xp, t$rp, log_u, v, j); t$xp <- s$xp; t$rp <- s$rp }
      if (s$ok && runif(1) < s$n / n) x <- s$x1        # maybe land in the new half
      n <- n + s$n
      ok <- s$ok && no_u_turn(t)                       # stop at the first U-turn
      j <- j + 1
    }
    chain[i, ] <- x
  }
  chain
}
```

(It works out the gradient twice per step to keep things readable; caching it halves the cost.)

In practice nobody writes that. You write the model in Stan and let it do everything else, including tuning $\varepsilon$, learning a mass matrix and reporting diagnostics. Here is the home town as a Stan program, `sir.stan`:

```stan
functions {
  vector sir(real t, vector u, real beta, real gamma, real N) {
    real infections = beta * u[1] * u[2] / N;
    return [-infections, infections - gamma * u[2]]';
  }
}
data {
  int<lower=1> n_days;
  array[n_days] int<lower=0> in_bed;
  real N;
}
parameters {
  real<lower=0> beta;                     // <lower=0> removes the wall: see below
  real<lower=0> gamma;
}
model {
  array[n_days] vector[2] u = ode_rk45(sir, [N - 1, 1]', 0,
                                       linspaced_array(n_days, 1, n_days), beta, gamma, N);
  beta ~ normal(2, 1);
  gamma ~ normal(0.4, 0.5);
  for (t in 1:n_days) in_bed[t] ~ neg_binomial_2(fmax(u[t][2], 1e-8), 10);
}
```

Fitting it from R with `cmdstanr`:

```r
library(cmdstanr)
fit <- cmdstan_model("sir.stan")$sample(
  data = list(n_days = 14, N = 763,
              in_bed = c(3, 8, 26, 76, 225, 298, 258, 233, 189, 128, 68, 29, 14, 4)),
  chains = 4, parallel_chains = 4
)
fit$summary(c("beta", "gamma"))
fit$diagnostic_summary()    # divergences, max tree depth hits, energy
```

and from Python with `cmdstanpy`:

```python
from cmdstanpy import CmdStanModel

fit = CmdStanModel(stan_file="sir.stan").sample(
    data={"n_days": 14, "N": 763,
          "in_bed": [3, 8, 26, 76, 225, 298, 258, 233, 189, 128, 68, 29, 14, 4]},
    chains=4,
)
print(fit.summary().loc[["beta", "gamma"]])
print(fit.diagnose())       # divergences, max tree depth hits, energy
```

Stan's sampler is a refined NUTS: it picks the landing point along the whole path rather than with the slice-style rule above (Betancourt 2017), but the idea is the same. PyMC (`pm.sample()`), NumPyro (`numpyro.infer.NUTS`), BlackJAX (`blackjax.nuts`), Turing.jl and `brms` (which writes Stan for you) also use NUTS by default.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="NUTS tells you a lot. Read it." >}}

{{< figure src="fig2-candy-lengths.svg" alt="Candy Cane Lane with NUTS samples coloured by glide length: long glides in the fat bottom of the cane, short ones up the arms" caption="**Figure 2.** NUTS changes its glide length as it goes. On Candy Cane Lane, glides from the fat bottom of the cane average 7.8 steps; glides from partway up the arms average 3.9, and higher up hardly more than one. Yesterday's fixed L had to pick one, and suited neither." >}}

- **Divergences still mean trouble.** NUTS uses the same leapfrog steps as Day 6, so a step that's too big for the local curvature still blows up. Stan counts these as "divergent transitions after warmup". Treat even a handful as a reason to look closer. The fix is the same as yesterday: raise `adapt_delta` (which shrinks $\varepsilon$) or, better, reparameterise.
- Walls make glides stop. On the Long Lane, 27% of glides run off the bottom of the town into γ < 0 and have to stop there (Figure 3). The answer is still right, but every truncated glide is wasted effort. Stan avoids this automatically: declaring `real<lower=0> gamma` makes it sample $\log\gamma$ behind the scenes, where there's no wall. Our widget and scoreboard run on raw γ, so you see the problem.
- **"Maximum tree depth reached" is about efficiency, not correctness.** If the glide keeps doubling without a U-turn it's stopped at $2^{10} - 1 = 1{,}023$ steps by default. The answer stays right, but slow. It usually means the posterior is long and thin in some direction a mass matrix hasn't captured.
- Candy Cane Lane gets closer but is still ✗. Shorter glides in the arms help, and the spread in $y$ comes out at 1.6 (truth 1.87; yesterday 1.2). But dozens to hundreds of divergences per sleigh, and $\hat{R} = 1.012$, say the arms still aren't fully explored, and they're right.
- Two Villages is ✗. Each village is small and round, so the U-turn comes after a couple of steps, nowhere near the lake. $\hat{R} = 4.6$.

{{< figure src="fig3-wall.svg" alt="The Long Lane, with NUTS samples along the ridge and red crosses where glides ran into the wall at γ = 0" caption="**Figure 3.** The wall on the Long Lane. A quarter of glides run off the bottom of the town (γ < 0) and have to stop, including some that start high up the lane: a glide that runs along a long lane goes a long way. Sampling log γ removes the wall, which is what Stan does whenever you declare a lower bound." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers, with nothing to tune but the step size." >}}

In the home town, 6,000 glides with ε = 0.048 (mean acceptance statistic 0.79, 2.6 steps per glide) give:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.64–1.82 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.61–2.14 |
| R₀ = β/γ | 3.21 | 2.80–3.72 |

Seven Santas, one answer.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Never the best, never far off, with nothing to tune." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/). Each sleigh gets pilot runs to choose its step size only. Every step needs both the height and the slope, which count as two model runs under our rules.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | 107 | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |
| Day 4: Slice (w = 1) | 66 | 1.9 | 0.8 | 2.2 | ✗ |
| Day 5: MALA (tuned ε) | 187 | 2.6 | ✗ | 0.9 | ✗ |
| Day 6: HMC (tuned ε and L) | **238** | 21 | ✗ | **19** | ✗ |
| Day 7: NUTS (tuned ε) | 120 | 5.9 | ✗ | 6.1 | ✗ |

On these numbers NUTS loses to yesterday's Santa everywhere, by a factor of two to four. Part of that is the bill: every step costs two model runs here, against one for most of HMC's steps. With automatic differentiation the height comes almost free with the slope, and NUTS's scores would roughly double. The rival also had help. HMC's sleighs each ran nine pilot runs to choose L, uncounted, whereas in a real model with 50 parameters there is no single right L to find, and nobody runs those pilots. And the Long Lane wall stops a quarter of NUTS's glides early, which Stan's log transform would remove.

The case for NUTS is that it gets close to a perfectly tuned HMC with no tuning at all. Its glides were 2.6 steps in the home town (where HMC's pilots chose 2) and about 21 round the Wreath (where they chose 13 to 20). On Candy Cane Lane it varies its glides within one town, which no fixed L can do. This is why it's the default in almost every modern probabilistic programming language.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="The default, for good reason." >}}

Reach for NUTS when:

- You're fitting a continuous model and can write it in Stan, PyMC, NumPyro or Turing. It's the default in all of them. For ODE-based transmission models with a dozen or a few hundred parameters, it's usually the first thing to try.
- You want diagnostics. Divergences, tree-depth warnings and energy plots point at specific problems, often in specific parameters.
- You don't know the posterior's shape in advance, which is always.

Look elsewhere when:

- There's no gradient: discrete parameters, stochastic simulators, black-box code. (Stan can't take discrete parameters at all; you have to sum them out.)
- Every model run is very expensive. NUTS might need hundreds of gradients per draw in a hard posterior. If one model run takes a minute, that's a long night.
- There are separate modes. Like every Santa so far, NUTS glides within one village, and its U-turn rule if anything makes things worse: in a small, round village it turns round long before it could reach the lake.

Seven Santas, then, and not one has crossed the frozen lake to the other village. Each looks for good houses where it already is. What if some of the sleighs didn't care so much about good houses, and could hand over what they'd found?... Tomorrow's door: no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From the original paper to the sampler inside Stan." >}}

- Hoffman, M. D. & Gelman, A. (2014). The No-U-Turn Sampler: adaptively setting path lengths in Hamiltonian Monte Carlo. *Journal of Machine Learning Research*, 15, 1593–1623. [jmlr.org/papers/v15/hoffman14a](https://jmlr.org/papers/v15/hoffman14a.html)
- Betancourt, M. (2017). A conceptual introduction to Hamiltonian Monte Carlo. [arXiv:1701.02434](https://arxiv.org/abs/1701.02434)
- Carpenter, B., Gelman, A., Hoffman, M. D., et al. (2017). Stan: a probabilistic programming language. *Journal of Statistical Software*, 76(1). [doi:10.18637/jss.v076.i01](https://doi.org/10.18637/jss.v076.i01)
- Grinsztajn, L., Semenova, E., Margossian, C. C. & Riou, J. (2021). Bayesian workflow for disease transmission modeling in Stan. *Statistics in Medicine*, 40(27), 6209–6234. [doi:10.1002/sim.9164](https://doi.org/10.1002/sim.9164)
- Vehtari, A., Gelman, A., Simpson, D., Carpenter, B. & Bürkner, P.-C. (2021). Rank-normalization, folding, and localization: an improved R̂ for assessing convergence of MCMC. *Bayesian Analysis*, 16(2), 667–718. [doi:10.1214/20-BA1221](https://doi.org/10.1214/20-BA1221)

{{< mcmc-end >}}

*Happy New Year's Eve, and see you tomorrow.* 🎄
