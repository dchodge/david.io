---
title: "Day 4: Slice sampling"
subtitle: "🐦🐦🐦🐦 · Santa paces out the street himself, no elves required"
summary: "Day 4 of 12: slice sampling, the sampler that sizes up every move for itself, and the first Santa to make it round Candy Cane Lane."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-28T00:00:00+01:00"
lastmod: "2026-12-28T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the fourth day of Christmas, my sampler gave to me: a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

[Yesterday's Santa](/post/mcmc03-gibbs-sampling/) did Gibbs sampling. He flew one street at a time, first east–west with $\gamma$ fixed, then north–south with $\beta$ fixed, and on each street the elves sent him straight to a house, picked in proportion to how many good children lived there. He never turned a house down. But our SIR model has no formula for how the good children are spread along a street, so before every move the elves had to find out by knocking on 100 doors, running the model once at each. That's 200 model runs for every sweep, in a town where [Day 1's Santa](/post/mcmc01-random-walk-metropolis/) got by on one; it was too inefficient.

Today's Santa keeps the one-street-at-a-time idea and lets the elves go home. He doesn't need a map of the whole street, just a rough idea of where the good part of it starts and ends, and he can find that out himself by walking until the houses get bad. Doing this costs him about six model runs a move. He also never needs to be told how far to hop, because he works it out fresh on every move.

{{< mcmc-gift to="anyone with a few awkward parameters and no patience for tuning" from="Neal (2003), from an idea in physics (Swendsen & Wang, 1987)" inside="a random height under Santa's house, then any house at least that good, chosen evenly" batteries="No" assembly="Barely: one width w, and almost any value works" >}}

{{< mcmc-section tag="Motivation" title="Stacks of presents" teaser="Sampling from a curve is the same as sampling evenly underneath it." open="true" >}}

Everything today rests on one idea. Picture each house on the street with its good children's presents stacked up outside: the better the house, the taller the stack. Now throw a dart that lands evenly at random *somewhere in all those presents*. Which house did it land at? Tall stacks catch more darts, so the house is drawn exactly in proportion to how good it is, which is the posterior.

So drawing from the posterior is the same as picking a point evenly under its curve. That's still hard to do in one go, but the slice sampler splits this into two easy halves, Gibbs-style:

1. Given the house, pick a height: choose a level $y$ evenly between the ground and the top of Santa's current stack.
2. Given the height, pick a house: choose evenly among *every* house whose stack reaches at least $y$. That set of houses is the **slice**.

Alternate the two and you're sampling the posterior. Nothing is rejected, and there's no step size: the slice is wide when Santa's somewhere spacious and narrow when he's somewhere tight, so his moves size themselves automatically.

The hard part is step 2, because nobody hands Santa a list of which houses are in the slice. Finding it is where it get's clever.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Step out, then shrink" teaser="How to find the slice without a map, in about six model runs." open="true" >}}

Formally, we add an extra variable $u$ and sample the pair $(x, u)$ evenly from the region under the curve,

$$p(x, u) \propto \mathbf{1}\{0 < u < \pi(x)\},$$

whose marginal for $x$ is exactly $\pi(x)$. In practice we work on the log scale, and since $\log U \sim -\text{Exponential}(1)$ for $U$ uniform, step 1 is just

$$\log y = \log \pi(x_0) - E, \qquad E \sim \text{Exponential}(1).$$

As always, $\pi$ only needs to be known up to a constant, because it's compared only with itself.

For step 2, Neal (2003) gave a recipe that needs nothing but evaluations of $\log\pi$ (Figure 1):

1. Lay down an interval of width $w$ around Santa's house with a random offset.
2. Step out: while the left end is still inside the slice ($\log\pi > \log y$), move it left by $w$, and the same on the right. Stop when both ends are outside, or after $m$ steps in total.
3. Shrink: pick a house evenly from the interval. If it's in the slice, go there. If not, it becomes the new end of the interval on that side of Santa, and try again.

{{< figure src="fig1-slice.svg" alt="One slice move: a random height under Santa's house, an interval stepped out to cover the slice, and two misses shrinking it before a hit" caption="**Figure 1.** One east–west slice move in the home town. ① Pick a random height under Santa's house. ② Drop an interval of width w around him. ③ Step each end out until it's below the height. ④ Pick houses at random, shrinking the interval after each miss (✗), until one is inside the slice (gold dot). Eight model runs in all." >}}

The shrinking always moves *towards* Santa, so the interval can never lose his own house, and the loop always ends. Neal shows that the whole procedure leaves the posterior unchanged, so unlike yesterday's griddy elves it's exact.

With more than one parameter, do one street at a time, just as with Gibbs: slice-update $\beta$ with $\gamma$ fixed, then $\gamma$ with $\beta$ fixed, and call that one **sweep**.

The width $w$ only affects the cost. Too small and Santa spends runs stepping out; too large and he spends them shrinking. Either way, the house he lands at comes from the right distribution. Compare that with Day 1, where the wrong step size gave you a chain that was correct in theory and useless in practice.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch the interval step out and snap back, and try to break it with a silly w." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **Press Step a few times in the home town.** The gold line across the profile is the random height $y$. The blue bar is the stepped-out interval, and the red crosses are houses Santa tried that turned out to be below $y$. The "runs per move" counter settles at about six, where yesterday's elves needed 80.
2. **"Way too small (w = 0.002)".** Santa inches the interval out a tiny step at a time and runs out of steps ($m = 50$) before reaching the edge of the slice. His moves get small and every one costs about 50 runs. It's slow, but the answer is still right.
3. **"Way too big (w = 50)".** The interval covers half the county and stepping out stops at once. Then it halves its way back towards Santa, about ten misses a move, which is cheap and still right. Slide $w$ anywhere between about 0.05 and 5 and you'll barely notice the difference.
4. **"The Long Lane".** The streets still run east–west and north–south, so the diagonal ridge gives the same staircase as yesterday. Slicing doesn't fix correlation.
5. **"Candy Cane Lane".** The candy cane's arms are narrow and its middle is fat. Watch Santa reach up into the arms (they run off the top of the map) with small, careful moves, then take big ones in the middle, which no fixed step size could do.
6. **"The Wreath, wide w".** With $w = 10$ the interval can stretch right across the hole, so Santa sometimes jumps to the far side of the ring in one move. Try $w = 1$: he can't step across a gap in the slice, so he walks round instead.
7. **"Two Villages".** Stepping out stops at the first bad house, which is the edge of Santa's own village. He'll stay there all night.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Twenty lines from scratch, and it's probably already inside your favourite package." >}}

A slice sampler with stepping out and shrinkage, one parameter at a time, in R:

```r
slice_1d <- function(f, x0, lp0, w = 1, m = 50) {
  logy <- lp0 - rexp(1)                          # a random height under Santa's house
  L <- x0 - w * runif(1); R <- L + w              # drop an interval of width w
  J <- floor(m * runif(1)); K <- (m - 1) - J      # split the step-out budget
  while (J > 0 && f(L) > logy) { L <- L - w; J <- J - 1 }   # step out left
  while (K > 0 && f(R) > logy) { R <- R + w; K <- K - 1 }   # step out right
  repeat {                                        # shrink until we hit the slice
    x1 <- runif(1, L, R)
    lp1 <- f(x1)
    if (lp1 > logy) return(c(x1, lp1))
    if (x1 < x0) L <- x1 else R <- x1
  }
}

slice_sampler <- function(log_post, init, n_iter, w = 1) {
  d <- length(init)
  chain <- matrix(NA, n_iter, d)
  chain[1, ] <- x <- init
  lp <- log_post(x)
  for (i in 2:n_iter) {
    for (k in 1:d) {                              # one street at a time
      f <- function(v) { x[k] <- v; log_post(x) }
      r <- slice_1d(f, x[k], lp, w)
      x[k] <- r[1]; lp <- r[2]
    }
    chain[i, ] <- x
  }
  chain
}
```

And in Python:

```python
import numpy as np

def slice_1d(f, x0, lp0, w=1.0, m=50, rng=np.random.default_rng()):
    logy = lp0 - rng.exponential()               # a random height under Santa's house
    L = x0 - w * rng.uniform(); R = L + w        # drop an interval of width w
    J = int(m * rng.uniform()); K = (m - 1) - J  # split the step-out budget
    while J > 0 and f(L) > logy: L -= w; J -= 1  # step out left
    while K > 0 and f(R) > logy: R += w; K -= 1  # step out right
    while True:                                  # shrink until we hit the slice
        x1 = rng.uniform(L, R)
        lp1 = f(x1)
        if lp1 > logy:
            return x1, lp1
        if x1 < x0: L = x1
        else: R = x1

def slice_sampler(log_post, init, n_iter, w=1.0, rng=np.random.default_rng()):
    x = np.asarray(init, dtype=float)
    chain = np.empty((n_iter, len(x)))
    chain[0] = x
    lp = log_post(x)
    for i in range(1, n_iter):
        for k in range(len(x)):                  # one street at a time
            def f(v, k=k):
                y = x.copy(); y[k] = v
                return log_post(y)
            x = x.copy()
            x[k], lp = slice_1d(f, x[k], lp, w, rng=rng)
        chain[i] = x
    return chain
```

`log_post` is the same function as on Day 1. There's no acceptance step, no proposal distribution and no bounds. If $\gamma$ wanders below zero, `log_post` returns `-Inf`, that house is simply outside the slice, and the interval shrinks away from it. Constraints come for free.

You've probably used a slice sampler without knowing it. JAGS uses slice sampling for most continuous parameters it can't update exactly, and NIMBLE has `sampler_slice` (assign it with `addSampler(type = "slice")`), plus an automated-factor version, `AF_slice`, that slices along learned directions. In Python, PyMC has `pm.Slice`, and TensorFlow Probability has `tfp.mcmc.SliceSampler`.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="A bad w costs you time, not the answer. Lots of other things still cost you the answer." >}}

{{< figure src="fig2-width.svg" alt="ESS per 1,000 model runs against w for slice sampling and against step size for random-walk Metropolis" caption="**Figure 2.** How fussy is each Santa about his one setting? Random-walk Metropolis (red) is within 2× of its best only for step sizes from about 0.05 to 0.1. Slice sampling (green) is within 2× of its best for any $w$ from 0.05 to 5, a hundredfold range. At its very best, the random walk is still a bit cheaper: 97 against 74." >}}

- A bad $w$ makes the sampler slow without making it wrong, but the cost can tell you which way it's off. If the average number of runs per move creeps up, look at what they're spent on. Lots of steps out means $w$ is too small; lots of misses means it's too big. A common fix is to set $w$ to the typical distance moved during burn-in, then freeze it. Keep adapting forever and, as on Day 2, the guarantees go out of the window.
- Correlation still hurts. It's one street at a time again, so the Long Lane gives the same staircase as Gibbs: 23 effective draws per 1,000 sweeps, against 894 in the home town. Reparameterise ($\beta - \gamma$ instead of $\beta$), or slice along directions other than the axes.
- **Two Villages gets stuck, but the check catches it.** Stepping out stops at the first house outside the slice, and between the villages there's nothing but frozen lake. Each sleigh stays in the village it started in (Figure 3). This time the [Rudolph check](/post/mcmc01-random-walk-metropolis/#convergence-gotchas) lights up: three sleighs in one village and one in the other gives $\hat{R} = 4.6$. Widening $w$ to 10 lets the interval occasionally leap the lake, but only five times in 20,000 sweeps.
- The step-out budget can bite. With a tiny $w$ and a small $m$ the interval never reaches the edge of the slice. The result is still correct, but the moves get small, and the traces look like Day 1's timid Santa. 
- Every slice move is "accepted", so a 100% acceptance rate tells you nothing. Watch the ESS and the runs per move instead.

{{< figure src="fig3-rudolph.svg" alt="Four slice-sampling chains in Two Villages, each staying in the village it started in" caption="**Figure 3.** Four slice sleighs in Two Villages (same scattered starts as the scoreboard). Three settle in the 30% village and one in the 70% village, and none of them ever leaves. Every sleigh is internally happy, but they disagree with each other, so R̂ = 4.6 gives a bright red nose." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers, a fraction of yesterday's bill." >}}

In the home town, 6,000 sweeps with $w = 1$ (about 12 model runs a sweep) give:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.65–1.83 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.62–2.14 |
| R₀ = β/γ | 3.22 | 2.81–3.73 |

Four Santas, one answer for the home town. Yesterday's Santa paid about 1.2 million model runs for it. Today's paid about 74,000.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Not the fastest anywhere, but the first ✓ on Candy Cane Lane." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/). One slice iteration is a full sweep, and the cost is every model run it actually used, about 10 to 12 a sweep here.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | 107 | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |
| Day 4: Slice (w = 1) | 66 | 1.9 | **0.8** | 2.2 | ✗ |

In the home town slice manages about 60% of the hand-tuned and self-tuned walkers' rate. It spends six runs a move to guarantee it never wastes one, and in an easy town that's overkill. The Long Lane and the Wreath are so-so: the Long Lane is the staircase problem, and on the Wreath $w = 1$ can't cross the hole, though $w = 10$ more than triples the score, to 7.8.

**Candy Cane Lane gets its first ✓.** The arms are narrow and the middle is fat, and slice resizes its moves for each. It's slow (0.8), but every sleigh gets the right answer, including the long arms off the edge of the map. Two Villages is still ✗, and the Rudolph check knows it.

Every other Santa so far has needed a step size, a grid or a warm-up that you had to get roughly right. This one gives you the right answer for any $w$ from 0.05 to 5, which is a bigger deal than any single score in the table.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="The sampler to reach for when you can't be bothered, and that's a compliment." >}}

Reach for slice sampling when:

- You have a few awkward parameters and don't want to tune anything. It's a great default component as there's no step size to babysit.
- Parameters have hard boundaries. Reporting probabilities (0 to 1), overdispersion parameters and variances (above 0) are everywhere in infectious disease models. A slice sampler handles the boundary by just returning `-Inf`, with no transformations or rejections near the edge.
- The posterior changes scale from place to place, like the candy cane, or the skewed, zero-hugging posteriors of variance parameters in hierarchical models. Slice moves resize themselves as they go.

Look elsewhere when:

- Parameters are strongly correlated and you can't rotate them apart. Axis-by-axis slicing staircases just like Gibbs.
- There are lots of parameters. One street at a time, at five or six model runs per street, gets expensive with an ODE model and 50 parameters.
- Each model run is very expensive. Slice never wastes a move, but it pays several runs for each one. A well-tuned walker can be cheaper, as the home town shows.
- The posterior has separate modes. Stepping out stops at the first gap.

Four Santas in, the Long Lane still makes everyone apart from Day 2's crawl, and Two Villages hasn't been cracked.....

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="Where the slicing knife was sharpened." >}}

- Neal, R. M. (2003). Slice sampling. *Annals of Statistics*, 31(3), 705–767. [doi:10.1214/aos/1056562461](https://doi.org/10.1214/aos/1056562461)
- Swendsen, R. H. & Wang, J.-S. (1987). Nonuniversal critical dynamics in Monte Carlo simulations. *Physical Review Letters*, 58(2), 86–88. [doi:10.1103/PhysRevLett.58.86](https://doi.org/10.1103/PhysRevLett.58.86)
- Edwards, R. G. & Sokal, A. D. (1988). Generalization of the Fortuin–Kasteleyn–Swendsen–Wang representation and Monte Carlo algorithm. *Physical Review D*, 38(6), 2009–2012. [doi:10.1103/PhysRevD.38.2009](https://doi.org/10.1103/PhysRevD.38.2009)
- Damlen, P., Wakefield, J. & Walker, S. (1999). Gibbs sampling for Bayesian non-conjugate and hierarchical models by using auxiliary variables. *J. R. Stat. Soc. B*, 61(2), 331–344. [doi:10.1111/1467-9868.00179](https://doi.org/10.1111/1467-9868.00179)
- Murray, I., Adams, R. P. & MacKay, D. J. C. (2010). Elliptical slice sampling. *Proceedings of AISTATS*, PMLR 9, 541–548. [proceedings.mlr.press/v9/murray10a](https://proceedings.mlr.press/v9/murray10a.html)
- MacKay, D. J. C. (2003). *Information Theory, Inference, and Learning Algorithms*, Section 29.7. Cambridge University Press. [Free online](https://www.inference.org.uk/itila/book.html)

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
