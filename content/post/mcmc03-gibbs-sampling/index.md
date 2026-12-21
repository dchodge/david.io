---
title: "Day 3: Gibbs sampling"
subtitle: "🐔🐔🐔 · Santa flies one street at a time, and the elves tell him exactly where to land"
summary: "Day 3 of 12: Gibbs sampling, the sampler that never rejects anything, and why it's rarer in infectious disease models than the textbooks suggest."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-27T07:00:00+01:00"
lastmod: "2026-12-27T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the third day of Christmas, my sampler gave to me: a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

The first two Santas had the same basic routine: [pick a house nearby](/post/mcmc01-random-walk-metropolis/), check the list, and sometimes refuse to go. [Yesterday's](/post/mcmc02-adaptive-metropolis/) got cleverer about *which* house to pick, but he still wasted a third or more of his hops on houses he then turned down.

Today's Santa never turns anything down. He gives up flying in any direction he likes and sticks to one street at a time, first east–west, then north–south. In exchange, the elves have already been down that street. They know how many good children live in every house on it, and they send him straight to one, chosen in proportion. There are no proposals and no rejections, so the acceptance rate is 100%.

If you learned Bayesian statistics with BUGS or JAGS, this is the sampler that was doing most of the work behind the scenes.

{{< mcmc-gift to="anyone whose model breaks into pieces they can sample exactly, one parameter at a time" from="Geman & Geman (1984), brought to statistics by Gelfand & Smith (1990)" inside="one parameter at a time, each drawn exactly from its conditional" batteries="No" assembly="None, if the elves are free. A lot, if they aren't" >}}

{{< mcmc-section tag="Motivation" title="Why bother rejecting anything?" teaser="Two parameters are hard together. One at a time, they're easy." open="true" >}}

Sampling $\beta$ and $\gamma$ *together* from the posterior is hard, which is why we've needed proposals and list-checking. But hold one of them fixed and the problem shrinks to a single dimension. Fix $\gamma = 0.45$, say, and ask: given that recovery rate, which transmission rates fit the boarding-school data? That question has only one dimension, and those are easy.

On Santa's map, fixing $\gamma$ means flying along one east–west street. The distribution of good children along that street is the **full conditional** $\pi(\beta \mid \gamma, y)$. Gibbs sampling just alternates between streets:

{{< figure src="fig1-sweep.svg" alt="One Gibbs sweep: an east–west move then a north–south move, with the conditional density drawn along each street" caption="**Figure 1.** One Gibbs sweep in the home town. ① Along the east–west street (γ fixed), the elves' profile shows where the good children live, and Santa lands somewhere under it. ② Then along the north–south street through his new house (β fixed). Two moves, no rejections." >}}

If every move is an exact draw from the right conditional, the chain ends up sampling the full two-dimensional posterior. You never need a proposal, a step size or an acceptance rate.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="One street at a time" teaser="The shortest algorithm in the series, plus the small print." open="true" >}}

Starting from any house $(\beta_0, \gamma_0)$, repeat:

1. East–west: draw $\beta_{i+1} \sim \pi(\beta \mid \gamma_i, y)$
2. North–south: draw $\gamma_{i+1} \sim \pi(\gamma \mid \beta_{i+1}, y)$

That's one **sweep**. With $d$ parameters a sweep visits $d$ streets, always using the latest value of everything else.

Why does it work? Each move is actually a Metropolis–Hastings step whose proposal is the conditional itself, and plug that into Day 1's list check and the acceptance probability comes out as exactly 1. So Gibbs is a special case of Metropolis, one where the proposal is so good that nothing is ever refused.

The one requirement is that you can draw from every full conditional, and that's stricter than anything Days 1 and 2 asked for. Metropolis only needs the posterior *up to a constant*, because the constant cancels in the list check. Gibbs needs to draw exactly from

$$\pi(\beta \mid \gamma, y) = \frac{p(y \mid \beta, \gamma)\, p(\beta)}{\int p(y \mid \beta', \gamma)\, p(\beta')\, d\beta'},$$

and that means the one-dimensional integral on the bottom has to be tractable, or at least there has to be some other exact way to sample. The elves need a complete list of the street, where Metropolis only had to compare two houses. There are two cases:

- **The elves are free.** With conjugate priors the conditional is a named distribution (Gamma, Normal, Beta…), and you draw from it in one line of code. This is the textbook case, and it's why Gibbs took over in the 1990s.
- **The elves charge by the door.** Our SIR model involves solving an ODE, so $\pi(\beta \mid \gamma, y)$ isn't anything with a name. The fallback used here, *griddy Gibbs* (Ritter & Tanner, 1992), sends the elves to knock on $K$ evenly spaced doors along the street, i.e. run the model $K$ times, and then draws from that profile. It's exact up to the grid, but each move now costs $K$ model runs instead of one.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch Santa zigzag, and watch the elves' bill go up." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. Press Play in the home town. Santa's path is made entirely of horizontal and vertical lines. The gold profile is what the elves found along the current street. Acceptance is stuck at 1.00, because nothing is ever rejected.
2. Watch the "doors knocked" counter. Every single move costs 80 model runs. Day 1's Santa would have made 80 hops for the same price.
3. **"The Long Lane".** The streets run east–west and north–south, but the ridge runs diagonally, so every street crosses it at an angle and the good children are crammed into a short stretch. Santa can only creep along the ridge in tiny staircase steps.
4. **"The Wreath".** This is the surprise of the day: a street that crosses the ring meets it twice, so the elves' profile has two bumps, and Santa can be sent straight across the hole in a single move. Compare that with Day 1, where Santa had to walk all the way round.
5. **"Two Villages".** The villages sit diagonally from each other, so most streets only pass through one. But the east–west street halfway between them skims the edge of both. Every so often Santa wanders out that far, and one move takes him across the frozen lake. Count how long you wait between crossings.
6. **"Lazy elves (K = 6)".** With too few doors the profile turns blocky, and Santa lands in the wrong places. The answer is now biased, and no amount of running will fix it.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Two loops and a weighted coin, plus what happens when the elves are free." >}}

Griddy Gibbs, as in the widget, in R:

```r
gibbs <- function(log_post, init, lower, upper, n_iter, K = 100) {
  d <- length(init)
  chain <- matrix(NA, n_iter, d)
  chain[1, ] <- x <- init
  for (i in 2:n_iter) {
    for (k in 1:d) {                                  # one street at a time
      h    <- (upper[k] - lower[k]) / K
      door <- lower[k] + (1:K - 0.5) * h              # the houses along this street
      lp   <- sapply(door, function(v) { x[k] <- v; log_post(x) })  # elves knock on every door
      j    <- sample.int(K, 1, prob = exp(lp - max(lp)))            # pick a house, in proportion
      x[k] <- door[j] + runif(1, -h / 2, h / 2)       # land somewhere inside it
    }
    chain[i, ] <- x
  }
  chain
}
```

And in Python:

```python
import numpy as np

def gibbs(log_post, init, lower, upper, n_iter, K=100, rng=np.random.default_rng()):
    d = len(init)
    chain = np.empty((n_iter, d))
    chain[0] = x = np.asarray(init, dtype=float)
    for i in range(1, n_iter):
        for k in range(d):                                    # one street at a time
            h = (upper[k] - lower[k]) / K
            doors = lower[k] + (np.arange(K) + 0.5) * h       # the houses along this street
            lp = np.array([log_post(np.r_[x[:k], v, x[k+1:]]) for v in doors])  # knock on every door
            w = np.exp(lp - lp.max())
            j = rng.choice(K, p=w / w.sum())                  # pick a house, in proportion
            x = x.copy()
            x[k] = doors[j] + rng.uniform(-h / 2, h / 2)      # land somewhere inside it
        chain[i] = x
    return chain
```

`log_post` is exactly the same function as on Day 1, and `lower`/`upper` need to cover everywhere the posterior has real mass: Santa can't land on a street the elves didn't walk.

Infectious disease modelling does have one famous case where the elves are free. Take a *stochastic* SIR model and pretend you know every infection and recovery time. With Gamma priors, both conditionals are Gamma:

$$
\beta \mid \cdot \sim \text{Gamma}\left(a_\beta + n_I,\ b_\beta + \int_0^T \frac{S(t)\,I(t)}{N}\,dt\right), \qquad
\gamma \mid \cdot \sim \text{Gamma}\left(a_\gamma + n_R,\ b_\gamma + \int_0^T I(t)\,dt\right)
$$

where $n_I$ and $n_R$ count the infections and recoveries. You never actually know the infection times, so they become extra unknowns, updated with Metropolis steps, while $\beta$ and $\gamma$ get these one-line exact draws (O'Neill & Roberts, 1999). That pattern of exact draws where you can and Metropolis where you can't is called **Metropolis-within-Gibbs**, and it's how Gibbs actually shows up in modern epidemic models.

In R, JAGS (via `rjags`) and `nimble` build a Gibbs sampler for you automatically, using conjugate updates where they spot them and slice or Metropolis updates elsewhere. `MCMCpack` has ready-made Gibbs samplers for standard regressions. In Python, PyMC uses Gibbs-style steps for discrete variables (`pm.CategoricalGibbsMetropolis`, `pm.BinaryGibbsMetropolis`), and NumPyro's `HMCGibbs` lets you write your own conditional updates alongside HMC.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="A 100% acceptance rate tells you precisely nothing." >}}

{{< figure src="fig2-zigzag.svg" alt="Gibbs paths in the home town and on the Long Lane" caption="**Figure 2.** Thirty Gibbs sweeps in two towns. In the home town (β and γ barely correlated) Santa is in the right neighbourhood after one sweep, and successive sweeps are nearly independent. On the Long Lane (correlation 0.98) every street crosses the ridge almost at once, so each move is tiny and Santa creeps along it in a staircase. The result is 40 times less information per sweep." >}}

- **Correlation is Gibbs's kryptonite.** The streets always run along the parameter axes. If the posterior lies diagonally, each conditional is narrow and Santa moves in tiny steps. The rule of thumb is that the cost goes up roughly like $1/(1-\rho^2)$, which is about 25 times worse at $\rho = 0.98$.
- Fix it by rotating the town. Swap $\beta$ for the growth rate $r = \beta - \gamma$, the quantity the early data actually pin down, and the ridge lines up with a street. On the Long Lane, Gibbs on $(r, \gamma)$ gets 636 effective draws per 1,000 sweeps instead of 20, a 30-fold gain for one line of algebra. **Blocking**, updating correlated parameters together, does the same job when you can't find a nice reparameterisation.
- A 100% acceptance rate is not a health check. Gibbs accepts everything by construction, even when it's barely moving. As ever, check the ESS and the traces.
- A wrong conditional fails silently. Derive one full conditional incorrectly and the sampler still runs happily, with lovely traces, and converges confidently to the wrong answer. Test it on simulated data where you know the truth, or against a grid, before you trust it.
- Griddy Gibbs is only as good as its grid. Too few doors blurs the profile (try "Lazy elves" in the simulation), and a grid that doesn't cover the whole street cuts off the posterior's tails. The widget's grid is fixed to each town's bounds, which is fine for a demo but risky in a real model.
- Rare crossings can fool one sleigh, though four will usually show them up. In Two Villages, Gibbs sleighs *can* cross, along that one street halfway between the villages, but only once every thousand-odd sweeps. A single sleigh watched for a while looks settled wherever it happens to be. Four sleighs from scattered starts (Figure 3) spend visibly different fractions of the night in each village, and the [Rudolph check](/post/mcmc01-random-walk-metropolis/#convergence-gotchas) gives a mild red nose: $\hat{R} = 1.03$. Mild is the dangerous kind, because it's tempting to round 1.03 down to "fine", but here it means the 30/70 split is still badly estimated after 20,000 sweeps.

{{< figure src="fig3-rudolph.svg" alt="Four Gibbs chains in Two Villages, occasionally jumping between them" caption="**Figure 3.** Four Gibbs sleighs in Two Villages (same scattered starts as the scoreboard). Each jump between villages is a single east–west move along the street halfway between them. The jumps are real but rare, so the sleighs disagree about how much time each village deserves, and R̂ = 1.026." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers again, one street at a time." >}}

In the home town, 6,000 sweeps with $K = 100$ doors per street give:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.65–1.82 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.61–2.14 |
| R₀ = β/γ | 3.22 | 2.80–3.73 |

Same answer as Days 1 and 2, which is the point: every Santa should agree on the home town. The differences are in what it costs to get there, and where each one gets lost.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Best Santa so far per sweep, worst per model run." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/). One Gibbs iteration is a full sweep, and the elves knock on $K = 100$ doors per street, so each sweep costs 200 model runs.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | 107 | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |

That looks like a disaster, but the cost is all in the elves' bill. If the elves were free, as with conjugate conditionals, the right measure would be effective draws per 1,000 *sweeps*:

| If the elves were free | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 3: Gibbs, ESS per 1,000 sweeps | **911** | 20 | ✗ | **951** | ✗ |

In the home town and on the Wreath the draws are nearly independent: almost every sweep is a fresh sample, and nothing so far comes close per iteration. On the Wreath, sending Santa straight across the hole beats walking around the ring.

On the Long Lane it's slow but right. The staircase from Figure 2 costs it dearly, at 20 effective draws per 1,000 sweeps.

Candy Cane Lane is confidently wrong. The candy cane's arms run off the top of the map, and the elves only walk the map. Every sleigh agrees and the traces look lovely, but the answer is still missing the tips of the arms, which is the "grid that doesn't cover the whole street" gotcha caught in the act.

In Two Villages the crossings are too rare, and the Rudolph check gives a red nose (Figure 3).

So Gibbs is superb when its moves are cheap and the posterior lines up with the axes. Our SIR model gives it neither, which is why you rarely see a pure Gibbs sampler in an ODE-based epidemic model.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="Brilliant inside the right model, expensive outside it." >}}

Reach for Gibbs when:

- Your model is built from conjugate pieces, as in hierarchical Normal models, Poisson–Gamma or Beta–Binomial structure, and many regression models. JAGS and NIMBLE will find those pieces for you.
- You have discrete unknowns, such as mixture allocations, latent infection states or change points. Gradient-based samplers can't handle them, and Gibbs is often the natural way in.
- You're augmenting data, such as unobserved infection times. Here the augmented parameters are conjugate and Gibbs handles them beautifully, as in O'Neill & Roberts (1999).

Look elsewhere when:

- The full conditionals aren't tractable. With an ODE model like ours you can still *evaluate* the likelihood, so Gibbs is possible, but nothing is conjugate and every move costs a pile of model runs (griddy) or turns into a Metropolis step anyway (Metropolis-within-Gibbs).
- You can't evaluate the likelihood at all. Many stochastic simulators can generate data but can't tell you the probability of the data you saw. Then the elves can't even knock on the doors, and plain Gibbs is a non-starter unless you augment the model with the hidden events until the likelihood becomes tractable. Samplers built for that situation are behind a later door.
- The parameters are strongly correlated and you can't reparameterise them apart. This is common in transmission models, where $\beta$, $\gamma$ and the reporting rate all trade off against each other.
- The modes sit diagonally from each other.

The textbooks lean on Gibbs because the 1990s were built on BUGS, and for conjugate models it's wonderful. Most infectious disease models today are ODEs or simulators with tangled, correlated parameters, so Gibbs survives mainly as a component inside bigger samplers.

So, three Santas in and Two Villages still hasn't been cracked. Whether tomorrow's Santa manages it... no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="Where the elves learned their trade." >}}

- Geman, S. & Geman, D. (1984). Stochastic relaxation, Gibbs distributions, and the Bayesian restoration of images. *IEEE Trans. Pattern Anal. Mach. Intell.*, PAMI-6(6), 721–741. [doi:10.1109/TPAMI.1984.4767596](https://doi.org/10.1109/TPAMI.1984.4767596)
- Gelfand, A. E. & Smith, A. F. M. (1990). Sampling-based approaches to calculating marginal densities. *JASA*, 85(410), 398–409. [doi:10.1080/01621459.1990.10476213](https://doi.org/10.1080/01621459.1990.10476213)
- Casella, G. & George, E. I. (1992). Explaining the Gibbs sampler. *The American Statistician*, 46(3), 167–174. [doi:10.1080/00031305.1992.10475878](https://doi.org/10.1080/00031305.1992.10475878)
- Ritter, C. & Tanner, M. A. (1992). Facilitating the Gibbs sampler: the Gibbs stopper and the griddy-Gibbs sampler. *JASA*, 87(419), 861–868. [doi:10.1080/01621459.1992.10475289](https://doi.org/10.1080/01621459.1992.10475289)
- O'Neill, P. D. & Roberts, G. O. (1999). Bayesian inference for partially observed stochastic epidemics. *J. R. Stat. Soc. A*, 162(1), 121–129. [doi:10.1111/1467-985X.00125](https://doi.org/10.1111/1467-985X.00125)
- Lunn, D. J., Thomas, A., Best, N. & Spiegelhalter, D. (2000). WinBUGS: a Bayesian modelling framework. *Statistics and Computing*, 10(4), 325–337. [doi:10.1023/A:1008929526011](https://doi.org/10.1023/A:1008929526011)

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
