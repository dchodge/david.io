---
title: "Day 5: MALA (Langevin)"
subtitle: "💍💍💍💍💍 · Santa feels which way is uphill before he hops"
summary: "Day 5 of 12: the Metropolis-adjusted Langevin algorithm, the first Santa with batteries, and why gradients matter far more in 200 dimensions than in two."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-29T07:00:00+01:00"
lastmod: "2026-12-29T07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the fifth day of Christmas, my sampler gave to me: a Santa who leans uphill, a Santa who paces out the street, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*

Every Santa so far has been flying blind. They could ask one question of any house, "how many good children live here?", and nothing else. [Day 1's Santa](/post/mcmc01-random-walk-metropolis/) hopped in a random direction and hoped. [Yesterday's](/post/mcmc04-slice-sampling/) was cleverer about how far to go, but still had no idea which way the good neighbourhoods lay until he'd knocked on a few doors.

Today's Santa has batteries in. Standing on any roof, he can feel which way the town slopes, which way the houses get better and how steeply. So before he hops, he leans uphill. His hops land in better places and more of them pass the list check, which makes a big difference once the town is large enough.

{{< mcmc-gift to="anyone whose model has more than a handful of parameters and can supply a gradient" from="Besag (1994); Roberts & Tweedie (1996), after Langevin's physics (1908)" inside="Day 1's hop, leaned uphill first, with the list check corrected for the lean" batteries="Yes: the gradient of the log posterior" assembly="One step size, and it matters: aim for about 57% acceptance" >}}

{{< mcmc-section tag="Motivation" title="Stop guessing the direction" teaser="A random hop in 200 dimensions is almost always downhill." open="true" >}}

In the home town, a random hop is a reasonable bet. There are only two directions to get wrong, and a reasonable step lands in a good house about a third of the time.

Now imagine a real transmission model: age-structured contact rates, reporting probabilities, seasonal forcing, a waning-immunity rate or two. Fifty parameters is common enough. Around any good house in a 50-dimensional town, almost every direction leads downhill, because to stay uphill you have to get all 50 coordinates roughly right at once. Day 1's Santa has to cope by taking smaller and smaller hops: his step size shrinks like $1/\sqrt{d}$, and the number of hops he needs to cross town grows like $d$.

The posterior's gradient, $\nabla \log \pi(\theta)$, is exactly the missing information: at every house it points in the direction where the good children get more numerous fastest. If we know it, we can stop guessing.

For the SIR model that means knowing how the fit to the boarding-school data changes as you nudge $\beta$ or $\gamma$. Here it comes from the **sensitivity equations**, the ODE solved alongside its own derivatives. In bigger models it usually comes from automatic differentiation.

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="Lean, hop, check" teaser="A physicist's random walk with a slope, and a Metropolis correction to keep it honest." open="true" >}}

In 1908 Paul Langevin described a particle being jostled by random collisions while sliding down a potential. Make the potential $-\log\pi$ and the particle wanders forever, spending time in each place in proportion to $\pi$. This is the **Langevin diffusion**:

$$d\theta_t = \tfrac{1}{2}\nabla \log \pi(\theta_t)\, dt + dW_t.$$

Take one small time step of size $\varepsilon^2$ and you get a recipe for a hop:

$$\theta' = \theta + \frac{\varepsilon^2}{2}\nabla \log\pi(\theta) + \varepsilon\, z, \qquad z \sim N(0, I).$$

Lean uphill by $\tfrac{\varepsilon^2}{2}\nabla\log\pi$, then hop randomly with step size $\varepsilon$, just as on Day 1 (Figure 1).

{{< figure src="fig1-lean.svg" alt="A MALA proposal: an arrow from Santa's house towards the middle of town, with the proposal circle centred at the arrow's tip, compared with Day 1's circle centred on Santa" caption="**Figure 1.** One proposal from the same house, with the same step size. Day 1's Santa hops somewhere in the dotted circle, centred where he stands, and most of that circle is downhill. Today's Santa leans along the gradient first (arrow), so his circle is centred near the middle of town." >}}

That single time step is only an approximation to the diffusion, so on its own it samples from a slightly wrong distribution. The fix is Day 1's list check, with one extra ingredient. The proposal is now lopsided: hopping from $\theta$ to $\theta'$ leans one way, and hopping back leans another. So the check includes the **Hastings correction**:

$$\alpha = \min\left(1,\ \frac{\pi(\theta')\, q(\theta \mid \theta')}{\pi(\theta)\, q(\theta' \mid \theta)}\right), \qquad q(\theta' \mid \theta) = N\!\left(\theta';\ \theta + \tfrac{\varepsilon^2}{2}\nabla\log\pi(\theta),\ \varepsilon^2 I\right).$$

The result is the **Metropolis-adjusted Langevin algorithm**, MALA (Besag 1994; Roberts & Tweedie 1996). Each iteration costs one model run plus one gradient.

There's one step size to tune, and like Day 1's it matters. The theory (Roberts & Rosenthal 1998) says to aim for an acceptance rate of about 57%, against Day 1's 23–35%. The payoff is in how things scale with the number of parameters $d$: MALA's best step shrinks only like $d^{-1/6}$, and the number of iterations it needs grows like $d^{1/3}$ instead of $d$.

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="Watch the arrow, then pull the batteries out and push Santa off a cliff." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. **Press Play in the home town.** The gold arrow is Santa's lean, and the dashed circle is where his next hop can land. Wherever he is, the arrow points roughly at the middle of town, and the further out he is, the longer it gets. Acceptance settles near 0.57.
2. **"Batteries out".** Same step size, no lean: this is Day 1's Santa. Acceptance goes down, and watch the "min ESS" readout drop. Per iteration, the leaning Santa gets nearly four times as many effective draws. Per model run it's about twice as many, because the gradient isn't free.
3. **"Leaning too hard (ε = 0.1)".** Now the lean is so strong that it throws Santa right past the middle of town and out the other side. The acceptance rate drops to about 12%, although a Day 1 Santa with that step would be fine. MALA's step size has a cliff edge, and the tuned value (0.062) is close to it.
4. **"Start on the cliff edge".** This is Day 1's starting house, out on the steep edge of town. The slope there is so steep (the gradient is about 850) that the lean flings Santa clean off the map. Every hop is refused, and he never moves. Pull the batteries out and he walks home without fuss.
5. **"The Long Lane".** One step size for both directions, and the narrow direction sets it. Santa inches along the ridge.
6. **"Candy Cane Lane".** Santa wanders round the fat middle happily, but he rarely gets far up either arm. Up there the slope changes fast, and a lean that suits the middle overshoots.
7. **"Two Villages".** The gradient only knows about the slope where Santa stands, and that always points to the nearest village.

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="Day 1's sampler plus three lines, once you have a gradient." >}}

In R, with `log_post` from Day 1 and a function `grad_log_post` that returns its gradient:

```r
mala <- function(log_post, grad_log_post, init, n_iter, eps) {
  d <- length(init)
  chain <- matrix(NA, n_iter, d)
  chain[1, ] <- x <- init
  lp <- log_post(x); g <- grad_log_post(x)
  log_q <- function(to, from, g_from)                # lopsided proposal density
    -sum((to - from - eps^2 / 2 * g_from)^2) / (2 * eps^2)
  n_acc <- 0
  for (i in 2:n_iter) {
    prop <- x + eps^2 / 2 * g + eps * rnorm(d)        # lean, then hop
    lp_prop <- log_post(prop)
    if (is.finite(lp_prop)) {
      g_prop <- grad_log_post(prop)
      log_alpha <- lp_prop - lp + log_q(x, prop, g_prop) - log_q(prop, x, g)
      if (log(runif(1)) < log_alpha) {               # check the list
        x <- prop; lp <- lp_prop; g <- g_prop; n_acc <- n_acc + 1
      }
    }
    chain[i, ] <- x
  }
  attr(chain, "acceptance") <- n_acc / (n_iter - 1)  # aim for about 0.57
  chain
}
```

And in Python, letting JAX work out the gradient:

```python
import jax, jax.numpy as jnp

def mala(log_post, init, n_iter, eps, key):
    val_grad = jax.jit(jax.value_and_grad(log_post))    # batteries
    log_q = lambda to, frm, g: -jnp.sum((to - frm - eps**2 / 2 * g) ** 2) / (2 * eps**2)
    x = jnp.asarray(init, dtype=float)
    lp, g = val_grad(x)
    chain, n_acc = [x], 0
    for _ in range(1, n_iter):
        key, k1, k2 = jax.random.split(key, 3)
        prop = x + eps**2 / 2 * g + eps * jax.random.normal(k1, x.shape)  # lean, then hop
        lp_prop, g_prop = val_grad(prop)
        log_alpha = lp_prop - lp + log_q(x, prop, g_prop) - log_q(prop, x, g)
        if jnp.log(jax.random.uniform(k2)) < log_alpha:  # check the list
            x, lp, g = prop, lp_prop, g_prop
            n_acc += 1
        chain.append(x)
    return jnp.stack(chain), n_acc / (n_iter - 1)
```

For JAX to differentiate an SIR model, the ODE solver has to be written in JAX too: `diffrax` does that. (In real use you'd also replace the Python loop with `jax.lax.scan`.)

There are three ways to get a gradient:

- Sensitivity equations, as in the widget. You add $\partial S/\partial\beta$, $\partial I/\partial\beta$ and so on to the ODE system. They're exact and easy for two parameters, but the system grows with every parameter you add.
- Automatic differentiation, in Stan, JAX (with `diffrax`), PyTorch (with `torchdiffeq`) or Julia's SciML. Reverse-mode costs a small multiple of one model run, however many parameters there are. This is the realistic option for big models.
- Finite differences: nudge each parameter and rerun. That's $d$ or $2d$ extra model runs per gradient, which throws away most of the advantage, so use it to *check* a gradient and get the real one elsewhere.

In Python, BlackJAX has `blackjax.mala` and TensorFlow Probability has `tfp.mcmc.MetropolisAdjustedLangevinAlgorithm`. In R there's no standard MALA package. The function above, plus a gradient from Stan's math library or hand-derived sensitivities, is the usual route.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="Batteries make Santa faster in big towns, and give him new ways to fall over." >}}

{{< figure src="fig2-dimensions.svg" alt="ESS per 1,000 model runs against number of parameters for random-walk Metropolis and MALA, both at their best step sizes" caption="**Figure 2.** Why the batteries are worth carrying. The target has d independent normal parameters, and each sampler gets its best possible step size. With 2 parameters MALA is about 2.4 times better per model run. With 200 it's 20 times better (37 against 1.9), and the gap keeps widening. If your gradient costs three model runs rather than one, halve the green line: it still wins tenfold at 200 parameters." >}}

- **Don't start on a cliff.** Far from the good part of town the gradient is huge, and the lean overshoots so badly that every hop is refused. From Day 1's starting house the slope is about 850, the tuned lean is longer than the whole map is wide, and MALA never accepts a single move. Roberts & Tweedie (1996) proved this can happen whenever the posterior's tails are lighter than Gaussian. Start near the mode (run an optimiser first), or use a much smaller step during warm-up. Day 1's Santa, with no batteries, would simply walk home.
- The step size has a cliff edge too. Too small and you crawl; too big and the lean overshoots the whole town. In the home town, going from ε = 0.062 to 0.1 drops acceptance from 57% to 12%. Tune to about 57% during warm-up, then freeze ε.
- There's one step size for every direction. MALA's ε is set by the narrowest direction, so on the Long Lane it inches along the ridge: 6 effective draws per 1,000 iterations, against 411 at home. Day 2's trick works here too: learn the posterior's shape during warm-up and stretch both the lean and the hop to match, which is called **preconditioning**.
- Changing curvature fools the lean. On Candy Cane Lane a step that suits the fat middle overshoots in the narrow arms, so the sleighs rarely climb them (Figure 3). Every sleigh makes the same mistake, so the [Rudolph check](/post/mcmc01-random-walk-metropolis/#convergence-gotchas) only gives a faint red nose: $\hat{R} = 1.025$. But the spread in $y$ comes out at 1.38 instead of 1.87, because the arms are missing.
- A wrong gradient only makes MALA slow, provided you use the same wrong gradient in the Hastings correction. Drop the correction (the *unadjusted* Langevin algorithm) and every bit of discretisation error goes straight into your answer. Either way, check your gradient against finite differences before trusting it. (The widget's gradients match to six significant figures.)
- Two Villages is a ✗, and the check catches it. The gradient only sees the slope where Santa stands, so sleighs stay in whichever village they fell into, and $\hat{R} = 4.6$.

{{< figure src="fig3-rudolph.svg" alt="Trace plots of y on Candy Cane Lane: slice-sampling chains reaching up to y = 14, MALA chains staying mostly below y = 4" caption="**Figure 3.** Height on Candy Cane Lane, four sleighs each. Top: yesterday's slice sleighs climb up the arms, to y = 14 (the map stops at 6). Bottom: MALA sleighs rarely get above 4, and one sits frozen up an arm for the whole burn-in, unable to lean its way out. R̂ = 1.025 gives a red nose, but a faint one." >}}

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="Same answers, fewest model runs yet." >}}

In the home town, 6,000 iterations with ε = 0.062 (acceptance 0.57) give:

| Parameter | Posterior mean | 95% interval |
|---|---|---|
| β (per day) | 1.73 | 1.65–1.82 |
| γ (per day) | 0.54 | 0.47–0.62 |
| Infectious period, 1/γ (days) | 1.86 | 1.62–2.13 |
| R₀ = β/γ | 3.22 | 2.81–3.71 |

Five Santas, one answer, as there should be.

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="A new record in the home town, and not much else." >}}

Same rules as [Day 1](/post/mcmc01-random-walk-metropolis/), with ε pilot-tuned to about 57% acceptance (pilot runs not counted, the same deal Day 1's Santa got). One iteration costs one model run plus one gradient, which counts as another run.

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | 107 | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |
| Day 4: Slice (w = 1) | 66 | 1.9 | 0.8 | 2.2 | ✗ |
| Day 5: MALA (tuned ε) | **187** | 2.6 | ✗ | 0.9 | ✗ |

**The home town has a new record:** 187 effective draws per 1,000 model runs, 70% better than anything so far, gradient cost included. The home town is smooth and nearly Gaussian, which is where the lean is most accurate.

The Long Lane is slow because the narrow direction sets the step size. Day 2's learned shape would fix it, and a preconditioned MALA is a natural thing to build. On Candy Cane Lane the arms go missing (Figure 3), so it's a ✗. The Wreath scrapes through: across the ring the slope is steep, so ε has to be tiny and Santa creeps round, with R̂ just under the 1.01 line. Two Villages is a ✗ again.

Remember that this is a two-parameter scoreboard, the town where batteries help least. Figure 2 is the scoreboard that matters for a 50-parameter transmission model.

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="Batteries are worth carrying once the town gets big, as long as someone can make them." >}}

Reach for MALA when:

- You have a lot of continuous parameters and cheap gradients. That means ODE models written in an autodiff framework, regression-type models, or spatial and hierarchical models with many random effects. This is where Figure 2 lives.
- The posterior is smooth and roughly bell-shaped, at least after a sensible reparameterisation (log rates, logit probabilities).
- Data sets are huge. Langevin dynamics with noisy gradients from subsets of the data (stochastic gradient Langevin dynamics, Welling & Teh 2011) is how Bayesian ideas get applied to very large models.

Look elsewhere when:

- There's no gradient. Discrete parameters (numbers of cases, change points), stochastic simulators that you can run but not differentiate, and black-box legacy code all leave Santa with no batteries.
- You only have two or three parameters. Day 1 or Day 2 will be nearly as good and much less fuss.
- Curvature changes a lot across the posterior, as in funnels in hierarchical models and the candy cane's arms. One step size can't suit everywhere.
- The starting point might be awful. Run an optimiser first.
- There are separate modes. The gradient is purely local.

Today's Santa uses his batteries for one small lean before each hop, then forgets everything and starts again. That seems a waste of good batteries... Tomorrow's door: no peeking.

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="From Brownian particles to Bayesian samplers." >}}

- Langevin, P. (1908). Sur la théorie du mouvement brownien. *Comptes Rendus de l'Académie des Sciences*, 146, 530–533. English translation: Lemons, D. S. & Gythiel, A. (1997), *American Journal of Physics*, 65, 1079–1081. [doi:10.1119/1.18725](https://doi.org/10.1119/1.18725)
- Besag, J. (1994). Comments on "Representations of knowledge in complex systems" by U. Grenander and M. I. Miller. *J. R. Stat. Soc. B*, 56(4), 591–592.
- Roberts, G. O. & Tweedie, R. L. (1996). Exponential convergence of Langevin distributions and their discrete approximations. *Bernoulli*, 2(4), 341–363. [doi:10.2307/3318418](https://doi.org/10.2307/3318418)
- Roberts, G. O. & Rosenthal, J. S. (1998). Optimal scaling of discrete approximations to Langevin diffusions. *J. R. Stat. Soc. B*, 60(1), 255–268. [doi:10.1111/1467-9868.00123](https://doi.org/10.1111/1467-9868.00123)
- Welling, M. & Teh, Y. W. (2011). Bayesian learning via stochastic gradient Langevin dynamics. *Proceedings of the 28th International Conference on Machine Learning (ICML)*, 681–688.

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
