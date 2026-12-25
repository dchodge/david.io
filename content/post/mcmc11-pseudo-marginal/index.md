---
title: "Day 11: Pseudo-marginal MCMC (and ABC)"
subtitle: "🎶🎶🎶🎶🎶🎶🎶🎶🎶🎶🎶 · Santa can't read the list, so he rolls the dice"
summary: "Day 11 of 12: pseudo-marginal MCMC, which runs Day 1's sampler on a model whose likelihood can only be estimated by simulation, and still gets the exact answer; plus ABC, its looser cousin."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2027-01-04T00:00:00+01:00"
lastmod: "2027-01-04T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the eleventh day of Christmas, my sampler gave to me: a Santa who rolls the dice, a Santa crowd that comes into focus, a Santa who flies in a flock, a Santa with warm helpers, a Santa who knows when to stop, a Santa who glides on momentum, a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

For ten days every Santa has carried the list. At any house he could look up exactly how good the children were: the likelihood, $p(y \mid \theta)$, worked out by solving the SIR equations and adding up the negative-binomial terms.

Real outbreaks aren't that tidy. With one sick boy on day 0, whether the flu takes off at all is down to chance: who he sits next to, who goes home early. A **stochastic** SIR model lets every infection and every recovery happen at a random moment. It's easy to simulate, but the probability of the exact outbreak we saw is a sum over every possible path the epidemic could have taken, and nobody can write it down.

Santa has lost the list. All he can do is roll the dice: simulate outbreaks at a house and see how well they match the data. Today is about doing exact MCMC with nothing but dice.

{{< mcmc-gift to="anyone whose model can be simulated but not written down" from="Beaumont (2003); Andrieu & Roberts (2009); Andrieu, Doucet & Holenstein (2010); and, for ABC, Pritchard et al. (1999)" inside="Day 1's Santa, a bag of dice, and one rule he must never break" batteries="Not required" assembly="How many dice to roll per house, and (for ABC) how close is close enough" >}}

{{< mcmc-section tag="Motivation" title="A list nobody can read" teaser="The likelihood of a stochastic model is a sum over every path the epidemic could have taken." open="true" >}}

Here's the boarding school again, but with chance. Each infection happens at a random moment, at a rate $\beta S I / N$; each recovery at a rate $\gamma I$. The ODE from Day 1 is this model's average. Figure 1 (left) shows 40 outbreaks simulated with the same β and γ: most rise and fall roughly like the data, a few take off late, and 6 of the 40 fizzle out in the first few days.

{{< figure src="fig1-filter.svg" alt="Left: 40 simulated outbreaks in grey, spread widely, with a tight bundle of gold ones running through the data points. Right: histograms of 400 log-likelihood estimates at one house, narrow for P = 100 and very wide for P = 3" caption="**Figure 1.** Left: 40 simulated outbreaks at β = 1.9, γ = 0.52 (grey), and the 40 kept by a particle filter that weighs and resamples them against the data every day (gold). Right: the filter's estimate of the log-likelihood at the same house, 400 times over. With P simulations per estimate, its spread shrinks roughly as 1/√P: a standard deviation of 0.98 with 10, 0.49 with 30 and 0.27 with 100. With 3, it's hopeless: when all three outbreaks fizzle, the estimate is essentially zero, and 16% of them are off the scale." >}}

To use any sampler so far, we'd need $p(y \mid \beta, \gamma)$: the probability that the outbreak, run with chance, produces exactly these 14 counts. That means adding up over every way the epidemic could have unfolded, millions upon millions of paths. It can't be done exactly.

But it can be estimated by simulation, and that turns out to be enough. Plenty of models beyond one boarding school are in this position: individual-based models, models of hospital wards, households and contact networks, and most models with small numbers of cases.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Roll the dice, and keep your roll" teaser="Day 1's Santa, with an estimate in place of the list. One rule makes it exact." open="true" >}}

Step 1 is an honest estimate. The simplest would be to simulate many outbreaks and count how often one matches the data exactly. With counts in the hundreds, none ever will. A **particle filter** does it a day at a time (Figure 1, left). Start $P$ simulated outbreaks. Each day:

1. run every outbreak forward one day;
2. weigh each by how well it explains that day's count: $w_i = p(y_t \mid I_i)$, the same negative-binomial term as before;
3. resample: copy the outbreaks that match, drop the ones that don't (Day 10's trick, applied to outbreaks instead of Santas).

The average weight on day $t$ estimates the probability of that day's count given the days before, so the product over days estimates the whole likelihood:

$$\hat p(y \mid \theta) = \prod_{t=1}^{14} \frac{1}{P} \sum_{i=1}^{P} w_{i,t}.$$

The important property is that this estimate is **unbiased**. Over many rolls of the dice it averages to exactly the true likelihood (Del Moral 2004). Each single estimate is noisy, more so with fewer particles (Figure 1, right).

Step 2 is to use it as the list. Run Day 1's Santa, with $\hat p$ in place of $p$. From his house $\theta$, propose $\theta'$, estimate the likelihood there, and accept with probability

$$\min\left(1,\ \frac{p(\theta')\,\hat p(y \mid \theta')}{p(\theta)\,\hat p(y \mid \theta)}\right).$$

Then there is the rule he must never break. The estimate at his current house, $\hat p(y \mid \theta)$ in the denominator, is the one he rolled *when he arrived there*. He keeps it until he moves. He never rolls again at his own house.

With that rule the chain is exact: its houses are draws from the true posterior, however noisy the estimate (Andrieu & Roberts 2009). That seems too good to be true, but there's a simple argument. Think of the dice as part of the state: Santa is at a house *and* holding a roll. The sampler is then an ordinary Metropolis–Hastings chain on (house, roll), and its target is the prior × the estimate × the chance of that roll. Average that target over all possible rolls, and because the estimate is unbiased you get the prior × the true likelihood, which is the posterior. Keeping the roll is what makes it an ordinary Metropolis–Hastings chain; roll again at his own house, and it isn't one any more.

The price is sticky Santas. Sometimes the dice are kind and give a house a lucky, too-high estimate. Santa moves there, and now every proposal is compared with his lucky roll. Most look worse, so he stays put, sometimes for hundreds of steps (Figure 2). More particles mean less noise and less sticking, but each look-up costs more.

{{< figure src="fig2-sticky.svg" alt="Left: three traces of β; with P = 3 it is a staircase with long flat stretches; with P = 10 it moves often; with P = 80 it moves almost every step. Right: effective draws per 1,000 simulations against P, peaking at P = 5" caption="**Figure 2.** How many dice per house? Pseudo-marginal Santa in the stochastic home town, 10,000 steps each. Left: with 3 simulations per look-up he accepts 14% of proposals and once stays put for 206 steps; with 10, 37%; with 80, 53%, never stuck for more than 17 steps. Right: but simulations are the cost. Counting effective draws per 1,000 simulations, 5 per look-up was best here (6.2), and 80 gave only 1.0." >}}

Finally, ABC, for when there's no list at all. A particle filter needs a probability for each day's count, $p(y_t \mid I_t)$. Sometimes even that isn't available, or the model is too complex to run day by day. **Approximate Bayesian computation** (ABC) needs only a simulator of whole data sets. At each proposed house, simulate one fake outbreak, reporting noise and all, and accept only if it's close to the real data, here within $\varepsilon$ boys on average (root mean square) over the 14 days (Marjoram et al. 2003). It's pseudo-marginal MCMC with the crudest estimate there is, a single roll: 1 if close enough, 0 if not.

The word "approximate" is there for a reason. ABC is exact only as $\varepsilon \to 0$, where nothing is ever accepted. Any $\varepsilon$ you can afford gives a posterior that is too wide.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Roll the dice. Watch Santa get stuck, and watch what happens if he cheats." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

In the two dice towns, every proposal runs a real particle filter in your browser. The green map was made in advance, with hundreds of simulations at every point; Santa can't see it. In the toy towns there's no simulator, so the list is the true value times random noise of the size P simulations would give. Things to try:

1. **"Home town, P = 30".** Watch the gold outbreaks on the right: the particle filter's survivors at Santa's house. They change whenever he moves, and stay the same while he's stuck.
2. **"Too few dice (P = 3)".** Watch "stuck for". With three outbreaks per house, a lucky roll pins Santa for a hundred steps or more. The traces turn into staircases. But he still gets the right answer, given long enough.
3. **"Re-rolling (wrong!)".** The same Santa with P = 10, re-rolling the estimate at his own house every step. He never gets stuck, which looks like an improvement. Compare his cloud with the map: it spreads too far, especially towards high β.
4. **"ABC, loose (ε = 100)" and "ABC, strict (ε = 40)".** The gold line is now one fake data set. Loose: lots accepted, and a cloud far wider than the map. Strict: a few percent accepted, and still wider than the map.
5. **"The Long Lane, with dice".** Only the first five days of data, with chance thrown in. The town is huge: chance and five data points leave almost anything possible.
6. **"Two Villages, noisy list"** and **"The Wreath, very noisy (P = 2)".** Dice don't help with lakes. A noisy Day 1's Santa is still Day 1's Santa.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Day 1's sampler, unchanged. Only log_post rolls dice." >}}

The sampler is Day 1's `rwm()`, unchanged: it already keeps `lp` for the current house until a proposal is accepted, which is the rule. Only `log_post` changes. In R:

```r
# one day of the stochastic SIR, event by event (Gillespie 1977)
sir_day <- function(S, I, beta, gamma, N = 763) {
  t <- 0
  while (I > 0) {
    r_inf <- beta * S * I / N; r_all <- r_inf + gamma * I
    t <- t + rexp(1, r_all)
    if (t > 1) break                                      # tomorrow carries on from here
    if (runif(1) * r_all < r_inf) { S <- S - 1; I <- I + 1 } else I <- I - 1
  }
  c(S, I)
}

# bootstrap particle filter: log of an unbiased estimate of p(y | beta, gamma)
pf_loglik <- function(beta, gamma, y, P = 10, N = 763, phi = 10) {
  S <- rep(N - 1, P); I <- rep(1, P); ll <- 0
  for (d in seq_along(y)) {
    for (i in 1:P) { si <- sir_day(S[i], I[i], beta, gamma, N); S[i] <- si[1]; I[i] <- si[2] }
    lw <- dnbinom(y[d], size = phi, mu = pmax(I, 1e-8), log = TRUE)
    w <- exp(lw - max(lw))
    ll <- ll + max(lw) + log(mean(w))
    idx <- sample.int(P, P, replace = TRUE, prob = w)    # resample
    S <- S[idx]; I <- I[idx]
  }
  ll
}

log_post_dice <- function(theta, P = 10) {
  if (any(theta <= 0)) return(-Inf)
  log_prior(theta) + pf_loglik(theta[1], theta[2], y = in_bed, P = P)
}
chain <- rwm(log_post_dice, init = c(1.9, 0.52), sigma = c(0.16, 0.04), n_iter = 20000)
```

And in Python:

```python
import numpy as np
from scipy.stats import nbinom

def sir_day(S, I, beta, gamma, rng, N=763):
    t = 0.0
    while I > 0:
        r_inf = beta * S * I / N; r_all = r_inf + gamma * I
        t += rng.exponential(1 / r_all)
        if t > 1: break                                       # tomorrow carries on from here
        if rng.uniform() * r_all < r_inf: S, I = S - 1, I + 1
        else: I -= 1
    return S, I

def pf_loglik(beta, gamma, y, P=10, N=763, phi=10, rng=np.random.default_rng()):
    S = np.full(P, N - 1); I = np.ones(P, dtype=int); ll = 0.0
    for yd in y:
        for i in range(P):
            S[i], I[i] = sir_day(S[i], I[i], beta, gamma, rng, N)
        mu = np.maximum(I, 1e-8)
        lw = nbinom.logpmf(yd, phi, phi / (phi + mu))
        w = np.exp(lw - lw.max())
        ll += lw.max() + np.log(w.mean())
        idx = rng.choice(P, size=P, p=w / w.sum())           # resample
        S, I = S[idx], I[idx]
    return ll

def log_post_dice(theta, P=10):
    if np.any(theta <= 0): return -np.inf
    return log_prior(theta) + pf_loglik(theta[0], theta[1], in_bed, P)

chain = rwm(log_post_dice, init=np.array([1.9, 0.52]), sigma=np.array([0.16, 0.04]), n_iter=20000)
```

Here `log_prior` is Day 1's half-normal priors on β and γ, and `in_bed` is the data. Day 1's `rwm` takes a single step size; give it one per parameter, as here, because β's posterior is four times as wide as γ's.

In R, `pomp` has particle filters and pseudo-marginal MCMC (`pmcmc()`) for any model you can simulate; the `odin2`, `dust2` and `monty` family from Imperial College's infectious disease modelling group, successors of `mcstate`, does the same for large compartmental models, fast and in parallel. In Python, Nicolas Chopin's `particles` library has particle filters and PMMH. For ABC: `abc` and `EasyABC` in R, `pyabc` in Python (with ABC-SMC, Day 10's crowd applied to ABC). For models too slow for any of these, look at neural simulation-based inference (Python's `sbi`).

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="Never re-roll at home. And the Rudolph check won't tell you if you do." >}}

All of Day 1's diagnostics still apply: four sleighs, trace plots, R̂. Plus some new ways to go wrong.

{{< figure src="fig3-rudolph.svg" alt="Two trace plots of β with four chains each. Top: chains stay between the dashed lines. Bottom: chains often spike above the upper dashed line. Both have R-hat 1.001" caption="**Figure 3.** The Rudolph check, keeping the roll and re-rolling, P = 10 simulations per look-up, four sleighs from scattered starts, 22,000 steps each. Both pass: R̂ = 1.001. But the re-rolling sleighs (bottom) keep spiking above the true posterior's range. All four agree, and all four are wrong." >}}

- **Never re-roll the estimate at Santa's own house.** It's tempting: a lucky roll makes him sticky, so why not refresh it every step? This is "Monte Carlo within Metropolis" (O'Neill et al. 2000), and it isn't exact. In the home town it made β's spread 46% too wide and γ's 32% too wide (Figure 4, left). Worse, R̂ can't catch it (Figure 3): every sleigh converges happily to the same wrong answer. The only defence is to get the code right. Check that your sampler stores the current estimate and reuses it.
- Long flat stretches mean too few dice. A trace that sits still for hundreds of steps means a lucky roll. It isn't wrong, just slow (Figure 2).
- **Tune P by the noise.** Run the filter many times at one house near the middle of the posterior and look at the standard deviation of the log-likelihood estimates. Aim for about 1 to 1.7 (Doucet et al. 2015; Sherlock et al. 2015 suggest up to 1.8 for random-walk proposals). Here that meant 5 to 10 simulations (Figure 1, right): near the middle the data say little about the chance events, so the noise is small. In bigger models with more data it can take hundreds or thousands.
- Check the noise in the tails too. It grows away from the middle: with 10 simulations, from 1.0 at the centre to 2.4 or more near the edge of this posterior (β = 2.25, γ = 0.45), and that's where Santa is most likely to get stuck on a lucky roll.
- The estimate must be unbiased on the likelihood scale. It's the likelihood estimate that has to average to the truth, not its log. The particle filter's average weights do that. Averaging *log*-likelihoods over several runs, or any other "smoothing" of the estimate, breaks it.
- ABC's error never goes away. A smaller tolerance means a better answer and fewer acceptances. At ε = 40 boys, 2.4% of fake outbreaks were accepted, and the posterior of γ was still 50% too wide (Figure 4, right). ABC's answer is only as good as your tolerance and your choice of distance, and no amount of running fixes either.

{{< figure src="fig4-wrong.svg" alt="Left: the true posterior of β, matched by the keep curve; the re-roll curve is flatter with a long right tail. Right: ABC posteriors for three tolerances, all wider than the truth, the loosest the widest" caption="**Figure 4.** Two ways to get the wrong answer. Left: posterior of β with P = 10, from the four sleighs of Figure 3. Keeping the roll matches the true posterior (shaded, from the map); re-rolling gives a flatter curve with a long tail. Right: ABC-MCMC, 60,000 steps per tolerance. Even the strictest tolerance, ε = 40 boys, gives a curve 40% wider than the truth, and it costs 40 simulations per accepted step." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Chance makes the answer less certain: R₀ between 2.9 and 4.9." >}}

Four sleighs, 10 simulations per look-up, 22,000 steps each: 880,000 simulated outbreaks. The pseudo-marginal answer for the stochastic model, next to the ODE answer from the last ten days:

| Parameter | Stochastic model: mean | 95% interval | ODE model: mean | 95% interval |
|---|---|---|---|---|
| β (per day) | 1.91 | 1.58–2.30 | 1.73 | 1.65–1.82 |
| γ (per day) | 0.52 | 0.44–0.61 | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.95 | 1.65–2.29 | 1.86 | 1.61–2.14 |
| R₀ = β/γ | 3.73 | 2.86–4.90 | 3.21 | 2.80–3.73 |

The infectious period hardly changes: the long decline of the outbreak pins γ down either way. But β is four times less certain. In the ODE the epidemic always takes off on schedule, so the first few days of data fix the growth rate precisely. With chance, a slow start can be bad luck rather than a low β, so the data can't separate the two as sharply. The 95% interval for R₀ is twice as wide.

Which answer is right depends on which model you believe. With one sick boy on day 0, chance surely matters. The point is that you can now ask the question, of a model whose likelihood nobody can write down.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="What noise costs, in towns where we know the answer." >}}

The scoreboard needs the exact answer to check against, so it can't use the stochastic town (whose map is itself an estimate). Instead, every town gets a **noisy list**: each look-up returns the true density times random noise with average 1, log-normal with a standard deviation of 1 on the log scale, about what a well-tuned particle filter gives. The sampler is Day 1's Santa with Day 1's pilot-tuned step, keeping his roll. One look-up counts as one model run here; in real life it would be a whole particle filter.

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

Noise halves Day 1's Santa: 57 against 109 in the home town, 4.1 against 7 on the Long Lane, because he sticks on lucky rolls. It also costs him the Wreath. Day 1's Santa just passed it, at 4; with the noise his four sleighs don't quite agree (R̂ = 1.013).

There are no new passes. Pseudo-marginal MCMC makes a sampler *possible* where it wasn't, and the sampler underneath is still Day 1's Santa, with all his weaknesses. The fair comparison is with having no answer at all, since every row above needs the list.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="Stochastic models, individual-based models, anything you can only simulate." >}}

Reach for pseudo-marginal MCMC when:

- Your model is stochastic and you have time-series data. Chance in transmission, small populations, early outbreaks, extinction and reintroduction: a particle filter plus Day 1's Santa (or Day 2's) handles them all.
- You care about the hidden states. The particle filter also tells you about the unobserved path of the epidemic: the gold lines in Figure 1 are draws of how the outbreak really went, given the data.
- You want the exact answer. Unlike ABC, there's no tolerance to choose and no approximation to apologise for.

Reach for ABC when:

- Even a single day can't be scored, only whole data sets compared: an individual-based model with its own reporting process, say.
- You can afford lots of simulations, and accept an answer that's approximate by design. Use ABC-SMC rather than ABC-MCMC, and report the tolerance.

Look elsewhere when:

- You can write the likelihood down. The ODE model is far cheaper: one solve, not a particle filter.
- There are many parameters. Pseudo-marginal Santa is usually Day 1's (or Day 2's) random walk underneath, since gradients through a particle filter are hard. Particle Gibbs and other particle MCMC methods (Andrieu, Doucet & Holenstein 2010) help, and so does SMC² (Chopin et al. 2013).

All eleven Santas have visited houses, one at a time, in flocks or in crowds, with or without the list. Each has paid for his answer in thousands of model runs. What if Santa didn't visit any houses at all? What if he just looked at the map, and drew it?... Tomorrow's door: no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From genetics to epidemics: exact inference with nothing but simulations." >}}

- Pritchard, J. K., Seielstad, M. T., Perez-Lezaun, A. & Feldman, M. W. (1999). Population growth of human Y chromosomes: a study of Y chromosome microsatellites. *Molecular Biology and Evolution*, 16(12), 1791–1798. [doi:10.1093/oxfordjournals.molbev.a026091](https://doi.org/10.1093/oxfordjournals.molbev.a026091)
- O'Neill, P. D., Balding, D. J., Becker, N. G., Eerola, M. & Mollison, D. (2000). Analyses of infectious disease data from household outbreaks by Markov chain Monte Carlo methods. *J. R. Stat. Soc. C*, 49(4), 517–542. [doi:10.1111/1467-9876.00210](https://doi.org/10.1111/1467-9876.00210)
- Beaumont, M. A. (2003). Estimation of population growth or decline in genetically monitored populations. *Genetics*, 164(3), 1139–1160. [doi:10.1093/genetics/164.3.1139](https://doi.org/10.1093/genetics/164.3.1139)
- Marjoram, P., Molitor, J., Plagnol, V. & Tavaré, S. (2003). Markov chain Monte Carlo without likelihoods. *PNAS*, 100(26), 15324–15328. [doi:10.1073/pnas.0306899100](https://doi.org/10.1073/pnas.0306899100)
- Del Moral, P. (2004). *Feynman–Kac Formulae: Genealogical and Interacting Particle Systems with Applications*. Springer. [doi:10.1007/978-1-4684-9393-1](https://doi.org/10.1007/978-1-4684-9393-1)
- Andrieu, C. & Roberts, G. O. (2009). The pseudo-marginal approach for efficient Monte Carlo computations. *Annals of Statistics*, 37(2), 697–725. [doi:10.1214/07-AOS574](https://doi.org/10.1214/07-AOS574)
- Andrieu, C., Doucet, A. & Holenstein, R. (2010). Particle Markov chain Monte Carlo methods. *J. R. Stat. Soc. B*, 72(3), 269–342. [doi:10.1111/j.1467-9868.2009.00736.x](https://doi.org/10.1111/j.1467-9868.2009.00736.x)
- Doucet, A., Pitt, M. K., Deligiannidis, G. & Kohn, R. (2015). Efficient implementation of Markov chain Monte Carlo when using an unbiased likelihood estimator. *Biometrika*, 102(2), 295–313. [doi:10.1093/biomet/asu075](https://doi.org/10.1093/biomet/asu075)
- Sherlock, C., Thiery, A. H., Roberts, G. O. & Rosenthal, J. S. (2015). On the efficiency of pseudo-marginal random walk Metropolis algorithms. *Annals of Statistics*, 43(1), 238–275. [doi:10.1214/14-AOS1278](https://doi.org/10.1214/14-AOS1278)
- King, A. A., Nguyen, D. & Ionides, E. L. (2016). Statistical inference for partially observed Markov processes via the R package pomp. *Journal of Statistical Software*, 69(12), 1–43. [doi:10.18637/jss.v069.i12](https://doi.org/10.18637/jss.v069.i12)

{{< mcmc-end >}}

*See you tomorrow.* 🎄
