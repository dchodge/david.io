---
title: "Day 9: The ensemble sampler"
subtitle: "💃💃💃💃💃💃💃💃💃 · Santa brings a flock, and lets the flock decide how far to fly"
summary: "Day 9 of 12: the affine-invariant ensemble sampler behind emcee, where a flock of Santas use each other to choose where to fly, and nobody has to tune a step size."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2027-01-02T00:00:00+01:00"
lastmod: "2027-01-02T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the ninth day of Christmas, my sampler gave to me: a Santa who flies in a flock, a Santa with warm helpers, a Santa who knows when to stop, a Santa who glides on momentum, a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

Every Santa so far has needed telling how far to fly. Day 1's needed a step size, and lost it on the Long Lane, which is about nine times longer than it is wide. Day 2's learned a shape from his own history. Days 5 to 7 needed a step size and a slope, and Day 8 needed a step size for every helper.

Today there's nothing to tune. Santa brings a flock. When it's his turn to move, he picks another Santa from the flock and flies along the straight line through the two of them, a little closer or a little further. If the flock is spread out along the Long Lane, so are his flights, so the flock's own shape sets the step size.

{{< mcmc-gift to="anyone whose parameters are on wildly different scales, and who'd rather not tune anything" from="Goodman & Weare (2010); made famous by emcee (Foreman-Mackey et al. 2013)" inside="A flock of Santas, each flying along the line through himself and a partner" batteries="Not required" assembly="How many walkers, and where they start. The stretch a = 2 almost never needs changing" >}}

{{< mcmc-section tag="Motivation" title="Long lanes and lopsided scales" teaser="A step size that suits one parameter rarely suits them all." open="true" >}}

Real models rarely have parameters on the same scale. A transmission model might have R₀ around 3, a reporting rate around 0.02, an initial number infected around 10 and a waning rate around 0.002 per day. Many are also tangled together: early in an outbreak, as the Long Lane showed, the data pin down β − γ but barely constrain β and γ separately.

A random walk with one step size does badly here. A step that suits the reporting rate barely moves R₀, and one that suits R₀ throws the reporting rate out of range. The usual fixes are to rescale every parameter by hand, to learn a proposal shape as Day 2 does, or to use gradients, and each takes either effort or batteries.

The ensemble sampler does something else. If you have a whole flock spread across the town, the differences between them already tell you how far and in which direction it's sensible to fly.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="The stretch move" teaser="Fly along the line through a partner, stretched or squashed." open="true" >}}

Keep a flock of $W$ Santas ("walkers") at positions $x_1, \dots, x_W$. To move Santa $k$:

1. Pick a partner $j \neq k$ from the flock at random.
2. Pick a stretch $z$ between $1/a$ and $a$ from the density $g(z) \propto 1/\sqrt{z}$. Almost everyone uses $a = 2$.
3. Propose a house on the line through both (Figure 1):
$$y = x_j + z\,(x_k - x_j).$$
With $z = 1$ Santa stays put; $z < 1$ moves him towards his partner, $z > 1$ away.
4. Do the list check: accept with probability
$$\alpha = \min\left(1,\ z^{\,d-1}\,\frac{\pi(y)}{\pi(x_k)}\right),$$
where $d$ is the number of parameters (here 2). The $z^{d-1}$ makes up for stretched proposals spreading out over a bigger volume than squashed ones.

Then it's the next Santa's turn. One sweep moves every Santa once, and costs $W$ model runs.

{{< figure src="fig1-stretch.svg" alt="A flock of blue dots in a tilted Gaussian town; one Santa in red, his partner in dark blue, and a gold segment on the line through them showing where the proposal can land" caption="**Figure 1.** The stretch move. Santa k (red) picks a partner j and proposes a house on the gold stretch of the line through them, from halfway to his partner (z = ½) to twice as far from him (z = 2). Because the flock is spread out along the town, so are the lines between its members. Right: the density of z, which favours small stretches." >}}

This is why there's nothing to tune. Squash, stretch, tilt or shear the town and the flock does the same. Every line between two Santas transforms the same way, so every proposal does too. The sampler behaves identically in any linear transformation of the town: it's **affine invariant**. A town a thousand times longer than it is wide is no harder than a round one (Figure 2).

{{< figure src="fig2-affine.svg" alt="Effective draws per 1,000 model runs against how stretched the town is: the random walk falls from 132 to 0.05, adaptive Metropolis stays near 130, the flock stays near 30" caption="**Figure 2.** Stretch the town, keep the score. A tilted Gaussian town, from round (1) to a thousand times longer than it is wide. A random walk, even with its step size tuned for each town, falls from 132 effective draws per 1,000 model runs to 9 at a stretch of 10 and to 0.05 at 1,000. The flock stays at 30 throughout, with nothing tuned. Day 2's adaptive Santa, who learns the town's shape, stays at 130." >}}

Figure 2 also shows the price. In a round town a well-tuned random walk is four times more efficient than the flock. The flock's flights are clumsy, though never badly scaled.

As for why it's correct: while Santa $k$ moves, the rest of the flock stays put, so this is an ordinary Metropolis–Hastings step for one Santa, with the others as fixed scenery. Each Santa marginally samples the posterior, and so does the flock as a whole.

To run in parallel, emcee splits the flock into two halves and moves all of one half at once, picking partners only from the other half. Then the moves within a half don't depend on each other and can run on separate cores.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch a flock spread out, and get stuck where it started." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **"Home town".** The flock starts in a tiny ball in the corner. Slow it right down and watch the lines: 🎅 is whoever's turn it is, and the line runs from his partner, through where he was, to where he tried to go. Early on, while the flock is tiny, every flight is tiny too. As the flock spreads out over the town its flights grow to match, and nobody adjusts anything.
2. **"The Long Lane".** The same flock, the same stretch, in a town about nine times longer than it is wide. The flock lines up along the lane and flies up and down it. Acceptance stays around 70%, as in the home town.
3. **"Two Villages".** The flock is dropped on the frozen lake and scatters into both villages, usually around 7 Santas in the small village out of 16 (about 45%, against the true 30%). After that the split hardly changes. A Santa only crosses if he flies halfway towards a partner in the other village, lands on the lake, and survives the list check, which is a long shot. Watch "walkers in the small village".
4. **"Flock on a line".** Sixteen Santas strung out along one street, all with γ = 0.74. Every line between two of them runs along that street, so every proposal does too and the flock can never leave it. This isn't a bug in the widget: the flock can only ever explore lines (and planes, and so on) through its own members.
5. **"Too few walkers (W = 3)".** Three Santas on Candy Cane Lane. The flock still works, but with so few lines to choose from it's about three times less efficient than a flock of 16.
6. **"Candy Cane Lane" and "The Wreath".** Curved towns. A straight line between two Santas at opposite ends of the wreath runs through the hole in the middle, so only about a third of flights are accepted.
7. **Click on the map.** The flock is dropped in a small ball wherever you click, and unfurls from there.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Fifteen lines, and no step size anywhere." >}}

In R, with `log_post` from Day 1:

```r
ensemble <- function(log_post, inits, n_iter, a = 2) {
  W <- nrow(inits); d <- ncol(inits)
  x <- inits
  lp <- apply(x, 1, log_post)
  out <- array(NA, c(n_iter, W, d))                    # sweep x walker x parameter
  out[1, , ] <- x
  for (i in 2:n_iter) {
    for (k in 1:W) {
      j <- (k + sample.int(W - 1, 1) - 1) %% W + 1     # a partner: anyone but k
      z <- ((a - 1) * runif(1) + 1)^2 / a              # a stretch, from g(z) ∝ 1/sqrt(z)
      prop <- x[j, ] + z * (x[k, ] - x[j, ])
      lp_prop <- log_post(prop)
      if (log(runif(1)) < (d - 1) * log(z) + lp_prop - lp[k]) {
        x[k, ] <- prop; lp[k] <- lp_prop
      }
    }
    out[i, , ] <- x
  }
  out
}

# 16 walkers in a small ball around a starting guess
inits <- cbind(rnorm(16, 1.42, 0.01), rnorm(16, 0.74, 0.005))
```

And in Python:

```python
import numpy as np

def ensemble(log_post, inits, n_iter, a=2.0, rng=np.random.default_rng()):
    x = np.array(inits, dtype=float)
    W, d = x.shape
    lp = np.array([log_post(xi) for xi in x])
    out = np.empty((n_iter, W, d))                   # sweep x walker x parameter
    out[0] = x
    for i in range(1, n_iter):
        for k in range(W):
            j = (k + rng.integers(1, W)) % W         # a partner: anyone but k
            z = ((a - 1) * rng.uniform() + 1) ** 2 / a   # a stretch, from g(z) ∝ 1/sqrt(z)
            prop = x[j] + z * (x[k] - x[j])
            lp_prop = log_post(prop)
            if np.log(rng.uniform()) < (d - 1) * np.log(z) + lp_prop - lp[k]:
                x[k], lp[k] = prop, lp_prop
        out[i] = x
    return out
```

The odd-looking line for `z` draws from $g(z) \propto 1/\sqrt{z}$ on $[1/a, a]$ by inverting its distribution function.

In practice, in Python, [`emcee`](https://emcee.readthedocs.io/) is the standard, and one of the most used samplers in astronomy. It also offers other ensemble moves, such as differential evolution (`emcee.moves.DEMove`), and estimates the autocorrelation time for you (`sampler.get_autocorr_time()`). In R, [`mcmcensemble`](https://cran.r-project.org/package=mcmcensemble) has the stretch move and a differential-evolution move, and `BayesianTools` has differential-evolution ensemble samplers (`DEzs`, its default, and `DREAMzs`) that work in the same spirit. In Julia there's `AffineInvariantMCMC.jl`.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="Where the flock starts matters, and a flock is not W chains' worth of draws." >}}

{{< figure src="fig3-rudolph.svg" alt="Share of each of four flocks' walkers in the small village over 22,000 sweeps: two start near 0%, two near 75–100%, and they change only a few times, by one walker at a time, ending at 31%, 38%, 56% and 69%" caption="**Figure 3.** The Rudolph check on Two Villages: four flocks of 16, each started in a small ball around one of the scoreboard's scattered starts. A flock's split between the villages changes only when a single walker crosses the lake, which happens a handful of times in 20,000 sweeps. Over the kept sweeps the four flocks put 22%, 22%, 68% and 71% of their time in the small village (truth 30%), and R̂ = 1.17 catches it." >}}

- **The flock keeps its split.** Walkers in different villages don't help each other cross, because the line between them runs through the lake. Each flock's share of each village is mostly fixed by where its walkers first landed (Figure 3). Four flocks from different starts disagree, and R̂ catches it. A single flock can fool you, but there's a check that needs no extra runs: treat each walker as a chain and compute R̂ across the walkers. Walkers stuck in different villages give it away at once.
- **Start in a ball.** All walkers at one point never move: every line between them has zero length. All walkers on a line stay on that line forever ("Flock on a line" in the widget), and the same goes for a plane in three dimensions, and so on. The flock can only explore the space spanned by its starting positions. Start in a small random ball around a sensible guess, with more walkers than parameters (emcee insists on at least twice as many).
- **A flock is not W chains' worth of draws.** In the home town each walker's autocorrelation time is about 34 sweeps, so 20,000 sweeps of 16 walkers give about 9,500 effective draws, against 320,000 houses. Estimate the autocorrelation time from the walkers' averaged autocorrelation, as emcee does, and run for many times longer than it (emcee's documentation suggests at least 50).
- A walker that starts somewhere awful can lag behind the rest for a long time, dragging down any summary that includes it. Check each walker's acceptance rate: Foreman-Mackey et al. (2013) suggest 0.2 to 0.5 overall, and a walker far below the rest is stuck. Look at the walkers' traces as well as the pooled draws.
- Affine invariance handles straight stretches but not bends. On Candy Cane Lane and the Wreath the flock's overall spread says nothing about the local shape where a Santa is, and flights across the middle are wasted.
- Dimension hurts. In a 2D Gaussian town about 70% of flights are accepted. In my runs on Gaussians this fell to 46% in 8 dimensions and 23% in 32. Huijser, Goodman & Brewer show that in high dimensions the stretch move can be very slow, even for simple targets, and recommend not relying on it alone there.

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers, and no step size in sight." >}}

In the home town, a flock of 16 starting in a small ball in the corner, 3,000 sweeps with the first 500 dropped (40,000 houses in all), gives:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.64–1.82 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.62–2.14 |
| R₀ = β/γ | 3.22 | 2.80–3.73 |

Nine Santas, one answer. About 71% of flights were accepted, and nobody chose a step size.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Not the fastest anywhere, but it doesn't care how long the lane is." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/). A flock of 16 walkers for each sleigh, starting in a small ball (1% of the map's width) around the sleigh's scattered start, with the stretch a = 2. No pilot runs: there's nothing to tune. One iteration is a sweep, which costs 16 model runs. Effective sample sizes come from the walkers' averaged autocorrelation, as emcee computes them.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | **107** | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |
| Day 4: Slice (w = 1) | 66 | 1.9 | 0.8 | 2.2 | ✗ |
| Day 5: MALA (tuned ε) | 187 | 2.6 | ✗ | 0.9 | ✗ |
| Day 6: HMC (tuned ε and L) | **238** | 21 | ✗ | **19** | ✗ |
| Day 7: NUTS (tuned ε) | 120 | 5.9 | ✗ | 6.1 | ✗ |
| Day 8: Parallel tempering (5 Santas) | 34 | 6.0 | **4.4** | 7.0 | **4.3** |
| Day 9: Ensemble (16 walkers) | 27 | 25 | 3.5 | 1.7 | ✗ |

The home town and the Long Lane score 27 and 25, almost the same in a town about nine times longer than it is wide. Only Day 2's Santa also keeps his score on the Long Lane, and he does it by learning the shape over thousands of iterations. On the Long Lane the flock is second only to him, beating HMC with gradients.

Candy Cane Lane is a pass, the third Santa to manage it after slice sampling and parallel tempering. The Wreath is slow: lines between walkers cut across the hole, and two flights in three are refused. Two Villages is ✗, as each flock keeps the split it first fell into (Figure 3).

So it's not the best Santa anywhere. What it has going for it doesn't show on the scoreboard: it scores the same however the town is stretched, needs no gradients or tuning, and can move half the flock at once on separate cores.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="For a handful of badly scaled parameters and a black-box model." >}}

Reach for the ensemble sampler when:

- Your parameters are on very different scales, or tangled together. Reporting rates, R₀, initial conditions and waning rates in one model, with no need to rescale anything by hand.
- You have a black-box model. An ODE or simulator with no gradients: the flock needs only the posterior's height.
- You have spare cores. Half the flock can move at once.
- You want something that just works on a modest problem. For a handful to a few dozen parameters, it's a very low-effort place to start, which is why emcee is everywhere.

Look elsewhere when:

- There are many parameters. Acceptance falls and the flock slows with dimension. Gradient-based samplers (Days 6 and 7) scale far better.
- The posterior bends. Funnels in hierarchical models, curved ridges and rings defeat straight-line moves.
- There's more than one mode. Each flock keeps the split it starts with. Day 8's warm helpers fix that, and the two combine: `ptemcee` runs a tempered flock.

Nine Santas, and every one of them has started somewhere in town and wandered from there, with the whole town laid out before him from the start. What if Santa started instead with no idea where the town is at all, everywhere at once, and let the town come slowly into focus?... Tomorrow's door: no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From a short paper in applied maths to astronomy's favourite sampler." >}}

- Goodman, J. & Weare, J. (2010). Ensemble samplers with affine invariance. *Communications in Applied Mathematics and Computational Science*, 5(1), 65–80. [doi:10.2140/camcos.2010.5.65](https://doi.org/10.2140/camcos.2010.5.65)
- Foreman-Mackey, D., Hogg, D. W., Lang, D. & Goodman, J. (2013). emcee: the MCMC hammer. *Publications of the Astronomical Society of the Pacific*, 125(925), 306–312. [doi:10.1086/670067](https://doi.org/10.1086/670067)
- ter Braak, C. J. F. (2006). A Markov chain Monte Carlo version of the genetic algorithm Differential Evolution: easy Bayesian computing for real parameter spaces. *Statistics and Computing*, 16(3), 239–249. [doi:10.1007/s11222-006-8769-1](https://doi.org/10.1007/s11222-006-8769-1)
- Huijser, D., Goodman, J. & Brewer, B. J. Properties of the affine invariant ensemble sampler's "stretch move" in high dimensions. [arXiv:1509.02230](https://arxiv.org/abs/1509.02230)

{{< mcmc-end >}}

*See you tomorrow.* 🎄
