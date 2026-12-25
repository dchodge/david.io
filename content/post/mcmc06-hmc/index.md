---
title: "Day 6: Hamiltonian Monte Carlo"
subtitle: "🪿🪿🪿🪿🪿🪿 · Santa stops hopping and lets the sleigh glide"
summary: "Day 6 of 12: Hamiltonian Monte Carlo, the sampler that keeps its momentum, why it crosses long thin posteriors that defeat every hopping Santa, and how it tells you when it's in trouble."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-30T00:00:00+01:00"
lastmod: "2026-12-30T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the sixth day of Christmas, my sampler gave to me: a Santa who glides on momentum, a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

[Yesterday's Santa](/post/mcmc05-mala/) had batteries. Standing on any roof he could feel which way the town sloped, and he leaned that way before each hop. Then, after one small hop, he forgot which way he'd been heading and how fast, and started the next hop from scratch.

Today's Santa keeps going. He gives the sleigh a random push and lets it glide across the rooftops, speeding up as it runs down into the good neighbourhoods and slowing as it climbs out of them. He checks his list only when the glide ends. One push can carry him right across town, and the list almost always says yes.

{{< mcmc-gift to="anyone with many continuous parameters, a gradient, and a posterior that's long and thin" from="Duane, Kennedy, Pendleton & Roweth (1987), for lattice physics; brought to statistics by Neal (1996, 2011)" inside="A random push, L small steps along the slope, and one list check at the end" batteries="Yes: one gradient per step of the glide" assembly="Two settings. The step size ε is easy (aim for about 65% acceptance); the glide length L is not" >}}

{{< mcmc-section tag="Motivation" title="Hopping forgets where it was going" teaser="Every Santa so far has been a random walk, and random walks are slow." open="true" >}}

Every Santa so far, however clever, has been a random walk in disguise. Each move goes in a fresh direction, unrelated to the last. To cover a distance $D$ with steps of size $\varepsilon$, a random walk needs about $(D/\varepsilon)^2$ steps instead of $D/\varepsilon$, because it keeps doubling back on itself.

This hurts most in long, thin towns. The step size is set by the *narrow* direction, or Santa falls off the ridge, while the distance to cover is set by the *long* direction. Make the town twice as stretched and a random walk needs four times as many steps to cross it. Real posteriors are like this all the time: a transmission rate and a reporting rate that trade off against each other, or a growth rate the early data pin down while $R_0$ wanders.

What Santa needs is **momentum**: a way to keep going in the same direction for many steps, so that $L$ steps cover a distance of about $L\varepsilon$ instead of $\sqrt{L}\,\varepsilon$. The gradient from yesterday's batteries makes that possible.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Push, glide, check" teaser="Turn the posterior into a landscape, and roll a sleigh across it." open="true" >}}

Picture the town as a landscape whose height at $\theta$ is $U(\theta) = -\log\pi(\theta)$. The good neighbourhoods are valleys. Now give Santa's sleigh a position $\theta$ *and* a velocity $p$ (the momentum), and a total energy:

$$H(\theta, p) = \underbrace{-\log\pi(\theta)}_{\text{height}} + \underbrace{\tfrac{1}{2}\lVert p\rVert^2}_{\text{speed}}.$$

A frictionless sleigh rolling over that landscape follows Hamilton's equations: the slope changes its speed, and its speed changes where it is. Height turns into speed going downhill and back into height going uphill, but the total energy never changes.

Each iteration has three steps:

1. Push: draw a fresh random momentum $p \sim N(0, I)$.
2. Glide: simulate the sleigh's motion for $L$ small time steps of size $\varepsilon$, using the **leapfrog** method: a half step of speed, a full step of position, a half step of speed.
$$p \leftarrow p + \tfrac{\varepsilon}{2}\nabla\log\pi(\theta), \qquad \theta \leftarrow \theta + \varepsilon\, p, \qquad p \leftarrow p + \tfrac{\varepsilon}{2}\nabla\log\pi(\theta).$$
3. Check the list: accept the end of the glide with probability
$$\alpha = \min\left(1,\ e^{H(\theta, p) - H(\theta', p')}\right).$$

If the leapfrog steps were perfect, energy would be conserved exactly, $\alpha$ would be 1, and every glide would be accepted however far it went. They aren't quite perfect, so the list check mops up the small error (Figure 1). The leapfrog method is used because it's reversible and preserves volume, which is what makes that simple acceptance rule correct without a Hastings correction.

{{< figure src="fig1-glide.svg" alt="One HMC glide in the home town: a curved path of seven steps from the edge of town, through the middle, out the other side; beside it, height and speed trading off while total energy stays flat" caption="**Figure 1.** One glide in the home town. A random push (gold) and seven leapfrog steps (blue) carry Santa from one edge of town, through the middle, to the far side: about five posterior standard deviations in one move. Right: as he runs downhill, height turns into speed and back again, but the total hardly changes, so the list check accepts." >}}

Glide for just $L = 1$ step and you get exactly yesterday's Santa: one lean and one hop, which is MALA. HMC is MALA that doesn't stop.

Each iteration costs one gradient per leapfrog step, plus one model run at the end, so $L + 1$ in all. A glide is expensive, so it had better go somewhere.

There are two settings to tune. The step size $\varepsilon$ is tuned like yesterday's, to an acceptance rate of about 65% (Beskos et al. 2013). The number of steps $L$ is the hard one, and we'll come back to it.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch the glides, then make them too long, then too bold." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **Press Play in the home town.** The blue line is the last glide, one dot per leapfrog step. The town is small and round, so the best glide here is short: just two steps, set by the scoreboard's pilot runs.
2. **"A longer glide (ε = 0.02, L = 7)".** Smaller steps, more of them, so you can see the curve. Each glide swings through the middle of town and out the other side, the move in Figure 1.
3. **"One step (L = 1)".** Yesterday's Santa, wearing today's hat.
4. **"Gliding too long (L = 120)".** Each glide now loops round the town over and over like a marble in a bowl, and ends up somewhere random on the loop. That's no better than a short glide, and it costs 40 times as much. Watch the "model runs" counter race.
5. **"Too big a step (ε = 0.09)".** The leapfrog steps can no longer follow the curve of the valley. Almost every glide blows up and is refused (dashed red), the "divergent glides" counter races, and Santa never moves. The tuned step is 0.058, so the cliff edge is close.
6. **"The Long Lane".** At last, a Santa that glides *along* the ridge instead of staircasing or creeping up it. Watch for glides that run off the bottom of the map: γ can't be negative, so the town has a wall there.
7. **"Candy Cane Lane".** Watch the divergence counter. Glides heading up into the narrow arms keep blowing up.
8. **"Two Villages".** Momentum can sometimes carry Santa over the frozen lake, though not often.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Twenty lines, once you have a gradient." >}}

In R, with `log_post` and `grad_log_post` from yesterday:

```r
hmc <- function(log_post, grad_log_post, init, n_iter, eps, L) {
  d <- length(init)
  chain <- matrix(NA, n_iter, d)
  chain[1, ] <- x <- init
  lp <- log_post(x); g <- grad_log_post(x)
  n_acc <- 0
  for (i in 2:n_iter) {
    p <- rnorm(d)                                   # push
    H0 <- -lp + sum(p^2) / 2
    x_new <- x; g_new <- g
    for (l in 1:L) {                                # glide: L leapfrog steps
      p <- p + eps / 2 * g_new
      x_new <- x_new + eps * p
      g_new <- grad_log_post(x_new)
      p <- p + eps / 2 * g_new
    }
    lp_new <- log_post(x_new)
    H1 <- -lp_new + sum(p^2) / 2
    if (is.finite(H1) && log(runif(1)) < H0 - H1) { # check the list
      x <- x_new; lp <- lp_new; g <- g_new; n_acc <- n_acc + 1
    }
    chain[i, ] <- x
  }
  attr(chain, "acceptance") <- n_acc / (n_iter - 1)  # aim for about 0.65
  chain
}
```

And in Python, with JAX supplying the gradient:

```python
import jax, jax.numpy as jnp

def hmc(log_post, init, n_iter, eps, L, key):
    val_grad = jax.jit(jax.value_and_grad(log_post))

    @jax.jit
    def glide(x, p, g):
        def leapfrog(carry, _):
            x, p, g = carry
            p = p + eps / 2 * g
            x = x + eps * p
            lp, g = val_grad(x)
            p = p + eps / 2 * g
            return (x, p, g), lp
        (x, p, g), lps = jax.lax.scan(leapfrog, (x, p, g), None, length=L)
        return x, p, g, lps[-1]

    x = jnp.asarray(init, dtype=float)
    lp, g = val_grad(x)
    chain, n_acc = [x], 0
    for _ in range(1, n_iter):
        key, k1, k2 = jax.random.split(key, 3)
        p = jax.random.normal(k1, x.shape)                       # push
        x_new, p_new, g_new, lp_new = glide(x, p, g)             # glide
        log_alpha = (lp_new - p_new @ p_new / 2) - (lp - p @ p / 2)
        if jnp.log(jax.random.uniform(k2)) < log_alpha:          # check the list
            x, lp, g = x_new, lp_new, g_new
            n_acc += 1
        chain.append(x)
    return jnp.stack(chain), n_acc / (n_iter - 1)
```

Real implementations add two things:

- **Jitter.** Pick $\varepsilon$ (or $L$) at random from a small range each iteration, say ±20%. With fixed values a glide can line up exactly with a loop round the town and come back where it started every time (Neal 2011). The widget and the scoreboard both jitter $\varepsilon$.
- **A mass matrix.** The push $p \sim N(0, I)$ treats every direction alike. Draw it from $N(0, M)$ instead, with $M$ learned during warm-up from the posterior's covariance, and the town is effectively squashed round again. This is Day 2's trick, applied to HMC.

In Python, NumPyro (`numpyro.infer.HMC`, with `num_steps` or `trajectory_length`), BlackJAX (`blackjax.hmc`) and TensorFlow Probability (`tfp.mcmc.HamiltonianMonteCarlo`) all have plain HMC with a fixed glide length. In R and Python, Stan (`cmdstanr`, `rstan`, `cmdstanpy`) and PyMC run a self-tuning descendant of today's Santa by default. It's the same push, glide and check, with the same mass-matrix warm-up, and it's how most Bayesian epidemic models get fitted today.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="HMC is the first Santa that tells you when it's lost, if you listen." >}}

{{< figure src="fig2-stretch.svg" alt="ESS per 1,000 model runs against how stretched a two-parameter normal town is: HMC falls slowly, random walk and MALA fall much faster" caption="**Figure 2.** Why momentum matters. A two-parameter normal town, stretched so one direction is s times longer than the other. Every sampler gets its best step size, and HMC its best glide length too. Double the stretch and the random walk and MALA need nearly four times the model runs; HMC needs twice as many. At 64 times longer than wide, HMC is 35 times better than the random walk and 160 times better than MALA, whose lean overshoots across the narrow direction." >}}

- **Glide too long and you come home.** In a round town a glide is a marble in a bowl: it swings out, turns, and comes back. Figure 3a shows four glides from the same house turning back after about seven steps and arriving home after about fourteen. Stop the glide there and you've paid for fourteen gradients to go nowhere; stop it at the far side and you get a nearly independent draw. So the best $L$ depends on the size and shape of the town, and it's different in every town (the scoreboard's pilot runs chose anything from 2 to 20). Get it wrong and you pay for it (Figure 3b).
- **Step too big and glides blow up.** If $\varepsilon$ is too large for the curvature somewhere, the leapfrog steps stop following the landscape and the energy shoots off to infinity. Those are **divergent transitions**, and Stan warns about every one. This is useful: no other Santa so far has had a built-in alarm for "this part of town is too sharp for me".
- A divergence is a warning, and doesn't by itself mean the answer is wrong. On Candy Cane Lane, 12% of glides blow up, almost all of them heading into the narrow arms (Figure 4). The arms never get explored, and the answer is wrong: the spread in $y$ comes out at 1.0 instead of 1.9. On the Wreath, 11% of glides blow up too, but the answer is right. Either way, a divergence says to look closer. The usual fixes are a smaller step during warm-up or, better, reparameterising so the sharp region isn't sharp.
- Walls are a problem. γ can't be negative, so on the Long Lane there's a wall at γ = 0, and nearly a quarter of glides crash into it and get refused. HMC wants a smooth landscape with no edges. The standard fix is to sample $\log\gamma$ instead of $\gamma$, which turns the wall into a gentle slope off to infinity. Stan does this for you whenever you declare `real<lower=0>`.
- Two Villages is still ✗, but closer. Momentum sometimes carries a sleigh over the lake, but it's rare, and the [Rudolph check](/post/mcmc01-random-walk-metropolis/#convergence-gotchas) still lights up: $\hat{R} = 2.1$, against 4.6 for the last two Santas.

{{< figure src="fig3-uturn.svg" alt="Left: distance from the start along four long glides, rising to about five sds and falling back to near zero every fourteen steps. Right: effective draws per 1,000 glides against glide length, high at two or three steps and lower for longer glides" caption="**Figure 3.** Gliding too long, in the home town. (a) Four glides from the same house swing out about five posterior sds, then come back almost to where they started, and go round again. (b) Effective draws per glide peak at two or three steps (one glide ≈ one independent draw) and are no better for longer glides, which cost far more." >}}

{{< figure src="fig4-divergences.svg" alt="Candy Cane Lane drawn up to y = 9: HMC samples cover only the bottom of the curve, with red crosses marking divergent glides where the arms narrow" caption="**Figure 4.** Divergent glides on Candy Cane Lane. Black: where the sleigh went. Red: where it was when a glide blew up. The sleigh explores the fat bottom of the candy cane happily, but every attempt to glide up an arm, where the cane narrows, falls apart. The crosses show where the trouble is." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers, and the most effective draws per model run yet." >}}

In the home town, 6,000 glides with ε = 0.058 and L = 2 give:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.65–1.82 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.62–2.14 |
| R₀ = β/γ | 3.22 | 2.80–3.74 |

Six Santas, one answer.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="Records in the home town and on the Wreath." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/). Each sleigh gets pilot runs (not counted, the same deal every Santa has had) to choose its step size, and this time its glide length too: it tries $L$ = 1, 2, 3, 5, 8, 13, 20, 32 and 50 and keeps the best. One glide costs $L$ gradients plus one model run.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | 107 | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |
| Day 4: Slice (w = 1) | 66 | 1.9 | 0.8 | 2.2 | ✗ |
| Day 5: MALA (tuned ε) | 187 | 2.6 | ✗ | 0.9 | ✗ |
| Day 6: HMC (tuned ε and L) | **238** | 21 | ✗ | **19** | ✗ |

**The home town has a new record.** The pilot runs choose $L = 2$: glide to the far side of this small, round town, and stop. Every glide is close to an independent draw, at three model runs each.

On the Long Lane HMC is eight times better than yesterday, with glides running along the ridge ($L$ = 13 to 20). Day 2's Santa is still five times better here, because he learned the shape of the lane; give HMC a mass matrix, which is the same idea, and that gap closes. Candy Cane Lane is a ✗, with divergences pointing straight at the arms (Figure 4).

**The Wreath has a new record by a distance.** A long glide ($L$ = 13 to 20) sweeps right round the ring in one move, and the previous best was 4.3. Two Villages is still ✗, though closer.

The bigger story is the glide length. The best $L$ was 2 in one town and 20 in another, and even in one town the right $L$ depends on where you are. Every sleigh here needed nine pilot runs to find its $L$, which you'd rather not do in a real model.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="The workhorse of modern Bayesian modelling, with conditions." >}}

Reach for HMC when:

- You have many continuous parameters and a gradient. It scales with dimension better than anything so far, and it doesn't care much whether the posterior is long and thin, as long as you let it learn a mass matrix.
- You're fitting an ODE transmission model in Stan or a JAX/Julia framework. That's this sampler, or its self-tuning descendant, doing the work.
- You want warnings. Divergences, energy diagnostics and acceptance rates tell you a lot about what's going wrong, and where.

Look elsewhere when:

- There's no gradient: discrete parameters, stochastic simulators, black-box code.
- The posterior has hard walls or sharp corners you can't transform away.
- There are separate modes. Momentum helps a little, but a glide still can't climb out of a deep valley.
- You can't afford to tune $L$, which is most of the time.

Today's Santa glides beautifully, but only if somebody tells him when to stop. Too short and he's back to hopping; too long and he loops home again. What if he could tell, mid-glide, that he'd started heading back the way he came?... Tomorrow's door: no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From lattice physics to Stan." >}}

- Duane, S., Kennedy, A. D., Pendleton, B. J. & Roweth, D. (1987). Hybrid Monte Carlo. *Physics Letters B*, 195(2), 216–222. [doi:10.1016/0370-2693(87)91197-X](https://doi.org/10.1016/0370-2693(87)91197-X)
- Neal, R. M. (1996). *Bayesian Learning for Neural Networks*. Lecture Notes in Statistics 118. Springer. [doi:10.1007/978-1-4612-0745-0](https://doi.org/10.1007/978-1-4612-0745-0)
- Neal, R. M. (2011). MCMC using Hamiltonian dynamics. In Brooks, S., Gelman, A., Jones, G. & Meng, X.-L. (eds), *Handbook of Markov Chain Monte Carlo*, 113–162. Chapman & Hall/CRC. [arXiv:1206.1901](https://arxiv.org/abs/1206.1901)
- Beskos, A., Pillai, N., Roberts, G., Sanz-Serna, J.-M. & Stuart, A. (2013). Optimal tuning of the hybrid Monte Carlo algorithm. *Bernoulli*, 19(5A), 1501–1534. [doi:10.3150/12-BEJ414](https://doi.org/10.3150/12-BEJ414)
- Betancourt, M. (2017). A conceptual introduction to Hamiltonian Monte Carlo. [arXiv:1701.02434](https://arxiv.org/abs/1701.02434)

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
