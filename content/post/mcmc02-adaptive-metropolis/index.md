---
title: "Day 2: Adaptive Metropolis"
subtitle: "🕊️🕊️ · Santa learns the shape of the town as he flies"
summary: "Day 2 of 12: adaptive Metropolis, a Santa who tunes himself, and why the early days of an outbreak make such a nasty posterior."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-26T00:00:00+01:00"
lastmod: "2026-12-26T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the second day of Christmas, my sampler gave to me: a Santa who learns as he flies, and a Santa hopping house to house.*

[Yesterday's Santa](/post/mcmc01-random-walk-metropolis/) got there, but only because I told him how far to hop between houses. But if I picked the wrong step size, he either crawled or sulked on one roof. And on the Long Lane posterior, where all the good children live along one long thin street, his round hops mostly landed in people's gardens, not giving any kids presents.

Today's Santa does his own tuning. As he flies, he keeps notes on where he's been (he does love a list) and uses them to learn how far to hop and in which direction. It's still the same hop-and-check Santa underneath, just now he's paying more attention to where he's been previusly.

{{< mcmc-gift to="anyone who's tired of tuning step sizes by hand (so, everyone)" from="Haario, Saksman & Tamminen (2001)" inside="a random-walk Santa who learns how far, and in which direction, to hop" batteries="No" assembly="Almost none: any starting step size will do" >}}

{{< mcmc-section tag="Motivation" title="Hand-tuning doesn't scale" teaser="One step size was fiddly. Fifty, plus all their correlations, is a full-time job." open="true" >}}

Tuning one step size for two parameters by trial and error is fine on a quiet afternoon. But a real model might have 20 or 50 parameters, each on its own scale, with many of them correlated. Getting a simple random-walk proposal right then means choosing a whole covariance matrix: 1,275 numbers for 50 parameters; aint' nobody got time for that.

The Long Lane shows why direction matters as well as distance. Fit the SIR model to the first five days of the boarding-school outbreak and the data tell you how fast cases are growing, roughly $\beta - \gamma$, but not how big the epidemic will get. Fast spread with fast recovery and slow spread with slow recovery both match the first five days. So the posterior is a ridge with a β–γ correlation of 0.98. A round hop only stays on it if it's tiny, and tiny hops take forever to walk the length of the ridge.

The ideal proposal for a town like that is a long, thin ellipse lying along the ridge. We don't know its shape before we start. But Santa finds out as he goes, because the houses he visits trace out the shape of the town.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Two things to learn" teaser="Learn the size and the shape, and then stop learning." open="true" >}}

Santa proposes hops from a Gaussian with a learned shape $\Sigma_i$ and a learned overall size $\lambda_i$:

$$\theta' \sim N\left(\theta_i,\ \lambda_i^2\, \Sigma_i\right)$$

and then checks his list exactly as he did yesterday. After every hop he updates his notes:

$$
\begin{aligned}
\log \lambda_{i+1} &= \log \lambda_i + \gamma_i\,(\alpha_i - \alpha^\ast) && \text{size: too many acceptances? hop further} \\\\
\mu_{i+1} &= \mu_i + \gamma_i\,(\theta_{i+1} - \mu_i) && \text{where the town is} \\\\
\Sigma_{i+1} &= \Sigma_i + \gamma_i\left[(\theta_{i+1} - \mu_i)(\theta_{i+1} - \mu_i)^\top - \Sigma_i\right] && \text{what shape it is}
\end{aligned}
$$

Here $\alpha_i$ is the acceptance probability of the hop just made, and $\alpha^\ast$ is the target (0.35 in two dimensions, falling to 0.234 in many). $\Sigma_i$ is simply a running estimate of the covariance of Santa's own path.

The important part is $\gamma_i = (i + 10)^{-0.6}$, the **learning rate**. It starts near 0.25 and shrinks towards zero, so Santa learns a lot early on and then gradually stops changing his mind. The shrinking is needed for correctness: a sampler that keeps adapting forever is no longer a Markov chain, and it can converge to the wrong distribution (more under *Diagnostics*).

{{< figure src="fig1-learning.svg" alt="Step size over iterations for three starting values" caption="**Figure 1.** Three adaptive Santas in the home town, starting from very different step sizes. Within a few hundred hops they all settle on the same one, close to the step I tuned by hand yesterday." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch the gold ellipse stretch, shrink and tilt as Santa learns." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **"Lazy start", then Play.** The gold ellipse is Santa's current proposal. It starts as an enormous circle and shrinks to fit the town within a few hundred hops.
2. **"Timid start".** The opposite: a speck that grows until hops get rejected about 65% of the time.
3. **"The Long Lane".** The ellipse stretches and tilts until it lies along the ridge, and the *learned correlation* readout climbs towards 0.98. Then press **"Day 1 Santa (no adaptation)"** in the same town for comparison.
4. Turn adaptation off mid-run. Santa keeps the shape he learned and becomes an ordinary random-walk Santa with a well-chosen proposal. This is the "freeze it after warm-up" strategy, and it's perfectly legitimate.
5. Visit Two Villages. Drop Santa in one village and watch the ellipse wrap snugly around it. He has learned the shape of *his* village, and now has even less reason to look for another.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Yesterday's dozen lines, plus four lines of note-taking." >}}

In R:

```r
am <- function(log_post, init, sigma0, n_iter, target = 0.35, decay = 0.6) {
  d <- length(init)
  chain <- matrix(NA, n_iter, d)
  chain[1, ] <- x <- init
  lp <- log_post(x)
  mu <- x; Sigma <- diag(sigma0^2, d); log_lam <- 0
  for (i in 2:n_iter) {
    prop <- x + exp(log_lam) * drop(t(chol(Sigma)) %*% rnorm(d))  # hop, in the learned shape
    lp_prop <- log_post(prop)
    alpha <- exp(min(0, lp_prop - lp))
    if (runif(1) < alpha) { x <- prop; lp <- lp_prop }               # check the list
    g <- (i + 8)^(-decay)                                            # learning rate, fades to zero
    log_lam <- log_lam + g * (alpha - target)                        # learn the size
    dx <- x - mu
    mu <- mu + g * dx                                                # learn where the town is
    Sigma <- Sigma + g * (tcrossprod(dx) - Sigma) + diag(1e-10, d)   # learn its shape
    chain[i, ] <- x
  }
  chain
}
```

And in Python:

```python
import numpy as np

def am(log_post, init, sigma0, n_iter, target=0.35, decay=0.6, rng=np.random.default_rng()):
    d = len(init)
    chain = np.empty((n_iter, d))
    chain[0] = x = np.asarray(init, dtype=float)
    lp = log_post(x)
    mu, Sigma, log_lam = x.copy(), np.eye(d) * sigma0**2, 0.0
    for i in range(1, n_iter):
        L = np.linalg.cholesky(Sigma)
        prop = x + np.exp(log_lam) * L @ rng.standard_normal(d)       # hop, in the learned shape
        lp_prop = log_post(prop)
        alpha = np.exp(min(0.0, lp_prop - lp))
        if rng.uniform() < alpha:                                     # check the list
            x, lp = prop, lp_prop
        g = (i + 9) ** -decay                                         # learning rate, fades to zero
        log_lam += g * (alpha - target)                               # learn the size
        dx = x - mu
        mu = mu + g * dx                                              # learn where the town is
        Sigma = Sigma + g * (np.outer(dx, dx) - Sigma) + 1e-10 * np.eye(d)  # learn its shape
        chain[i] = x
    return chain
```

Note that the size update uses the acceptance *probability* $\alpha$, not the 0/1 outcome. Both work, but the probability is less noisy. The tiny `1e-10` on the diagonal stops $\Sigma$ becoming singular if Santa sits still for a while.

Ready-made versions exist. In R there's `adaptMCMC::MCMC(adapt = TRUE)` (Haario-style), `BayesianTools` (sampler `"AM"` or `"DRAM"`), `nimble` (its block random-walk sampler adapts both scale and covariance by default) and `LaplacesDemon` (`Algorithm = "AM"`). In Python, PyMC's `pm.Metropolis` tunes the step size during warm-up, and full covariance learning is the dozen lines above.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="A Santa who never stops learning can learn his way to the wrong answer." >}}

- **Adaptation must wear off.** If the proposal depends on the whole history forever, the chain isn't Markov any more, and the usual guarantees vanish. Roberts & Rosenthal (2009) have tidy examples of samplers that adapt forever and converge to the wrong distribution. There are two safe options: *diminishing adaptation*, where $\gamma_i \to 0$ (what our Santa does), or *freezing*, where you adapt during warm-up and then fix the proposal. Freezing is what most software does, and it's the easiest to reason about.
- Throw away the learning phase. The early draws come from a Santa who didn't know what he was doing yet. Treat the adaptation period as burn-in.
- It only learns what it sees. A Santa who starts in one village learns that village's shape and gets *better* at staying there. Adaptation makes local traps more convincing.
- **Rudolph can only flag what somebody saw.** [Yesterday's Rudolph check](/post/mcmc01-random-walk-metropolis/#convergence-gotchas) ($\hat{R}$ across four sleighs) catches a sleigh that's somewhere the others aren't. It can't catch a mistake that *every* sleigh makes. In Two Villages, all four adaptive sleighs drift into the bigger village, learn its shape and settle in. They agree beautifully, $\hat{R} = 1.007$, no red nose, and they're all wrong: the smaller village should get 30% of the night and gets two brief visits. With a real model you have no grid truth to compare against, so scatter your starts widely, run more sleighs when you can, and be suspicious of a posterior that's suspiciously tidy.

{{< figure src="fig2-rudolph.svg" alt="Four adaptive Metropolis chains all stuck in the larger of two villages" caption="**Figure 2.** Four adaptive sleighs in Two Villages, from the same scattered starts as the scoreboard. Each colour is one sleigh. They all end up in the 70% village, so R̂ is happy (1.007), and the answer is still wrong." >}}
- Don't let it learn too fast. In my first version, the very first update was weighted so heavily that it replaced $\Sigma$ with a single outer product (one direction only), and the proposal collapsed to a line. Starting the learning rate at $(i + 10)^{-0.6}$ rather than $(i + 1)^{-0.6}$ fixed it. You'll see similar guards, such as a delay before adapting or a small multiple of the identity added to $\Sigma$, in every serious implementation.
- An ellipse can only learn an ellipse. Candy Cane Lane and the Wreath aren't ellipses. The best ellipse for a ring is a fat circle, which is no help at all. More on that in the scoreboard.

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers in the home town; five times the information on the Long Lane." >}}

In the home town, starting from a deliberately lazy $\sigma_0 = 1$ (about 14 times too big), the adaptive Santa lands on the same answer as yesterday's hand-tuned one:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.64–1.82 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.62–2.14 |
| R₀ = β/γ | 3.22 | 2.81–3.73 |

No surprise there: the home town is nearly round, so a learned ellipse barely beats a well-chosen circle. The Long Lane is where learning pays off:

{{< figure src="fig2-ridge.svg" alt="Day 1 and adaptive Santas on the Long Lane" caption="**Figure 3.** The Long Lane (early outbreak), 3,000 iterations each. Left: yesterday's Santa with a hand-tuned round proposal. Right: the adaptive Santa, starting from σ₀ = 1, has learned a proposal lying along the ridge. Same acceptance rate (about 35%), but more than four times the effective sample size." >}}

Both Santas accept about 35% of their hops. The difference is that the adaptive Santa's accepted hops travel *along* the ridge, so successive draws are much less alike.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="A 15-fold win on the Long Lane, and a clean sweep of ✗ in the wild towns." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/): four sleighs, 22,000 iterations each, score = effective sample size per 1,000 evaluations, and ✗ for a wrong answer or a red nose ($\hat{R} \geq 1.01$). Today's Santa starts every town with the same lazy $\sigma_0 = 1$ and gets no pilot tuning. Yesterday's Santa still gets a free hand-tuned step.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | **107** | ✗ | ✗ | ✗ |

The home town is a tie. Which is expected since there's nothing much to learn there except the step size, and I'd already given that to the Day 1 Santa for free.

On the Long Lane the adaptive Santa is 15 times better, with no tuning at all. This is the realistic case, and the most relevant one for infectious disease models fitted early in an outbreak.

Candy Cane Lane, the Wreath and Two Villages all get ✗. On the Wreath it's actually *worse* than yesterday's Santa. It learns a big round proposal that matches the ring's overall spread, so most hops leave the ring. In Two Villages, something sneakier happens (Figure 2): all four sleighs settle in the *bigger* village and agree with each other, so there's no red nose. Only the grid truth gives it away, a luxury you won't have with a real model.

So learning the shape is a big win whenever the posterior is roughly elliptical, however stretched and tilted, and no help when it isn't. For candy canes, wreaths and villages across a frozen lake we'll need a Santa who does something other than hop in a straight line.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="The sensible default for gradient-free models, plus where it runs out of road." >}}

If you're thinking of using a random-walk sampler, then just use an adaptive one. It's the same cost per iteration, there's almost nothing to tune, and it copes with parameters on wildly different scales. It still needs no gradients, so it works for agent-based models, ODE models without sensitivity equations, and anything with a likelihood that's awkward to differentiate. It's the workhorse behind a lot of infectious disease fitting code.

Where it runs out of road:

- Non-elliptical posteriors (bananas, rings, funnels). It learns the best ellipse, which isn't good enough.
- Multiple modes. Adaptation makes the trap worse.
- High dimensions. It has to estimate a $d \times d$ covariance from its own correlated draws, which gets slow as $d$ grows. And underneath, it's still a random walk, so it still diffuses.

Yesterday's Santa was flying blind. Today's can see the shape of the town, but he still moves in straight-line hops. What's behind tomorrow's door? No peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="The papers behind the Santa who learns." >}}

- Haario, H., Saksman, E. & Tamminen, J. (2001). An adaptive Metropolis algorithm. *Bernoulli*, 7(2), 223–242. [doi:10.2307/3318737](https://doi.org/10.2307/3318737)
- Andrieu, C. & Thoms, J. (2008). A tutorial on adaptive MCMC. *Statistics and Computing*, 18, 343–373. [doi:10.1007/s11222-008-9110-y](https://doi.org/10.1007/s11222-008-9110-y)
- Roberts, G. O. & Rosenthal, J. S. (2007). Coupling and ergodicity of adaptive Markov chain Monte Carlo algorithms. *J. Appl. Probab.*, 44(2), 458–475. [doi:10.1239/jap/1183667414](https://doi.org/10.1239/jap/1183667414)
- Roberts, G. O. & Rosenthal, J. S. (2009). Examples of adaptive MCMC. *J. Comput. Graph. Stat.*, 18(2), 349–367. [doi:10.1198/jcgs.2009.06134](https://doi.org/10.1198/jcgs.2009.06134)
- Roberts, G. O., Gelman, A. & Gilks, W. R. (1997). Weak convergence and optimal scaling of random walk Metropolis algorithms. *Ann. Appl. Probab.*, 7(1), 110–120. [doi:10.1214/aoap/1034625254](https://doi.org/10.1214/aoap/1034625254)

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
