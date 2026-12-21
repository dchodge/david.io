---
title: "Day 12: Variational inference"
subtitle: "🥁🥁🥁🥁🥁🥁🥁🥁🥁🥁🥁🥁 · Santa visits no houses at all: he lays an oval over the map and pulls it into shape"
summary: "Day 12 of 12: variational inference, which swaps sampling for optimisation, fitting a Gaussian to the posterior. Fast, and in the home town as good as MCMC; elsewhere confidently wrong, and the usual check can't always tell."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2027-01-05T07:00:00+01:00"
lastmod: "2027-01-05T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the twelfth day of Christmas, my sampler gave to me: a Santa who draws an oval, a Santa who rolls the dice, a Santa crowd that comes into focus, a Santa who flies in a flock, a Santa with warm helpers, a Santa who knows when to stop, a Santa who glides on momentum, a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

All eleven Santas so far have answered the same way, by visiting thousands of houses and counting where they spent their time. However clever the visiting (leaning uphill, gliding, flocking, crowding), the answer is always a pile of visits, and a pile of visits takes time to build.

Today's Santa doesn't visit. He takes a stretchy oval, lays it on the map, and pulls it, a little at a time, until it covers the town as well as an oval can. Then he reads the answer off the oval. It's quick, because it's an optimisation problem instead of a sampling one, and it's how most very large Bayesian models are fitted today. It isn't MCMC at all, which makes it the outsider on the last day.

The weak point is the phrase "as well as an oval can".

{{< mcmc-gift to="anyone with a huge model, a huge data set, or no time" from="Jordan, Ghahramani, Jaakkola & Saul (1999); Kucukelbir, Tran, Ranganath, Gelman & Blei (2017)" inside="A stretchy oval, and a way to pull it into shape" batteries="Yes: the gradient of the log posterior" assembly="A step size, how long to pull for, and what shape of oval" >}}

{{< mcmc-section tag="Motivation" title="Fit, don't sample" teaser="If the posterior looks roughly like a Gaussian, find the best Gaussian." open="true" >}}

The home town looks a lot like an oval: one hill, gently tilted. If we knew which oval, a Gaussian with some centre and some spread and tilt, we'd be done. Its mean and spread would be our answer, and drawing from it is free: it needs no model runs and every draw is independent.

So turn inference into a search. Among all ovals, find the one closest to the posterior. A search can be fast because it heads straight for the answer, and with gradients it takes a few hundred steps.

This is **variational inference** (VI). The "automatic" version used here (ADVI; Kucukelbir et al. 2017) is in Stan and PyMC, and the same idea, in many flavours, runs the very large models in machine learning.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Pull the oval into shape" teaser="Maximise the ELBO, one noisy gradient at a time." open="true" >}}

The oval is a Gaussian, $q(z) = N(\mu, LL^\top)$: a centre $\mu$, and a lower-triangular matrix $L$ that sets the widths and the tilt. β and γ must be positive, so the oval lives on the log scale, $z = (\log\beta, \log\gamma)$, which makes it a slightly lopsided oval on the map. For the toy towns, $z$ is just $(x, y)$.

"Closest" is measured by the Kullback–Leibler divergence $\mathrm{KL}(q \,\|\, \pi)$: the average, over the oval, of how much more likely each point is under the oval than under the posterior. We can't compute that directly, because it needs the posterior's normalising constant. But it differs from something we *can* compute only by that constant:

$$\mathrm{ELBO}(q) = \mathbb{E}_{q}\big[\log \pi(\theta)\big] + \mathrm{entropy}(q) = \log p(y) - \mathrm{KL}(q \,\|\, \pi).$$

Here $\pi$ is the unnormalised posterior (prior × likelihood, plus a log-scale correction for β and γ). Maximise the **evidence lower bound** (ELBO), and you minimise the divergence. Its two terms pull in opposite directions: the first wants the oval sitting where the posterior is high, the second wants it as spread out as possible.

To pull the oval, draw a point from it: $\varepsilon \sim N(0, I)$, $z = \mu + L\varepsilon$. Ask the town which way is uphill there: $g = \nabla \log\pi(z)$, Day 5's batteries. Then:

- nudge the centre along $g$: the oval slides uphill;
- nudge the shape along $g\,\varepsilon^\top$, plus a push outwards from the entropy term: the oval stretches where the town is wide, and shrinks where it's narrow.

This is the **reparameterisation trick**: write the random point as a smooth function of the oval's settings, and gradients flow through it. One random point per step gives a noisy gradient, so the steps are taken by a stochastic optimiser, Adam (Kingma & Ba 2015). The steps never quite settle, because the gradient is always noisy, so the answer is the oval's settings averaged over the second half of the run (Dhaka et al. 2020).

Figure 1 shows it in the home town. Starting far out of town, by step 40 the oval has found the hill but has the wrong shape; by step 150 it's nearly there. Its centre was within 0.2 standard deviations of the true posterior mean by step 475: about a thousand model runs.

{{< figure src="fig1-fit.svg" alt="Four small maps of the home town; a red cloud starts in the top left corner, moves onto the hill tilted the wrong way, then sits on the hill matching its shape" caption="**Figure 1.** The oval settling on the home town. At step 40 it's on the hill, tilted the wrong way, with an ELBO of −420; by step 150 the ELBO is −406 and the oval nearly matches the town. The final oval is the average over steps 2,500 to 5,000. Each step costs one gradient, two model runs." >}}

Each step costs one gradient (counted as two model runs, as on Day 5). The scoreboard's fits use 5,000 steps: 10,000 model runs. After that, draws from the oval cost nothing.

The direction of the divergence makes a difference. VI minimises $\mathrm{KL}(q\,\|\,\pi)$, not $\mathrm{KL}(\pi\,\|\,q)$, and $\mathrm{KL}(q\,\|\,\pi)$ punishes the oval for putting weight where the posterior has none, and doesn't mind the oval missing parts of the posterior. So the oval would rather sit snugly inside one part of the town than stretch across a lake (Figure 2). It's **mode-seeking**, and its spread is usually too small. The other way round, $\mathrm{KL}(\pi\,\|\,q)$, gives the oval that matches the posterior's mean and spread, lake and all; but computing it needs draws from the posterior, which is what we were trying to avoid.

{{< figure src="fig2-villages.svg" alt="Left: a one-dimensional two-village town; the VI Gaussian sits on the bigger village only; the other Gaussian is broad and covers both. Right: Two Villages map with four fitted ovals, two on each village" caption="**Figure 2.** Mode-seeking. Left: one street through Two Villages. The best oval by VI's measure (red) sits on one village, a little taller than it, and ignores the other; the best oval the other way round (blue, dashed) has the right mean and spread but puts much of its weight in the empty middle. Right: four VI fits from the scoreboard's starts (×). The two fits started near the left end settle in the small village; the other two in the big one. Each is a confident, tight oval, and each is wrong." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch the oval stretch, slide and tilt, and then watch it fail." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **"Home town".** The oval slides onto the hill and settles in a few hundred steps. Watch the ELBO climb and then wobble: the gradient is always noisy. On the right, epidemic curves drawn from the oval close in on the data.
2. **"The Long Lane".** The oval stretches along the lane, but only partway. The lane is curved, and an oval can't bend. It covers about half the lane's real length, and Pareto k̂ (see the gotchas) is usually above 0.7.
3. **"Long Lane, mean-field".** Same town, but an oval that can't tilt: its axes must line up with β and γ. It can't lie along a diagonal lane, so it shrinks to a small blob in the middle, a fifth to a third of the right width. Watch k̂: it doesn't always notice.
4. **"Two Villages".** Click near one village or the other to start the oval there. It settles in whichever is nearer, and never finds the other. Pareto k̂ stays low throughout.
5. **"The Wreath"** and **"Candy Cane Lane".** An oval on a ring, an oval on a banana. It picks a piece of each.
6. **"Too big a step (0.5)".** Too eager. In the home town the oval overshoots, slides off down the γ axis, and collapses towards γ = 0. It still looks like a tidy oval; the ELBO and k̂ are what tell you something is wrong.
7. **"Smoother steps (S = 20)".** Twenty draws per step: a much less noisy gradient, at twenty times the cost per step.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Thirty lines with Day 5's gradient. Or one function call." >}}

In R, with Day 1's `log_post` and Day 5's `grad_log_post`, for parameters that must be positive:

```r
advi <- function(grad_log_post, init, n_iter = 5000, lr = 0.05) {
  d <- length(init); lo <- lower.tri(diag(d))
  grad_z <- function(z) grad_log_post(exp(z)) * exp(z) + 1     # log scale, Jacobian included
  mu <- log(init); w <- rep(log(0.1), d); off <- rep(0, sum(lo)) # centre, log widths, tilts
  par <- c(mu, w, off); m <- v <- keep <- 0 * par
  for (t in 1:n_iter) {
    L <- diag(exp(w), d); L[lo] <- off
    e <- rnorm(d); z <- as.vector(mu + L %*% e)                  # a random point of the oval
    g <- grad_z(z)                                               # which way is uphill there
    G <- outer(g, e) * lower.tri(diag(d), diag = TRUE)
    grad <- c(g, diag(G) * exp(w) + 1, G[lo])                    # + 1: the entropy's push
    m <- 0.9 * m + 0.1 * grad; v <- 0.999 * v + 0.001 * grad^2   # Adam
    step <- lr / sqrt(1 + t / 1000)
    par <- par + step * (m / (1 - 0.9^t)) / (sqrt(v / (1 - 0.999^t)) + 1e-8)
    mu <- par[1:d]; w <- par[d + 1:d]; off <- par[-(1:(2 * d))]
    if (t > n_iter / 2) keep <- keep + par / (n_iter / 2)        # average the second half
  }
  mu <- keep[1:d]; L <- diag(exp(keep[d + 1:d]), d); L[lo] <- keep[-(1:(2 * d))]
  list(mu = mu, L = L, draw = function(n) exp(t(mu + L %*% matrix(rnorm(n * d), d))))
}
fit <- advi(grad_log_post, init = c(1.42, 0.74))
draws <- fit$draw(4000)                                          # free
```

And in Python:

```python
import numpy as np

def advi(grad_log_post, init, n_iter=5000, lr=0.05, rng=np.random.default_rng()):
    d = len(init); lo = np.tril_indices(d, -1)
    grad_z = lambda z: grad_log_post(np.exp(z)) * np.exp(z) + 1   # log scale, Jacobian included
    par = np.concatenate([np.log(init), np.full(d, np.log(0.1)), np.zeros(len(lo[0]))])
    m = np.zeros_like(par); v = np.zeros_like(par); keep = np.zeros_like(par)
    def unpack(p):
        L = np.diag(np.exp(p[d:2 * d])); L[lo] = p[2 * d:]
        return p[:d], L
    for t in range(1, n_iter + 1):
        mu, L = unpack(par)
        e = rng.standard_normal(d); z = mu + L @ e                # a random point of the oval
        g = grad_z(z)                                             # which way is uphill there
        G = np.tril(np.outer(g, e))
        grad = np.concatenate([g, np.diag(G) * np.diag(L) + 1, G[lo]])   # + 1: the entropy's push
        m = 0.9 * m + 0.1 * grad; v = 0.999 * v + 0.001 * grad ** 2      # Adam
        step = lr / np.sqrt(1 + t / 1000)
        par = par + step * (m / (1 - 0.9 ** t)) / (np.sqrt(v / (1 - 0.999 ** t)) + 1e-8)
        if t > n_iter / 2: keep += par / (n_iter / 2)             # average the second half
    mu, L = unpack(keep)
    return mu, L, lambda n: np.exp(mu + rng.standard_normal((n, d)) @ L.T)
```

Delete the `exp` and the `+ 1` in `grad_z` for parameters that can be negative.

In Stan, use `$variational()` in `cmdstanr` (`algorithm = "fullrank"` or `"meanfield"`), and Stan's newer `$pathfinder()` (Zhang et al. 2022), a quicker, more robust relative. In PyMC, `pm.fit(method="advi")` or `"fullrank_advi"`. More generally in Python, NumPyro and Pyro make VI with any shape of $q$ routine. For checking a fit, `loo::psis()` in R and `arviz.psislw()` in Python compute Pareto k̂.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="An oval always looks converged. Ask how wrong it is, not whether it's settled." >}}

A fitted oval has no chain, so there's no trace to inspect and no R̂ within a fit. Two checks remain.

First, run it from several starts. Four fits from four scattered starts should give the same oval. In Two Villages they don't (Figure 2): R̂ across the four sets of draws is 5.2.

Second, compute Pareto k̂. Draw a few thousand points from the oval and compute importance ratios $\pi(\theta)/q(\theta)$: how much more likely each point is under the posterior than under the oval. If the oval is a good fit, the ratios are all about the same. If the oval misses part of the posterior, a few ratios are huge. Fit a generalised Pareto distribution to the largest ratios: its shape, $\hat k$, measures how heavy their tail is (Yao et al. 2018; Vehtari et al. 2024). Below 0.7, the oval is close enough for its draws to be trusted, after reweighting; above 0.7, it isn't.

{{< figure src="fig4-rudolph.svg" alt="Scatter of Pareto k-hat against the oval's spread divided by the true spread for 20 fits. Home-town fits sit near 1; Long Lane near 0.5; Candy Cane Lane and Wreath fits below 0.4 with k-hat above 0.7; Two Villages fits at 0.24 with k-hat near 0" caption="**Figure 3.** The Rudolph check for ovals. Four fits per town, from the scoreboard's starts, 4,000 draws each. Across: Pareto k̂; up: the oval's spread as a fraction of the truth (the worse of the two parameters). k̂ flags most of the Wreath and Candy Cane Lane fits (one of each sits right at 0.7). It passes three of the four home-town fits and wrongly flags the fourth (k̂ = 1.01, spread 98% of the truth). It passes two Long Lane fits that are about half as wide as they should be. And it passes all four Two Villages fits, which have a quarter of the right spread." >}}

- **k̂ only sees where the oval goes.** Importance ratios are computed at draws from the oval. If the oval never visits the second village, nothing tells k̂ it's there. Every Two Villages fit had k̂ below 0.15 (Figure 3). Several starts are the only defence.
- k̂ is strict about tails, and noisy. Over four home-town fits, all within 4% of the right spread, k̂ ranged from 0.45 to 1.01. Fitted to the very largest ratios, it reacts to the oval's tails being a little too light. Use more draws if the decision is close.
- Ovals can't bend, so use full-rank. A mean-field oval, whose axes must line up with the parameters, is the default in some software, and it can't follow a correlation. On the Long Lane it was a fifth of the right width (Figure 4). Full-rank can tilt, and did better, but at 57% of the width it's still wrong.
- **The spread is usually too small.** Mode-seeking means VI errs towards overconfidence: in every failing town here the oval was too narrow, never too wide. This is the dangerous direction, especially for decisions based on the uncertainty.
- Watch the step size. Too big, and the oval can slide off the map: at a step size of 0.5, the home-town oval collapsed towards γ = 0. Too small, and it takes forever.
- Don't stop at the first plateau. The ELBO is noisy, and a rule like "stop when it changes by less than 1%" can stop long before the oval has its right shape (Yao et al. 2018). Fit for longer than you think, average the end of the run, and compare fits from several starts.

{{< figure src="fig3-meanfield.svg" alt="Two maps of the Long Lane, a long diagonal ridge. Left: a tilted oval covering the middle half of the ridge. Right: a small round blob in the middle of the ridge" caption="**Figure 4.** Can the oval tilt? The Long Lane, fitted from the scoreboard's first start. Left, full-rank: the oval lies along the lane but covers only its middle, with 57% of the true spread in β and 53% in γ. Right, mean-field: a blob, with about a fifth of the true spread. k̂ flags both, but only just for the full-rank fit (0.71)." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="In the home town, the same answer as MCMC, for 10,000 model runs." >}}

One fit, 5,000 steps (10,000 model runs), then 20,000 free draws from the oval:

| Parameter | VI: mean | 95% interval | MCMC (Day 10): mean | 95% interval |
|---|---|---|---|---|
| β (per day) | 1.73 | 1.65–1.82 | 1.73 | 1.65–1.81 |
| γ (per day) | 0.54 | 0.47–0.62 | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.62–2.13 | 1.86 | 1.61–2.15 |
| R₀ = β/γ | 3.23 | 2.80–3.70 | 3.22 | 2.80–3.72 |

To two decimals, this matches the samplers. Pareto k̂ for this fit was 0.36. In the home town, an oval is a very good description of the posterior, and VI gets there with a fraction of the work.

The ELBO comes with a bonus too. On the same scale as Day 10's evidence, the final ELBO is −406.3, against SMC's log evidence of −406.0. The gap, 0.36, is the KL divergence between the oval and the posterior, which is small. So you get a lower bound on the evidence for free, though, unlike Day 10's estimate, you can't tell from the ELBO alone how far below the evidence it is.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Right, or wrong. Nothing in between." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/), as far as they go. Four fits from the four scattered starts, 5,000 Adam steps each (10,000 model runs), averaged over the second half; then 4,000 draws from each oval, checked against the truth, with R̂ across the four sets of draws. VI has no ESS per model run: its draws are free and independent once the oval is fitted. So its cells say only whether the answer is right.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | **107** | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |
| Day 4: Slice (w = 1) | 66 | 1.9 | 0.8 | 2.2 | ✗ |
| Day 5: MALA (tuned ε) | 187 | 2.6 | ✗ | 0.9 | ✗ |
| Day 6: HMC (tuned ε and L) | **238** | 21 | ✗ | 19 | ✗ |
| Day 7: NUTS (tuned ε) | 120 | 5.9 | ✗ | 6.1 | ✗ |
| Day 8: Parallel tempering (5 Santas) | 34 | 6.0 | 4.4 | 7.0 | 4.3 |
| Day 9: Ensemble (16 walkers) | 27 | 25 | 3.5 | 1.7 | ✗ |
| Day 10: SMC (1,000 Santas, 5 hops) | 40 | 65 | **19** | **62** | **58** |
| Day 11: Pseudo-marginal (noisy list) | 57 | 4.1 | ✗ | ✗ | ✗ |
| Day 12: Variational inference (full-rank) | ✓ | ✗ | ✗ | ✗ | ✗ |

The home town passes: means within 0.1 standard deviations of the truth and spreads within 4%, with all four fits agreeing, for 10,000 model runs each and then as many draws as you like. On the Long Lane the spreads are 40–50% too small, because a curved lane isn't an oval. Candy Cane Lane and the Wreath get an oval on one arm and an oval on a piece of ring. Two Villages gets two ovals in each village, with R̂ = 5.2.

When the town is an oval, nothing on the scoreboard is faster. When it isn't, VI gives a wrong answer quickly and confidently.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="Big models, quick looks, and a starting point for MCMC." >}}

Reach for VI when:

- The model or the data are huge. Thousands of parameters, millions of data points: VI scales where MCMC grinds, especially with data subsampling (Hoffman et al. 2013).
- You need a quick first look. Fit the oval in a few seconds, check the answer makes sense, then run MCMC for the final analysis.
- You want a starting point. An oval is an excellent place to start Day 6's or Day 7's Santa, and a good guess at the shape for his steps (Stan's Pathfinder is designed for this).
- Your posterior really is roughly Gaussian, which, with plenty of data and sensible parameters (on the log scale for rates), is more common than you might think.

Look elsewhere when:

- You care most about the uncertainty. VI tends to be overconfident, which is the wrong direction for intervals around R₀ or a forecast.
- There might be several modes, or a curved, funnel-shaped or bounded posterior.
- You can afford MCMC. In the home town, Day 6's Santa got 238 effective draws per 1,000 model runs, about 2,400 for VI's 10,000, with no oval-shaped approximation in the way.

Richer shapes than ovals exist: mixtures, normalising flows, and the "SVGD" family. They narrow the gap, at a cost in effort and checking. The check is the same as for every Santa: run it more than once and compare.

Twelve Santas, twelve answers, one town. Tomorrow is Twelfth Night, and the decorations come down. But before they do, there's one more door on the calendar, and behind it, all twelve Santas in the same town, at the same time...

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From variational methods in physics to automatic VI." >}}

- Jordan, M. I., Ghahramani, Z., Jaakkola, T. S. & Saul, L. K. (1999). An introduction to variational methods for graphical models. *Machine Learning*, 37(2), 183–233. [doi:10.1023/A:1007665907178](https://doi.org/10.1023/A:1007665907178)
- Hoffman, M. D., Blei, D. M., Wang, C. & Paisley, J. (2013). Stochastic variational inference. *Journal of Machine Learning Research*, 14, 1303–1347. [jmlr.org/papers/v14/hoffman13a.html](https://jmlr.org/papers/v14/hoffman13a.html)
- Kingma, D. P. & Ba, J. (2015). Adam: a method for stochastic optimization. *ICLR 2015*. [arXiv:1412.6980](https://arxiv.org/abs/1412.6980)
- Blei, D. M., Kucukelbir, A. & McAuliffe, J. D. (2017). Variational inference: a review for statisticians. *Journal of the American Statistical Association*, 112(518), 859–877. [doi:10.1080/01621459.2017.1285773](https://doi.org/10.1080/01621459.2017.1285773)
- Kucukelbir, A., Tran, D., Ranganath, R., Gelman, A. & Blei, D. M. (2017). Automatic differentiation variational inference. *Journal of Machine Learning Research*, 18(14), 1–45. [jmlr.org/papers/v18/16-107.html](https://jmlr.org/papers/v18/16-107.html)
- Yao, Y., Vehtari, A., Simpson, D. & Gelman, A. (2018). Yes, but did it work?: Evaluating variational inference. *Proceedings of the 35th International Conference on Machine Learning*, PMLR 80, 5581–5590. [arXiv:1802.02538](https://arxiv.org/abs/1802.02538)
- Dhaka, A. K., Catalina, A., Andersen, M. R., Magnusson, M., Huggins, J. H. & Vehtari, A. (2020). Robust, accurate stochastic optimization for variational inference. *Advances in Neural Information Processing Systems*, 33. [arXiv:2009.00666](https://arxiv.org/abs/2009.00666)
- Zhang, L., Carpenter, B., Gelman, A. & Vehtari, A. (2022). Pathfinder: parallel quasi-Newton variational inference. *Journal of Machine Learning Research*, 23(306), 1–49. [jmlr.org/papers/v23/21-0889.html](https://jmlr.org/papers/v23/21-0889.html)
- Vehtari, A., Simpson, D., Gelman, A., Yao, Y. & Gabry, J. (2024). Pareto smoothed importance sampling. *Journal of Machine Learning Research*, 25(72), 1–58. [jmlr.org/papers/v25/19-556.html](https://jmlr.org/papers/v25/19-556.html)

{{< mcmc-end >}}

*See you tomorrow?* 🎄
