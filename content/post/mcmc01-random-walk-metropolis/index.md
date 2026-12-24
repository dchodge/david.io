---
title: "Day 1: Random-walk Metropolis–Hastings"
subtitle: "🐦🍐 · Santa hops from house to house, checking his list twice"
summary: "Day 1 of 12: random-walk Metropolis–Hastings, explained with Santa, a 1978 flu outbreak and a widget you can drive yourself."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-25T07:00:00+01:00"
lastmod: "2026-12-25T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the first day of Christmas, my sampler gave to me: a Santa hopping house to house.*

For Christmas this year I'm explaining twelve MCMC samplers, one for each of the twelve days of Christmas, from Christmas Day to 5 January. Think of it as a calendar where every door hides a sampler (more fun than it sounds, I promise!). Which sampler is behind each door stays a surprise until the morning it opens....

Every post follows the same recipe, so dip in wherever you like: the motivation, the method, a simulation you drive yourself, an implementation in R and Python, the diagnostics to watch, the results, a running benchmark, and a discussion of when to use it. To keep it fair, every sampler delivers to the same towns (or posteriors). By Day 12 you should be able to look at a posterior and have a gut feeling for which Santa to send in.

{{< mcmc-gift to="anyone with a handful of parameters and a likelihood they can evaluate but not differentiate" from="Metropolis, Rosenbluth, Rosenbluth, Teller & Teller (1953), generalised by Hastings (1970)" inside="random hops and a list, checked twice" batteries="No" assembly="Yes: one step size, chosen by you" >}}

{{< mcmc-section tag="Motivation" title="Santa's map" teaser="A 1978 flu outbreak, two parameters, and one very annoying integral." open="true" >}}

It's flu season, so let's start with flu. In January 1978, a few weeks into the new term, influenza swept through a boarding school in the north of England. Of 763 boys, 512 ended up in bed, and the school doctor wrote down how many were in bed each day ([BMJ, 1978](https://doi.org/10.1136/bmj.1.6112.586)). It has since become a popular dataset for epidemic model fitting, and it will be our home town for all twelve days.

The model is a plain SIR: boys are **S**usceptible, **I**nfected (in bed), or **R**ecovered.

$$
\frac{dS}{dt} = -\beta \frac{SI}{N}, \qquad
\frac{dI}{dt} = \beta \frac{SI}{N} - \gamma I, \qquad
\frac{dR}{dt} = \gamma I
$$

There are two parameters: the transmission rate $\beta$ and the recovery rate $\gamma$ (so $1/\gamma$ is how many days a boy is ill, and $R_0 = \beta/\gamma$). Every pair $(\beta, \gamma)$ gives a different epidemic curve, and some fit the data far better than others:

{{< figure src="fig1-data.svg" alt="Boarding-school flu data with three SIR curves" caption="**Figure 1.** The 1978 boarding-school outbreak (circles) and three guesses at (β, γ). Each guess is one possible epidemic, and only one of them looks anything like what happened." >}}

### Enter Santa

The single best-fitting $(\beta, \gamma)$ isn't enough. What we actually want is *every* pair that explains the outbreak reasonably well, and how well each pair does. That whole spread of plausible values is the posterior, and it's what gives us honest uncertainty on $R_0$.

With two parameters you can draw it as a map: $\beta$ along the bottom, $\gamma$ up the side. Every point on the map is one possible version of the 1978 epidemic. Some points fit the data beautifully, most are hopeless.

Now picture that map as a town on Christmas Eve. Every point is a **house**. The number of **well-behaved children** inside is how well that $(\beta, \gamma)$ explains the data, nudged by the prior (how plausible we thought it was before seeing any data). The house at Figure 1's "about right" guess is packed with angels. The "too slow" and "too big" houses are full of little horrors.

Santa's job is our job, he can't see the whole town at once, but he can land on any roof and check his list for that one house. An MCMC sampler is a rule for hopping from house to house so that, by morning, the time Santa has spent in each part of town is proportional to how many good children live there. Plot every roof he landed on and you've drawn the posterior! Every day of this series is a different Santa with a different flight plan.

| In the town | In the statistics |
|---|---|
| A house | One candidate $(\beta, \gamma)$, i.e. one possible epidemic |
| Good children inside | Posterior density there: likelihood × prior |
| Santa | The sampler |
| Santa's route through the night | The MCMC chain |
| Where he spent his time | Your posterior samples |

As always with Bayes, there's a catch in the denominator:

$$
\pi(\theta \mid y) = \frac{p(y \mid \theta)\, p(\theta)}{p(y)}, \qquad p(y) = \int p(y \mid \theta)\, p(\theta)\, d\theta
$$

That denominator means counting every good child in the world. Full disclosure: with only two parameters I can cheat and knock on every door on a grid, which is how the background of the simulation below is drawn. That stops working fast. At a modest 100 grid points per parameter, a 10-parameter model needs $10^{20}$ ODE solves. (But real Santas don't get a census.)

### Five towns

This friendly town is home, but a sampler that only works on friendly posteriors has limited use. So every Santa in the series also delivers to four harder towns, the same four every day:

{{< figure src="fig0-gardens.svg" alt="The five towns: Home town, The Long Lane, Candy Cane Lane, The Wreath, Two Villages" caption="**Figure 2.** The five towns. Darker green = more well-behaved children. The two real ones come from the flu outbreak; the three wild ones are standard stress tests." >}}

- The Long Lane (early outbreak) is the same model, fitted to only the first five days. Early in an epidemic the data pin down how fast cases grow (roughly $\beta - \gamma$), but not $R_0$, so the posterior is a long, thin ridge. If you've ever fitted a model in the first weeks of an outbreak, you've been to this town.
- Candy Cane Lane (the banana) is a curved ridge, shaped like the top of a candy cane. It's common when parameters trade off non-linearly.
- In the Wreath (the donut), every good child lives on one thin ring road. Every direction is "along the ring" somewhere.
- Two Villages (two modes) has two villages with a frozen lake in between, holding 30% and 70% of the good children. It's the classic multimodal trap.

Because the towns are two-dimensional, I can compute the true answer for each one on a fine grid. So every Santa's answer gets checked as well as timed.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Making a list, checking it twice" teaser="The whole algorithm fits on the back of a Christmas card." open="true" >}}

Random-walk Metropolis (Metropolis *et al.*, 1953; Hastings, 1970) is the simplest Santa:

1. Land on a roof $\theta_i$.
2. Hop: propose a nearby house $\theta' = \theta_i + \sigma \varepsilon$, where $\varepsilon \sim N(0, 1)$.
3. Check the list: compare how nice the two houses are,
$$\alpha = \min\left(1, \frac{p(y \mid \theta')\, p(\theta')}{p(y \mid \theta_i)\, p(\theta_i)}\right)$$
4. Decide: move with probability $\alpha$; otherwise stay put, and *count the current house again*.

If the new house is nicer, Santa always visits. If it's naughtier he sometimes visits anyway, with probability given by the ratio (Santa sees the good in people!). And because the check is a *ratio*, the nasty $p(y)$ cancels. Santa only ever compares two houses on his list, so he doesn't need a global census of niceness.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Fly the sleigh yourself, and try to break it." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. Press Play with the defaults. Santa starts at a naughty house (top left) and works his way to the dark patch, while its epidemic curve (top right) snaps onto the data. That trek is **burn-in**, and it's why we throw away the start of a chain.
2. **"Tiny hops".** Acceptance shoots above 90%, which *feels* like success. But Santa barely moves, and the trace looks like a slow, wiggly worm.
3. **"Giant leaps".** Almost every hop lands somewhere awful and gets rejected. Santa sits on one roof for hundreds of iterations, and the trace becomes a staircase.
4. Drop Santa in the far corner (click near β = 2.1, γ = 0.35) and count how long it takes him to find the good children.
5. **"About right", then turn the speed to maximum.** Watch the acceptance rate settle around 0.35 and the effective sample size (ESS) climb.
6. Change town with the drop-down. On the Long Lane, watch how many hops land off the ridge, and how wildly the epidemic curves disagree about the days the model hasn't seen. Then try Two Villages: drop Santa in one village and see if he ever finds the other.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="A dozen lines of R, a dozen of Python, and the two bugs everyone writes once." >}}

In R:

```r
rwm <- function(log_post, init, sigma, n_iter) {
  chain <- matrix(NA, n_iter, length(init))
  chain[1, ] <- x <- init
  lp <- log_post(x)
  for (i in 2:n_iter) {
    prop    <- x + rnorm(length(x), 0, sigma)  # hop
    lp_prop <- log_post(prop)
    if (log(runif(1)) < lp_prop - lp) {        # check the list (on the log scale)
      x <- prop; lp <- lp_prop
    }
    chain[i, ] <- x                            # record where Santa is, moved or not
  }
  chain
}
```

And in Python:

```python
import numpy as np

def rwm(log_post, init, sigma, n_iter, rng=np.random.default_rng()):
    chain = np.empty((n_iter, len(init)))
    chain[0] = x = np.asarray(init, dtype=float)
    lp = log_post(x)
    for i in range(1, n_iter):
        prop = x + sigma * rng.standard_normal(len(x))  # hop
        lp_prop = log_post(prop)
        if np.log(rng.uniform()) < lp_prop - lp:        # check the list
            x, lp = prop, lp_prop
        chain[i] = x                                    # record, moved or not
    return chain
```

For our town, `log_post` solves the SIR model (`deSolve::ode` in R, `scipy.integrate.solve_ivp` in Python), adds up a negative-binomial log-likelihood over the 14 days, and adds the log-priors ($\beta \sim N^+(2, 1)$, $\gamma \sim N^+(0.4, 0.5)$). Return `-Inf` for negative parameters, and the list check rejects them automatically.

The two bugs everyone writes once: forgetting to work with log densities (your niceness ratios underflow to `0/0`), and forgetting that a rejected hop still records the current house (your posterior ends up in the wrong place).

In practice you rarely need to write your own: there's `mcmc::metrop`, `BayesianTools` and `nimble` in R, and `pm.Metropolis` (PyMC) and `tfp.mcmc.RandomWalkMetropolis` in Python. I've collected R implementations of a whole menagerie of samplers in [rmcmcatlas](https://dchodge.github.io/rmcmcatlas/).

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="Why a 93% acceptance rate is nothing to celebrate." >}}

Here are the three Santas from the simulation side by side, each run for 3,000 iterations from the same bad start:

{{< figure src="fig2-goldilocks.svg" alt="Trace plots for three step sizes" caption="**Figure 3.** Trace plots of β for three step sizes. The dashed line is the posterior mean. ESS is calculated on the second half of each chain." >}}

All three are valid MCMC: run them forever and they give the same answer. The difference is how much information each iteration buys. The tiny-hop Santa accepts 93% of its moves, yet 1,500 draws contain the information of about 5 independent ones. The giant-leap Santa accepts 1% and is no better. The middle Santa gets 146.

What to watch for with this sampler:

- Treat the acceptance rate as a symptom to read. The textbook optimum of 0.234 is the high-dimensional limit (Roberts, Gelman & Gilks, 1997). In one or two dimensions it's nearer 0.35–0.45, which is where our "about right" Santa lands. Theory says the best step is roughly $2.38/\sqrt{d}$ times the posterior standard deviation. Which would be lovely if you knew the posterior standard deviation before sampling it.
- A smooth trace can still be unconverged. The tiny-hop Santa's trace looks calm, but it hasn't explored anything, so check the ESS as well as the picture.
- **One sleigh can't tell you it's lost: meet the Rudolph check.** Never send Santa out alone. Run at least four sleighs (four chains) from scattered houses and compare them. $\hat{R}$ (Gelman & Rubin, 1992; Vehtari *et al.*, 2021) compares the spread *between* sleighs with the spread *within* each one. If they're all exploring the same town, it sits at about 1. If one sleigh is off on its own, nose pointing somewhere else, that's Rudolph, and $\hat{R}$ lights up. $\hat{R}$ should be below 1.01 for every parameter, or else worry.
- Always drop the burn-in, the trek in from the starting house (the default is the first half of the chain) as santa could start in a really naughty region where, relatively speaking, no one deserved presents.
- Thinning doesn't fix a sticky chain. It saves memory, but it can't put back information Santa never collected.

{{< figure src="fig4-rudolph.svg" alt="Trace plots of four chains: agreeing in the home town, disagreeing in Two Villages" caption="**Figure 4.** The Rudolph check. Four sleighs, scattered starts, 22,000 iterations each. In the home town they're indistinguishable and R̂ = 1.00. In Two Villages the red sleigh spends almost the whole night in the small village while the others stay in the big one: Rudolph, and R̂ = 1.32. Any one of those sleighs on its own would have looked perfectly happy." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="R₀, the infectious period, and 100 plausible epidemics." >}}

Run the "about right" Santa for 22,000 iterations, drop the first 2,000 as burn-in, and you get:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.64–1.82 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.85 | 1.61–2.14 |
| R₀ = β/γ | 3.21 | 2.81–3.73 |

These match the [Stan case study](https://mc-stan.org/users/documentation/case-studies/boarding_school_case_study.html) on the same data (Grinsztajn *et al.*, 2021), which is reassuring for a Santa written in a dozen lines.

{{< figure src="fig3-predictive.svg" alt="Posterior predictive curves and R0 histogram" caption="**Figure 5.** Left: 100 epidemic curves drawn from the posterior. This is the 'range of plausible curves' you get from Bayesian inference rather than a single best fit. Right: the posterior for R₀." >}}

(Yes, the curves undershoot the peak. That's because the SIR model is too simple ("in bed" isn't quite the same as "infectious"), and the sampler is fine. A story for another day.)

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Every Santa, every town, the same rules. Today sets the bar." >}}

Every day, each sampler gets a row here. The rules are the same for every Santa:

- Four sleighs (chains) from scattered random starts, 2,000 burn-in plus 20,000 kept iterations each.
- Cost is counted in log-posterior evaluations, because running the model is the expensive part in real life. (When gradients turn up, each one counts as an extra evaluation.)
- **Score** = effective sample size per 1,000 evaluations, taking the worse of the two parameters.
- **✗** means Santa got the *wrong answer*: means more than 0.2 sd off the truth, sds more than 25% off, or a red nose from the Rudolph check ($\hat{R} \geq 1.01$ across the four sleighs). An efficient Santa in the wrong town scores nothing.

Today's Santa gets a step size tuned by hand for each town, using pilot runs aiming for about 35% acceptance. I didn't count the pilot runs' cost, which is generous to it.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |

In the home town that's roughly one useful draw in every nine evaluations. On the Long Lane it drops to one in 140. Candy Cane Lane and Two Villages beat it outright: the sleighs disagree with each other (red nose), even after 20,000 iterations. Every other Santa has to clear this bar, town by town. There's no single overall winner, because which Santa is best depends on the town.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="Where this Santa shines, where it gets hopelessly lost, and a hint about tomorrow." >}}

Random-walk Metropolis is worth using when you have a handful of parameters, a likelihood you can evaluate but not differentiate (agent-based models, models with discrete jumps), and you want something you can write and debug in five minutes. It's also the honest baseline to compare fancier samplers against (which we'll see in days to come).

Where Santa struggles:

- It's blind to shape. It hops in a random direction with the same step size for both parameters. That's fine in a round patch, but on a long, thin, tilted street most hops land in somebody's garden.
- It gets worse with dimension. In 20 dimensions, a random direction almost always points downhill. To keep any moves accepted the steps must shrink, and Santa ends up diffusing slowly. Christmas morning arrives before he's finished.
- It can't cross frozen lakes. If there are two neighbourhoods of good children with nothing between them, a small-stepping Santa finds one and never hears about the other.

Each of these gets a fix later in the series. As for which one is behind tomorrow's door, no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="For anyone who wants to know who to thank (or blame)." >}}

- Anonymous (1978). Influenza in a boarding school. *BMJ*, 1(6112), 587 (News and Notes). [doi:10.1136/bmj.1.6112.586](https://doi.org/10.1136/bmj.1.6112.586)
- Metropolis, N., Rosenbluth, A. W., Rosenbluth, M. N., Teller, A. H. & Teller, E. (1953). Equation of state calculations by fast computing machines. *J. Chem. Phys.*, 21(6), 1087–1092. [doi:10.1063/1.1699114](https://doi.org/10.1063/1.1699114)
- Hastings, W. K. (1970). Monte Carlo sampling methods using Markov chains and their applications. *Biometrika*, 57(1), 97–109. [doi:10.1093/biomet/57.1.97](https://doi.org/10.1093/biomet/57.1.97)
- Roberts, G. O., Gelman, A. & Gilks, W. R. (1997). Weak convergence and optimal scaling of random walk Metropolis algorithms. *Ann. Appl. Probab.*, 7(1), 110–120. [doi:10.1214/aoap/1034625254](https://doi.org/10.1214/aoap/1034625254)
- Gelman, A. & Rubin, D. B. (1992). Inference from iterative simulation using multiple sequences. *Statistical Science*, 7(4), 457–472. [doi:10.1214/ss/1177011136](https://doi.org/10.1214/ss/1177011136)
- Vehtari, A., Gelman, A., Simpson, D., Carpenter, B. & Bürkner, P.-C. (2021). Rank-normalization, folding, and localization: an improved $\hat{R}$ for assessing convergence of MCMC. *Bayesian Analysis*, 16(2), 667–718. [doi:10.1214/20-BA1221](https://doi.org/10.1214/20-BA1221)
- Grinsztajn, L., Semenova, E., Margossian, C. C. & Riou, J. (2021). Bayesian workflow for disease transmission modeling in Stan. *Statistics in Medicine*, 40(27), 6209–6234. [doi:10.1002/sim.9164](https://doi.org/10.1002/sim.9164)

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
