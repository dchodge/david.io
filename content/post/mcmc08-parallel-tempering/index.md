---
title: "Day 8: Parallel tempering"
subtitle: "🥛🥛🥛🥛🥛🥛🥛🥛 · Santa gets help from warmer copies of himself, and at last crosses the lake"
summary: "Day 8 of 12: parallel tempering, the sampler that runs several Santas in warmed-up copies of the town and lets them swap places, and the first to get Two Villages right."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2027-01-01T00:00:00+01:00"
lastmod: "2027-01-01T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the eighth day of Christmas, my sampler gave to me: a Santa with warm helpers, a Santa who knows when to stop, a Santa who glides on momentum, a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

Seven Santas so far, and not one of them has got Two Villages right. Every one of them settles into whichever village he finds first and stays there all night, because the frozen lake between the villages has no good children at all. Some sleighs end up in the small village and some in the big one, and the [Rudolph check](/post/mcmc01-random-walk-metropolis/#convergence-gotchas) lights up red every time.

Today, Santa brings helpers. They fly the same town at the same time, but they care less and less about good children: the warmest barely notices the lake and wanders between the villages as he pleases. Every so often two neighbouring Santas offer to swap places. A good house found by a warm Santa can be passed down, Santa to Santa, until it reaches the real one.

{{< mcmc-gift to="anyone whose posterior has more than one mode, or might" from="Swendsen & Wang (1986), for spin glasses; Geyer (1991), for statistics" inside="Several of Day 1's Santas, each in a warmed-up copy of the town, swapping places now and then" batteries="Not required" assembly="A ladder of temperatures: how hot the hottest Santa is, and how many rungs in between" >}}

{{< mcmc-section tag="Motivation" title="Stuck in one village" teaser="Every Santa so far looks for good houses near where he already is." open="true" >}}

Multimodal posteriors aren't exotic in infectious disease modelling. An outbreak curve can often be fitted by a fast epidemic that started late or a slow one that started early. Two strains can swap labels. A reporting rate and a transmission rate can trade off along two separate ridges. Change-point models, mixture models and models with seasonality can all have several separate good regions.

Every sampler so far explores locally. Days 1 to 4 propose nearby houses; Days 5 to 7 follow the slope. None of them has any reason to go into the frozen lake, so none of them crosses it. Longer runs don't help much. In Two Villages, Day 1's Santa crosses about once in 20,000 hops. And as [Day 4](/post/mcmc04-slice-sampling/) showed, four sleighs that each stay put give an answer that depends entirely on where they started.

What we'd like is a Santa who doesn't mind the lake, without losing the real Santa who gets the proportions right.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Warm the town, then swap" teaser="Flatten the hills for some Santas, and let them hand over what they find." open="true" >}}

First, warm the town. Raise the posterior to the power $1/T$, where $T \geq 1$ is a **temperature**:

$$\pi_T(\theta) \propto \pi(\theta)^{1/T}.$$

At $T = 1$ it's the real town. As $T$ grows, the hills get lower and the valleys shallower, and at very high $T$ the town is nearly flat (Figure 1). The frozen lake, a million times less popular than the villages at $T = 1$, is only a quarter less popular at $T = 50$.

{{< figure src="fig1-warm.svg" alt="Two Villages drawn at five temperatures, from two sharp separate villages at T = 1 to an almost flat town at T = 50" caption="**Figure 1.** Two Villages, warmed. At T = 1 the lake between the villages has less than a millionth of the density of the small village. At T = 7 it has 13%, and by T = 50 the town is nearly flat: a Santa there wanders across without noticing." >}}

**Parallel tempering** (also called replica exchange) runs $K$ Santas at once, on a ladder of temperatures $1 = T_1 < T_2 < \dots < T_K$. Each iteration:

1. Every Santa hops in his own warmed town: Day 1's random walk, with the list check using $\pi^{1/T_k}$. Warmer Santas take bigger hops (we use $\sigma_k = \sigma_1\sqrt{T_k}$).
2. Two neighbours offer to swap. Pick a random pair of neighbouring temperatures $j$ and $j+1$. Swap their positions with probability
$$\alpha = \min\left(1,\ \exp\left[\left(\frac{1}{T_j} - \frac{1}{T_{j+1}}\right)\big(\log\pi(\theta_{j+1}) - \log\pi(\theta_j)\big)\right]\right).$$
If the warmer Santa has found a better house than his cooler neighbour, the swap is always accepted. If he's found a worse one, it's sometimes accepted, more often when the two temperatures are close.
3. Keep only the real Santa's houses. The warm Santas are scouts, and their houses aren't samples from the posterior, so we throw them away.

Each Santa, taken alone, would sample his own warmed town. Together, the swaps leave every one of those towns exactly right, so the real Santa still samples the real posterior. He just gets to jump to wherever the scouts have been.

Each iteration costs $K$ model runs, one per Santa. A swap is free, because both heights are already known. The Santas could run on $K$ processor cores at once, so in wall-clock time it can cost no more than Day 1.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch good houses get passed down the ladder." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **"Two Villages".** Five Santas: 🎅 is the real one; the coloured dots are his warmer helpers, labelled with their temperatures. The hottest (T = 50) roams all over town. Whenever a dashed line appears, two Santas have just swapped places. Watch 🎅 jump between villages without ever setting foot on the lake, and watch "time in the small village" settle near 30%.
2. **"Just Santa (K = 1)".** No helpers: Day 1's Santa. He never leaves the big village.
3. **"Not hot enough (T up to 1.5)".** The helpers are barely warmer than Santa. Swaps are accepted 94% of the time and 🎅 still jumps between villages often, but his share of time in the small village settles near 21%, not 30%. None of the helpers is warm enough to cross the lake himself, so all the swapping just shuffles the same few Santas between villages in the wrong proportions.
4. **"Rungs too far apart (K = 2)".** One helper, at T = 50. He crosses the lake easily, but he's so much warmer than Santa that only 4% of swaps are accepted, and good houses rarely get handed down.
5. **"Home town".** Five Santas where one would do. The right answer, at five times the cost.
6. **"Candy Cane Lane" and "The Wreath".** The warmer Santas run up the arms of the candy cane and round the ring, and hand what they find down to Santa.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Day 1's sampler, K times over, plus a swap." >}}

In R, with `log_post` from Day 1:

```r
pt <- function(log_post, init, n_iter, temps, sigmas) {
  K <- length(temps); d <- length(init)
  x <- matrix(init, K, d, byrow = TRUE)               # every Santa starts at init
  lp <- rep(log_post(init), K)
  chain <- matrix(NA, n_iter, d)
  chain[1, ] <- init
  for (i in 2:n_iter) {
    for (k in 1:K) {                                  # each Santa hops in his own warmed town
      prop <- x[k, ] + sigmas[k] * rnorm(d)
      lp_prop <- log_post(prop)
      if (log(runif(1)) < (lp_prop - lp[k]) / temps[k]) { x[k, ] <- prop; lp[k] <- lp_prop }
    }
    if (K > 1) {                                      # two neighbours offer to swap
      j <- sample.int(K - 1, 1)
      if (log(runif(1)) < (1 / temps[j] - 1 / temps[j + 1]) * (lp[j + 1] - lp[j])) {
        x[c(j, j + 1), ] <- x[c(j + 1, j), ]
        lp[c(j, j + 1)] <- lp[c(j + 1, j)]
      }
    }
    chain[i, ] <- x[1, ]                              # keep only the real Santa
  }
  chain
}

temps <- 50^((0:4) / 4)        # 1, 2.7, 7.1, 18.8, 50: evenly spaced on a log scale
sigmas <- 0.85 * sqrt(temps)   # warmer Santas take bigger hops
```

And in Python:

```python
import numpy as np

def pt(log_post, init, n_iter, temps, sigmas, rng=np.random.default_rng()):
    temps, sigmas = np.asarray(temps), np.asarray(sigmas)
    K, d = len(temps), len(init)
    x = np.tile(np.asarray(init, dtype=float), (K, 1))     # every Santa starts at init
    lp = np.full(K, log_post(x[0]))
    chain = np.empty((n_iter, d))
    chain[0] = x[0]
    for i in range(1, n_iter):
        for k in range(K):                                  # each Santa hops in his own warmed town
            prop = x[k] + sigmas[k] * rng.standard_normal(d)
            lp_prop = log_post(prop)
            if np.log(rng.uniform()) < (lp_prop - lp[k]) / temps[k]:
                x[k], lp[k] = prop, lp_prop
        if K > 1:                                           # two neighbours offer to swap
            j = rng.integers(K - 1)
            if np.log(rng.uniform()) < (1 / temps[j] - 1 / temps[j + 1]) * (lp[j + 1] - lp[j]):
                x[[j, j + 1]] = x[[j + 1, j]]
                lp[[j, j + 1]] = lp[[j + 1, j]]
        chain[i] = x[0]                                     # keep only the real Santa
    return chain
```

In a real model it's usually better to warm only the likelihood and leave the prior alone: $\pi_T(\theta) \propto p(\theta)\, p(y \mid \theta)^{1/T}$. Then the hottest Santa samples (nearly) the prior, which is always a sensible town, instead of a flattened posterior that might stretch off to infinity. The swap rule is the same, with log-likelihoods in place of log-posteriors.

In practice, in R, my own [`ptmc`](https://github.com/dchodge/ptmc) package ([docs](https://dchodge.github.io/ptmc/)) is built for exactly this kind of multimodal problem. In Python, TensorFlow Probability has `tfp.mcmc.ReplicaExchangeMC`, and `ptemcee` adds tempering to the `emcee` ensemble sampler. In Julia, `Pigeons.jl` runs a modern non-reversible version of parallel tempering (Syed et al. 2022) that also works with Stan models, and can spread the Santas over many machines.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="Warm enough, with rungs close enough, and then stop adding Santas." >}}

{{< figure src="fig2-rudolph.svg" alt="Trace plots of x for four sleighs in Two Villages: on their own, each stays in one village; with four warm helpers, all four jump between villages hundreds of times" caption="**Figure 2.** The Rudolph check on Two Villages. Top: four lone random-walk Santas from scattered starts. Each sticks to one village (two cross once each), so they disagree about the villages' shares, from 0% to 100% in the small village, and R̂ = 2.0. Bottom: the same four Santas, each with four warmer helpers. Each crosses about 1,100 times in 20,000 iterations, all four put 28–30% in the small village, and R̂ = 1.00." >}}

- **Warm enough comes first.** The hottest Santa has to be able to cross the lake himself. If none can, swaps just shuffle the same few Santas between villages, in the wrong proportions: with the hottest at T = 1.5, the real Santa still jumps between villages often but spends 21% of his time in the small one instead of 30% (Figure 3). Frequent crossings don't prove the answer is right.
- **Rungs close enough comes second.** Neighbouring Santas need to accept a fair share of swaps, roughly 20–40% (Atchadé et al. 2011). If they're too far apart in temperature, good houses don't get handed down: one helper at T = 50 swaps only 4% of the time. Spacing temperatures evenly on a log scale, as here, is a good start. Keep an eye on the swap rate between each pair of neighbours as well as the average.
- Every extra Santa is another model run per iteration. In Figure 3, eight Santas do worse than three for the same budget. In higher dimensions you need more rungs to keep the swap rates up (roughly in proportion to $\sqrt{d}$), which is where the cost really bites.
- Each Santa needs his own step size. A hop that suits the real town is far too timid for a Santa at T = 50. Tune each one, or scale with $\sqrt{T}$ as here.
- Only the real Santa counts. Don't pool the warm Santas' houses into your results, because they're samples from the wrong towns.
- Check the share as well as the mixing. In a multimodal posterior, the quantity that's hardest to get right is how much weight each mode gets. Run several independent ladders from different starts and check they agree on it.

{{< figure src="fig3-ladder.svg" alt="Error in the small village's estimated share against the temperature of the hottest Santa, for ladders of 2, 3, 5 and 8 Santas: high below T = 3, low and flat above, with 8 Santas worst throughout and 2 Santas getting worse again at high temperatures" caption="**Figure 3.** How hot, and how many? Every Santa starts in the big village and gets 60,000 model runs in total. Below T = 3 nobody crosses the lake properly and the small village's share comes out wrong. Above that, almost any ladder works. Two Santas get worse again at high temperatures, as their swap rate falls to a few per cent; eight Santas are worst throughout, because they split the budget eight ways." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers in the home town, and the right answer at last in Two Villages." >}}

In the home town, 6,000 iterations of five Santas (temperatures 1 to 50) give:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.65–1.83 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.85 | 1.62–2.13 |
| R₀ = β/γ | 3.21 | 2.81–3.71 |

Eight Santas, one answer. And in Two Villages, for the first time, four sleighs from scattered starts agree: 28–30% of the children are in the small village. The truth is 30%.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="The first full row of ticks." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/). Five Santas, at temperatures from 1 to 50, evenly spaced on a log scale. Each gets a pilot run to tune his own step size (not counted, as for every Santa). Each iteration costs five model runs, one per Santa.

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

Two Villages gets its first ✓: all four sleighs agree on the villages' shares, and R̂ = 1.00. Candy Cane Lane is a new record, five times better than slice sampling, the only other Santa to pass. The warm Santas run up the arms, which the real one would rarely reach, and pass those houses down. The Wreath is fine too, as warm Santas cut across the hole in the ring.

The home town and the Long Lane are expensive. There's only one village in each, so the helpers are dead weight: each costs a model run per iteration and adds almost nothing, and the home-town score is a third of Day 1's.

So this is the first Santa with a tick in every column, but the best Santa only on Candy Cane Lane and Two Villages. Insurance isn't free.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="When you suspect more than one mode, and can afford the helpers." >}}

Reach for parallel tempering when:

- You suspect separate modes: label switching, competing explanations of an outbreak, change points, or simply a posterior you don't understand yet.
- You have spare processor cores. The Santas can fly in parallel, so wall-clock time need not go up even though the model-run bill does.
- You have a black-box model. No gradients are needed, and each Santa can be any sampler you like, including Day 2's adaptive one.
- You'd like the model evidence. Running the ladder all the way to the prior (temper only the likelihood) lets you estimate the marginal likelihood for model comparison by thermodynamic integration, almost for free.

Look elsewhere when:

- There's only one mode. You're paying $K$ times over for nothing.
- There are many parameters and a narrow posterior. You'll need lots of rungs to keep the swap rates up, and the bill grows with them.
- The modes are very different shapes. A ladder that suits one may not suit the other, and the share of each can be slow to settle.

Eight Santas so far, and every one of them has been one sleigh (or several) taking one house at a time. What if instead you sent a whole flock of Santas, and each one used the others to work out where to fly next?... Tomorrow's door: no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From spin glasses to Bayesian model comparison." >}}

- Swendsen, R. H. & Wang, J.-S. (1986). Replica Monte Carlo simulation of spin-glasses. *Physical Review Letters*, 57(21), 2607–2609. [doi:10.1103/PhysRevLett.57.2607](https://doi.org/10.1103/PhysRevLett.57.2607)
- Geyer, C. J. (1991). Markov chain Monte Carlo maximum likelihood. In *Computing Science and Statistics: Proceedings of the 23rd Symposium on the Interface*, 156–163.
- Earl, D. J. & Deem, M. W. (2005). Parallel tempering: theory, applications, and new perspectives. *Physical Chemistry Chemical Physics*, 7(23), 3910–3916. [doi:10.1039/B509983H](https://doi.org/10.1039/B509983H)
- Atchadé, Y. F., Roberts, G. O. & Rosenthal, J. S. (2011). Towards optimal scaling of Metropolis-coupled Markov chain Monte Carlo. *Statistics and Computing*, 21(4), 555–568. [doi:10.1007/s11222-010-9192-1](https://doi.org/10.1007/s11222-010-9192-1)
- Syed, S., Bouchard-Côté, A., Deligiannidis, G. & Doucet, A. (2022). Non-reversible parallel tempering: a scalable highly parallel MCMC scheme. *J. R. Stat. Soc. B*, 84(2), 321–350. [doi:10.1111/rssb.12464](https://doi.org/10.1111/rssb.12464)

{{< mcmc-end >}}

*Happy New Year, and see you tomorrow.* 🎄
