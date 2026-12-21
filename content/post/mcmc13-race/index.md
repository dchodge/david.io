---
title: "Day 13: The great Santa race"
subtitle: "🏁 · A bonus door: twelve Santas, one starting line, the same budget"
summary: "A bonus day for the 12 Days of MCMC: all twelve Santas race in the same town on the same budget of model runs, followed by the final scoreboard and a guide to which Santa to use when."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2027-01-06T07:00:00+01:00"
lastmod: "2027-01-06T07:00:00+01:00"
featured: false
draft: false
math: true
---

*The twelve days are over. The drummers have gone home, the tree is coming down, and on the calendar there's a door that wasn't there yesterday.*

For twelve days, each Santa has had the town to himself. He was scored on his own, on long runs, by effective draws per 1,000 model runs. This is the fair way to compare samplers, and it's how the scoreboard works, but it isn't quite how it feels to use one. You start somewhere, you wait, and you want to know when the answer is right.

So today there's a race: all twelve Santas, the same starting house, the same budget of model runs per second, and a finish line: the right answer.

{{< mcmc-section tag="Rules" title="The race" teaser="Same start, same budget, and the truth as the finish line." open="true" >}}

- There's one starting house per town, the same for everyone. These aren't the towns' usual starts, because Day 1's home-town start is a cliff edge that the gradient Santas can't leave (Day 5 showed why), so each town has a starting house that's out of the way but somewhere every Santa can get going.
- Santas are tuned as on the scoreboard. Step sizes come from pilot runs from the starting house, and those runs aren't counted. Day 2's Santa and the flock (Day 9) need no tuning; SMC (Day 10) uses 1,000 Santas and 5 hops per stage; VI (Day 12) fits for 5,000 steps.
- Every Santa gets the same number of model runs per second, counted as on the scoreboard: a gradient costs one extra, a Gibbs sweep costs 200, a parallel-tempering step costs 5, a flock step 16.
- A Santa's answer is the mean and spread of his houses so far, after dropping the first 20% as burn-in. (SMC's answer is all its finished crowds together; VI's is its oval.) He finishes when both means are within 0.1 standard deviations of the truth and both spreads within 10%, and he stays there.
- Day 11's Santa reads a noisy list, as on its scoreboard: the true value times random noise, one look-up per model run. Every other Santa reads the real list.

The race can check each Santa against the truth, which no real analysis can do, because in real life you don't know where the finish line is. This is why the scoreboard also demands four chains that agree (R̂), and why a Santa can finish a race on a town where he fails the scoreboard.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Pick a town, press Race." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **The home town.** Nearly everyone is over the line within a few thousand runs. Watch Gibbs: every sweep costs 200 runs, so he plods. SMC waits about 25,000 runs to finish its first crowd, then lands right on the answer all at once. VI is right, give or take its wobble, after about a thousand, but only settles once its oval is averaged, at 10,000.
2. **The Long Lane.** Day 2's adaptive Santa learns the lane's shape and is gone. HMC, the flock and SMC follow. Gibbs, stuck on the cross streets, never finishes, and neither does VI's oval.
3. **Candy Cane Lane.** A long wait. SMC wins by a distance; parallel tempering comes second.
4. **Two Villages.** Watch the maps: most Santas never leave the village they start next to. SMC's crowd is in both villages from the start, and the tempering Santa's warm helpers get across eventually.
5. **Untick the slow Santas.** It doesn't change anyone else's race: every Santa has his own budget. It just makes the page faster.

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="Who won" teaser="Model runs to the finish line, three races per town." >}}

The same race, run three times per town (different random numbers, same starts and tuning), up to 200,000 model runs per Santa. The table gives the median finishing cost in thousands of model runs; ✗ means he didn't finish in at least two of the three races. A Santa is checked every 1,000 model runs, so in the home town the differences under a few thousand are within the timing.

| Santa | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 2 | 28 | 163 | 21 | ✗ |
| Day 2: Adaptive Metropolis | 3 | **2** | ✗ | 71 | ✗ |
| Day 3: Gibbs | 86 | ✗ | ✗ | 95 | ✗ |
| Day 4: Slice | 5 | 143 | ✗ | 146 | ✗ |
| Day 5: MALA | 2 | 198 | ✗ | ✗ | ✗ |
| Day 6: HMC | 2 | 7 | ✗ | 19 | ✗ |
| Day 7: NUTS | 2 | 24 | ✗ | 50 | ✗ |
| Day 8: Parallel tempering | 3 | 18 | 77 | 33 | 71 |
| Day 9: Ensemble | 7 | 7 | 181 | 109 | ✗ |
| Day 10: SMC | 25 | 13 | **21** | **11** | **11** |
| Day 11: Pseudo-marginal (noisy list) | 10 | 29 | 190 | 69 | ✗ |
| Day 12: Variational inference | 10 | ✗ | ✗ | ✗ | ✗ |

The home town is a dead heat, with six Santas finishing in 2,000 to 3,000 model runs. A round hill is easy, and almost anything works.

SMC and parallel tempering are the only Santas to finish everywhere. SMC is fastest in the three hardest towns. It pays a fixed price for its bridge (11,000 to 25,000 runs), which loses it the easy races and wins it the hard ones. Parallel tempering is slower, but comes second in Two Villages and on Candy Cane Lane. Day 2 wins the Long Lane, as on the scoreboard, since a town that's a stretched, tilted oval is what adaptation is for.

Day 1's Santa finishes Candy Cane Lane in all three races, although he fails it on the scoreboard. One Santa, checked against the truth, can scrape over the line; four Santas that have to agree with each other (the scoreboard's R̂) can't.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The final scoreboard" teaser="All twelve, same rules: effective draws per 1,000 model runs, if the answer is right." >}}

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

Three things stand out after twelve days:

1. Gradients win on hills. HMC (238) and MALA (187) lead the home town. Day 1's humble random walk (109) is still respectable in two dimensions; the gap grows enormously with more parameters (Day 5's 200 dimensions).
2. On the Long Lane, shape matters more than speed: the Santas that learn or ignore the town's shape (Day 2's adaptation, Day 9's flock, Day 10's crowd) beat the gradient Santas, whose single step size has to suit the lane's narrow width.
3. Only crowds and warm helpers cross lakes. Every Santa who works alone, gradients or not, failed Two Villages. SMC and parallel tempering, which look at flattened copies of the town, are the only two to pass.

The scoreboard can't show everything, though. Two parameters flatter some Santas (the flock, SMC, the random walk) and hide the real strength of others (HMC and NUTS, whose lead grows with every extra parameter).

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="Which Santa, when?" teaser="A field guide, for epidemic models and beyond." open="true" >}}

**Start here: NUTS, in Stan (or PyMC, or NumPyro).** If your model is an ODE or any smooth function of continuous parameters, NUTS is the default for good reason. It isn't the fastest Santa in our tiny town, but it needs no hand-tuning, it scales to hundreds of parameters, and its diagnostics (divergences, R̂, ESS) tell you when it's in trouble. Then:

- **It has divergences, or a funnel.** Reparameterise first (non-centred hierarchical models). The problem is usually the town's shape.
- **There might be several modes.** Run chains from scattered starts and look. If they disagree, use SMC (Day 10) or parallel tempering (Day 8). SMC also gives you the evidence for model comparison.
- **You need the evidence** (SIR against SEIR, one strain against two): SMC, or bridge sampling on your MCMC output.
- **No gradients** (a black-box simulator, discrete jumps, legacy code): adaptive Metropolis (Day 2) for a few parameters; the ensemble sampler (Day 9) if you'd rather not tune; slice sampling (Day 4) for robustness.
- **The model is stochastic** and you have time series: particle MCMC (Day 11), with `pomp` or the `odin2`/`dust2`/`monty` tools. If you can only compare whole data sets, ABC-SMC, and report your tolerance.
- **The model is huge, or you need an answer in seconds:** VI (Day 12) for a first look, or for a starting point. Check it with k̂ and several starts before you trust its uncertainty.
- **Conditionals you can draw from exactly** (conjugate pieces, latent variables, missing data): Gibbs steps (Day 3), usually mixed with other moves. These days it's rarely the whole answer on its own.

Whatever you use, check it. Every day's "Rudolph check" came down to the same advice. Run more than one sleigh, from different places. Look at the traces. Compute R̂ and the effective sample size. And when a check can't see something (k̂ and the missing village; R̂ and the re-rolled estimate), know that it can't.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="All twelve days" teaser="The whole series, door by door." open="true" >}}

1. [Random-walk Metropolis–Hastings](/post/mcmc01-random-walk-metropolis/): Santa hops from house to house and checks the list.
2. [Adaptive Metropolis](/post/mcmc02-adaptive-metropolis/): he learns the town's shape as he flies.
3. [Gibbs sampling](/post/mcmc03-gibbs-sampling/): one street at a time.
4. [Slice sampling](/post/mcmc04-slice-sampling/): he paces out the street.
5. [MALA](/post/mcmc05-mala/): he leans uphill before he hops.
6. [Hamiltonian Monte Carlo](/post/mcmc06-hmc/): he glides on momentum.
7. [The No-U-Turn Sampler](/post/mcmc07-nuts/): he knows when to stop.
8. [Parallel tempering](/post/mcmc08-parallel-tempering/): warm helpers in flatter towns.
9. [The ensemble sampler](/post/mcmc09-ensemble/): he flies in a flock.
10. [Sequential Monte Carlo](/post/mcmc10-smc/): a crowd, and a town coming into focus.
11. [Pseudo-marginal MCMC (and ABC)](/post/mcmc11-pseudo-marginal/): no list, only dice.
12. [Variational inference](/post/mcmc12-variational/): no visits, just an oval.

Every widget, figure and scoreboard cell was made with the same small JavaScript library, so every Santa was run on the same towns, under the same rules. If you'd like to see how, the figure scripts sit alongside the posts.

Thank you for flying with Santa these past twelve days, and Happy New Year. 🎄

{{< mcmc-end >}}
