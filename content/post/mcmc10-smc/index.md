---
title: "Day 10: Sequential Monte Carlo"
subtitle: "🤸🤸🤸🤸🤸🤸🤸🤸🤸🤸 · A crowd of Santas starts everywhere, and the town comes slowly into focus"
summary: "Day 10 of 12: sequential Monte Carlo, which starts a crowd of Santas spread over the prior and sharpens the town in stages, weighing, copying and moving them, and gets the model evidence for free."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2027-01-03T07:00:00+01:00"
lastmod: "2027-01-03T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the tenth day of Christmas, my sampler gave to me: a Santa crowd that comes into focus, a Santa who flies in a flock, a Santa with warm helpers, a Santa who knows when to stop, a Santa who glides on momentum, a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

Every Santa so far has started somewhere and wandered. Burn-in is the time it takes him to forget where he started. In Two Villages, where he started decides the answer: he finds one village and stays there. Day 8's warm helpers fixed that by keeping a flatter copy of the town running alongside the real one.

Today, Santa doesn't start anywhere in particular. A crowd of a thousand Santas starts everywhere the prior allows, on a map with the town almost invisible. Then the town comes into focus, a little at a time. At each stage, Santas in good houses get copied, Santas in bad ones are sent home, and everyone takes a few hops in the slightly sharper town. By the time the town is fully in focus, the crowd is the posterior, and nobody had to wander there.

{{< mcmc-gift to="anyone with more than one mode, a model comparison to make, or a pile of processor cores" from="Neal (2001), Chopin (2002); Del Moral, Doucet & Jasra (2006)" inside="A crowd of Santas drawn from the prior, and a town that sharpens in stages" batteries="Not required" assembly="How many Santas, how many hops per stage, and how fast to sharpen" >}}

{{< mcmc-section tag="Motivation" title="No burn-in, no getting stuck" teaser="Start from the prior, which you can sample, and work towards the posterior, which you can't." open="true" >}}

There's one distribution in every Bayesian analysis that's easy to sample: the prior. A thousand draws of β and γ from their half-normal priors take no time at all. The posterior is the hard part. MCMC gets there by wandering, and wandering is where every problem so far has come from: burn-in, sticky chains, villages never visited.

Sequential Monte Carlo (SMC) builds a bridge of distributions from the prior to the posterior, and walks a whole crowd across it. Each step of the bridge is small, so the crowd at one step is nearly right for the next, and needs only a little correcting.

Two bonuses come with it. Because the crowd starts spread over the whole prior, it starts in every village at once, and nobody has to cross a lake. And the correcting weights, multiplied up along the bridge, give the **model evidence** $p(y)$: the number you need to compare one transmission model with another, and the one number MCMC never gives you.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Weigh, resample, hop" teaser="Sharpen the town a little, then fix up the crowd." open="true" >}}

First, the bridge. Raise the likelihood to a power $\phi$ between 0 and 1, the **focus**:

$$\pi_\phi(\theta) \propto p(\theta)\, p(y \mid \theta)^{\phi}.$$

At $\phi = 0$ it's the prior; at $\phi = 1$ the posterior. In between, the data count for only a fraction of their weight (Figure 1). It's [Day 8's](/post/mcmc08-parallel-tempering/) warmed town, with $\phi = 1/T$, used the other way round: instead of keeping warm copies running alongside, the crowd passes through them one after another, from flat to sharp.

{{< figure src="fig1-focus.svg" alt="Two Villages at four stages of focus, from a flat map covered evenly by red dots to two tight clusters of dots on the two villages" caption="**Figure 1.** Two Villages coming into focus, with 1,000 Santas. At φ = 0 the map is flat and the crowd is spread evenly over it: half in the small village's half of town. At φ = 0.14 the villages are blurry hills, at φ = 0.53 they are clear, and at φ = 1 they are the real town. The small village's share of the crowd falls from 50% to 31%, against the true 30%, without any Santa ever crossing the lake." >}}

Start with $N$ Santas drawn from the prior, and $\phi = 0$. Then, at each stage (Figure 2):

1. **Choose how far to sharpen.** Pick the next focus $\phi'$ so that the weights in step 2 aren't too lopsided: their effective sample size, $(\sum w_i)^2 / \sum w_i^2$, should be half the crowd. Found by bisection, so the sampler sharpens fast where it can and slowly where it must.
2. **Weigh.** Give Santa $i$ the weight $w_i = p(y \mid \theta_i)^{\phi' - \phi}$, which is how much better his house looks in the sharper town. The weights cost nothing, since each Santa's likelihood is already known.
3. **Resample.** Draw $N$ Santas from the crowd with probability proportional to weight. Heavy Santas get several copies; light ones are dropped. Everyone's weight is equal again.
4. **Hop.** Copies sitting on the same house are no use, so every Santa takes a few random-walk Metropolis hops in the new town $\pi_{\phi'}$. The step's size and shape come from the crowd's own spread (like Day 2's learned shape, but learned from the crowd, for free), scaled to keep about a quarter of hops accepted.

Repeat until $\phi = 1$. The crowd is then a sample from the posterior.

{{< figure src="fig2-stage.svg" alt="Four rows showing a one-dimensional crowd of 24 dots: evenly sized, then sized by weight, then stacked copies of the heavy ones, then spread out again" caption="**Figure 2.** One stage, on a single street. The crowd fits the town at φ = 0.15 (1). Sharpening to φ = 0.6, each Santa is weighed by how much better his house now looks: dots far out in the tails shrink to nothing (2). Resampling copies the heavy Santas and drops the light ones, leaving 18 different houses for 24 Santas (3). A few hops spread the copies out over the new, sharper town (4)." >}}

It works for this reason. If the crowd is a sample from $\pi_\phi$, weighting it by $\pi_{\phi'}/\pi_\phi = p(y\mid\theta)^{\phi'-\phi}$ makes it a weighted sample from $\pi_{\phi'}$, which is just importance sampling. Resampling keeps it so (with some extra noise), and so do the hops, because each is a Metropolis step that leaves $\pi_{\phi'}$ unchanged. So the crowd is right at every stage, not just in the limit of a long run. The only approximation is a finite crowd.

The evidence comes for free. The average weight at each stage estimates the ratio of the normalising constants of $\pi_{\phi'}$ and $\pi_\phi$. Multiply them along the bridge and you have $p(y) = \int p(\theta)\,p(y\mid\theta)\,d\theta$:

$$\widehat{p(y)} = \prod_{\text{stages}} \frac{1}{N}\sum_{i=1}^N w_i.$$

As for cost, each hop is one model run per Santa; weighing and resampling are free. In the home town, 1,000 Santas need 5 stages of 5 hops: about 25,000 model runs. Every Santa's hops are independent of every other's, so they can run on as many cores as you have.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch the town come into focus, one phase at a time." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **"Two Villages".** Slow it down, or use Step, one phase at a time. The map starts flat and the crowd covers it. *Weigh*: the dots change size (big = heavy). *Resample*: the small dots vanish and the big ones become stacks of copies. *Hop*: the copies spread out. The map sharpens at each stage. Watch "weight in the small village" fall from about 50% to about 30% over three stages, with nobody ever crossing the lake.
2. **"Home town".** The prior spreads the crowd far beyond the map (β up to 5, γ up to 2), so at first only a handful of Santas are visible. Five stages later the whole crowd is in town. Watch the log evidence settle near −406.
3. **"No hops".** Resampling without hopping. Every stage throws away the light Santas and copies the heavy ones, and nothing ever spreads the copies out again. In my runs, 500 Santas end on about a dozen different houses. The epidemic curves on the right collapse onto a few lines.
4. **"Too few Santas (N = 50)".** Run it a few times. The small village's final weight jumps around from run to run, sometimes far from 30%.
5. **"Big steps (ESS 5%)".** Sharpen as fast as possible: each stage keeps only 5% of the crowd's effective size. The home town takes two stages instead of five, at less than half the cost, but each resample keeps fewer of the crowd's houses.
6. **"The Long Lane", "Candy Cane Lane", "The Wreath".** The crowd fills the lane, the arms of the candy cane and the whole ring, because it starts out covering all of them.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Four steps in a loop." >}}

SMC needs the posterior in two parts: a prior you can draw from, and a likelihood. In R:

```r
smc <- function(log_prior, log_lik, sample_prior, N = 1000, n_hops = 5, ess_target = 0.5) {
  x <- sample_prior(N)                                  # N x d matrix, from the prior
  lpr <- apply(x, 1, log_prior); ll <- apply(x, 1, log_lik)
  phi <- 0; log_Z <- 0; scale <- 2.38 / sqrt(ncol(x))
  ess <- function(lw) { w <- exp(lw - max(lw)); sum(w)^2 / sum(w^2) }
  while (phi < 1) {
    # 1. how far to sharpen: as far as possible, keeping ESS >= ess_target * N
    f <- function(phi_new) ess((phi_new - phi) * ll) - ess_target * N
    phi_new <- if (f(1) >= 0) 1 else uniroot(f, c(phi, 1))$root
    # 2. weigh
    lw <- (phi_new - phi) * ll
    log_Z <- log_Z + max(lw) + log(mean(exp(lw - max(lw))))
    phi <- phi_new
    # 3. resample (systematic)
    w <- exp(lw - max(lw)); w <- w / sum(w)
    idx <- findInterval((runif(1) + 0:(N - 1)) / N, c(0, cumsum(w)), all.inside = TRUE)
    x <- x[idx, , drop = FALSE]; lpr <- lpr[idx]; ll <- ll[idx]
    # 4. hop, with steps shaped like the crowd
    L <- t(chol(cov(x)))
    for (h in seq_len(n_hops)) {
      prop <- x + scale * t(L %*% matrix(rnorm(length(x)), ncol(x)))
      lpr_p <- apply(prop, 1, log_prior)
      ll_p <- rep(-Inf, N)
      in_prior <- is.finite(lpr_p)                       # no model run outside the prior
      ll_p[in_prior] <- apply(prop[in_prior, , drop = FALSE], 1, log_lik)
      ok <- in_prior & log(runif(N)) < (lpr_p + phi * ll_p) - (lpr + phi * ll)
      x[ok, ] <- prop[ok, ]; lpr[ok] <- lpr_p[ok]; ll[ok] <- ll_p[ok]
      scale <- scale * exp(mean(ok) - 0.25)             # aim for ~25% accepted
    }
  }
  list(x = x, log_Z = log_Z)
}
```

And in Python:

```python
import numpy as np
from scipy.optimize import brentq

def smc(log_prior, log_lik, sample_prior, N=1000, n_hops=5, ess_target=0.5,
        rng=np.random.default_rng()):
    x = sample_prior(N, rng)                                  # N x d array, from the prior
    d = x.shape[1]
    lpr = np.array([log_prior(xi) for xi in x])
    ll = np.array([log_lik(xi) for xi in x])
    phi, log_Z, scale = 0.0, 0.0, 2.38 / np.sqrt(d)
    def ess(lw):
        w = np.exp(lw - lw.max()); return w.sum() ** 2 / (w ** 2).sum()
    while phi < 1:
        # 1. how far to sharpen: as far as possible, keeping ESS >= ess_target * N
        f = lambda phi_new: ess((phi_new - phi) * ll) - ess_target * N
        phi_new = 1.0 if f(1.0) >= 0 else brentq(f, phi, 1.0)
        # 2. weigh
        lw = (phi_new - phi) * ll
        log_Z += lw.max() + np.log(np.mean(np.exp(lw - lw.max())))
        phi = phi_new
        # 3. resample (systematic)
        w = np.exp(lw - lw.max()); w /= w.sum()
        idx = np.minimum(np.searchsorted(np.cumsum(w), (rng.uniform() + np.arange(N)) / N), N - 1)
        x, lpr, ll = x[idx], lpr[idx], ll[idx]
        # 4. hop, with steps shaped like the crowd
        L = np.linalg.cholesky(np.cov(x.T))
        for _ in range(n_hops):
            prop = x + scale * rng.standard_normal((N, d)) @ L.T
            lpr_p = np.array([log_prior(p) for p in prop])
            ll_p = np.array([log_lik(p) if np.isfinite(lp) else -np.inf   # no model run outside the prior
                             for p, lp in zip(prop, lpr_p)])
            with np.errstate(invalid="ignore"):
                ok = np.log(rng.uniform(size=N)) < (lpr_p + phi * ll_p) - (lpr + phi * ll)
            x[ok], lpr[ok], ll[ok] = prop[ok], lpr_p[ok], ll_p[ok]
            scale *= np.exp(ok.mean() - 0.25)                 # aim for ~25% accepted
    return x, log_Z
```

For the boarding school, `sample_prior` draws β and γ from their half-normal priors, `log_prior` is Day 1's prior and `log_lik` its negative-binomial likelihood.

In Python, PyMC's `pm.sample_smc()` runs this kind of tempered SMC on any PyMC model and reports the log evidence; Nicolas Chopin's `particles` library and BlackJAX (`blackjax.adaptive_tempered_smc`) give you more control. In R, `BayesianTools` has an SMC sampler alongside its MCMC ones, with the same model setup. Chopin & Papaspiliopoulos (2020) is the book to read.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="No chains to check, so check the crowd, and run it more than once." >}}

SMC has no chains, so there's no trace to look at and no R̂ within a run. The Rudolph check becomes: run several independent crowds and see whether they agree.

{{< figure src="fig3-rudolph.svg" alt="Left: the small village's weight after each stage for four runs, falling from about 50% at the prior to between 26% and 33% at the end. Right: final weights over 100 runs for N = 50, 200 and 1,000, getting tighter around 30% as N grows" caption="**Figure 3.** The Rudolph check on Two Villages. Left: four runs of 1,000 Santas (the scoreboard's seeds). Each starts with about half its weight in the small village and ends between 26% and 33% (truth 30%). Right: the final weight over 100 runs each. With 50 Santas it ranges from 2% to 50% (standard deviation 8 points); with 200, from 20% to 42% (5 points); with 1,000, from 26% to 36% (2 points)." >}}

- **Run it more than once.** A single run gives one crowd and one evidence estimate, and no idea how noisy either is. A few independent runs show the spread (Figure 3). They're independent and can run at the same time.
- The crowd size sets the precision. How much weight each mode gets is decided by how many Santas happen to be near it when the weights are applied. A small crowd gets the share roughly right on average, but with lots of noise (Figure 3, right).
- **Hop enough, or the crowd collapses.** Resampling makes copies; only hops spread them out. Without hops, 1,000 Santas in the home town end on 26 different houses (Figure 4), and one run's estimate of β's spread was 42% too small. Count the different houses in the final crowd, and check the hop acceptance rate at the last stages.
- Don't hop too much, though. Every hop is another 1,000 model runs. In the home town, 3 hops per stage gave the most effective draws per model run (Figure 4), and 20 hops a quarter as many. The scoreboard uses 5, a bit on the safe side. Some implementations, like PyMC's, keep hopping at each stage until the Santas have moved far enough, which is a safer rule in harder towns.
- The hops must work in the final town. At $\phi$ near 1 the hops are a random walk in the real posterior. If that would be hopeless for Day 1's Santa (many parameters, narrow curved ridges), the copies won't spread out and the crowd collapses. SMC rescues you from getting stuck between modes, not from a bad move within one.
- Don't sharpen too fast. A low ESS target means fewer stages, but each resample keeps only a few of the crowd's houses, and the hops have more to repair. Half the crowd is the usual choice.
- The prior has to be proper and possible to sample. A flat prior on the whole real line won't do. A very vague prior works, but costs extra stages: the home town needs 5 to sharpen from the half-normal priors, the Long Lane only 3.
- The evidence is noisy too. Over 100 runs, the home town's log evidence had a standard deviation of 0.11. With many parameters it gets much noisier. Report its spread over several runs.

{{< figure src="fig4-hops.svg" alt="Left: different houses at the end out of 1,000, against hops per stage: 26 with no hops, 578 with one, 969 with five, 1,000 with twenty. Right: effective draws per 1,000 model runs, peaking at 47 with three hops" caption="**Figure 4.** How many hops per stage? Home town, 1,000 Santas, 60 runs per setting. Left: with no hops the crowd collapses onto 26 different houses; one hop per stage gives 578, five give 969. Right: effective draws per 1,000 model runs (from the spread of the posterior mean across runs) peak at 3 hops per stage. Beyond that, extra hops cost more than they add." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers, plus a number nobody else could give." >}}

In the home town, 1,000 Santas, five stages (focus 0, 0.013, 0.055, 0.17, 0.55, 1) and 24,453 model runs give:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.65–1.81 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.61–2.15 |
| R₀ = β/γ | 3.22 | 2.80–3.72 |

All ten Santas agree. SMC also gives one more number: **log p(y) = −406.0** (standard deviation 0.11 over 100 runs). On its own it means little; it comes into its own when a second model, say one with a latent period, gets a log evidence of its own to compare with it.

Is the evidence right? In the toy towns we can work it out exactly. For Two Villages, with its flat prior over the map, the exact log evidence is −3.78; SMC gives −3.77 on average over 100 runs. For the Wreath, exactly −2.03; SMC gives −2.03.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Three records, and Two Villages done thirteen times better." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/), as far as they go. 1,000 Santas, 5 hops per stage, ESS target 50%. In the toy towns the prior is flat over a box that holds all the town (Candy Cane Lane's box runs well past the top of the map, to hold its arms). There's no chain, so no autocorrelation: the effective sample size is the posterior variance divided by the variance of the posterior mean across 100 independent runs, which is what ESS is meant to measure. The correctness check uses four runs, like four sleighs: means and spreads against the truth, and R̂ across the four crowds.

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

Two Villages scores 58, thirteen times parallel tempering's 4.3, the only other pass. The crowd starts in both villages, and the weights sort out the shares. The Wreath and Candy Cane Lane are both records: 62 on the Wreath, three times HMC's 19, and 19 on Candy Cane Lane, four times parallel tempering's 4.4. The crowd covers the whole ring and both arms from the start, so it never has to walk round.

The Long Lane gets 65, second only to Day 2's adaptive Santa. Three stages are enough here, because the first five days of data don't say much. The home town's 40 is respectable but well behind HMC, MALA and Day 1. A single round hill is where wandering works well, and the crowd pays for building its bridge.

A word of caution before crowning it. Two parameters flatter SMC: a thousand Santas cover a 2D prior well, and a random walk shaped like the crowd is a good hop. With many parameters it needs more stages, and its hops become Day 1's Santa in many dimensions, with all his problems.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="Several modes, model comparison, many cores." >}}

Reach for SMC when:

- You suspect several modes. The crowd starts in all of them, and the weights get the shares right without anyone having to cross between them.
- You want to compare models. The evidence comes with the posterior, ready for Bayes factors: SIR against SEIR, one strain against two, with and without seasonality.
- You have many cores, or a GPU. Every Santa's hops are independent, so a thousand model runs can go at once. In wall-clock time this can beat any single chain.
- Your data arrive over time. Instead of sharpening the likelihood, add the data a day at a time: each new day's data is the next stage of the bridge (Chopin 2002). This is where the "sequential" comes from, and it suits updating an outbreak analysis as new case counts come in.

Look elsewhere when:

- There are many parameters and a narrow posterior. You'll need many stages, and the random-walk hops struggle at the end. (Gradient-based hops help: PyMC and BlackJAX can use HMC moves inside SMC.)
- Each model run is slow and you have no spare cores. You need thousands of runs per stage, and you can't stop early with a rough answer the way you can with a chain.
- Your prior is improper or hard to sample.

All ten Santas so far have needed the list: for any house, a number saying how good the children there are (the likelihood). But some models can be run forwards but never written down: a stochastic outbreak simulation can produce a thousand plausible epidemics, but not the probability of the one you saw. What if Santa can't read the list at all, and can only roll the dice?... Tomorrow's door: no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From annealing to particle filters for static models." >}}

- Neal, R. M. (2001). Annealed importance sampling. *Statistics and Computing*, 11(2), 125–139. [doi:10.1023/A:1008923215028](https://doi.org/10.1023/A:1008923215028)
- Chopin, N. (2002). A sequential particle filter method for static models. *Biometrika*, 89(3), 539–552. [doi:10.1093/biomet/89.3.539](https://doi.org/10.1093/biomet/89.3.539)
- Del Moral, P., Doucet, A. & Jasra, A. (2006). Sequential Monte Carlo samplers. *J. R. Stat. Soc. B*, 68(3), 411–436. [doi:10.1111/j.1467-9868.2006.00553.x](https://doi.org/10.1111/j.1467-9868.2006.00553.x)
- Jasra, A., Stephens, D. A., Doucet, A. & Tsagaris, T. (2011). Inference for Lévy-driven stochastic volatility models via adaptive sequential Monte Carlo. *Scandinavian Journal of Statistics*, 38(1), 1–22. [doi:10.1111/j.1467-9469.2010.00723.x](https://doi.org/10.1111/j.1467-9469.2010.00723.x)
- Chopin, N. & Papaspiliopoulos, O. (2020). *An Introduction to Sequential Monte Carlo*. Springer. [doi:10.1007/978-3-030-47845-2](https://doi.org/10.1007/978-3-030-47845-2)

{{< mcmc-end >}}

*See you tomorrow.* 🎄
