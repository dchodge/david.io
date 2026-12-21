---
# Create with:  hugo new --kind mcmc-day post/mcmcNN-short-name
# Set the date to the day it should go live (07:00 Berlin): the series runs
# over the twelve days of Christmas, so Day N is 25 Dec + (N - 1) days
# (Days 1-7: 25-31 Dec 2026; Days 8-12: 1-5 Jan 2027). The daily
# GitHub Action rebuild publishes it then; until that date it stays hidden.
# Never name future samplers anywhere in a post: they're a surprise.
# Keep the title as "Day N: Sampler name": the advent calendar at the top of
# every series post (layouts/partials/mcmc_calendar.html) reads the day from it.
title: "Day N: Sampler name"
# Subtitle starts with that day's gift from the carol, as emoji (one per gift):
#  1 🐦🍐  2 🕊️×2  3 🐔×3  4 🐦×4 (calling birds)  5 💍×5  6 🪿×6  7 🦢×7
#  8 🥛×8 (maids a-milking)  9 💃×9  10 🤸×10 (lords a-leaping)  11 🎶×11 (pipers)  12 🥁×12
subtitle: "<gift emoji> · a one-line Santa hook"
summary: "Day N of 12: ..."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "YYYY-MM-DDT07:00:00+01:00"
lastmod: "YYYY-MM-DDT07:00:00+01:00"
featured: false
draft: false
math: true
---

*On the Nth day of Christmas, my sampler gave to me: <today's Santa>, …, a Santa on one street at a time, a Santa who learns as he flies, and a Santa hopping house to house.*
<!-- Cumulative, like the carol: today's line first, then every earlier day's line in reverse order. -->

<!-- Hook: where yesterday's Santa got stuck, and what today's Santa does about it (2–3 short paragraphs). -->

{{< mcmc-gift to="…" from="… (year)" inside="…" batteries="Yes/No" assembly="…" >}}

{{< mcmc-section tag="Motivation" title="..." teaser="..." open="true" >}}

<!-- Why this sampler exists: the problem it solves, shown on the map (boarding-school SIR, β and γ). -->

{{< mcmc-end >}}

{{< mcmc-section tag="Method" title="..." teaser="..." open="true" >}}

<!-- The Santa picture first, then the maths. One figure. -->

{{< mcmc-end >}}

{{< mcmc-section tag="Simulation" title="Your turn" teaser="..." open="true" >}}

{{< mcmc-widget src="widget.js" >}}

Things to try:

1. ...

{{< mcmc-end >}}

{{< mcmc-section tag="Implementation" title="In code" teaser="..." >}}

```r
# R, from scratch
```

```python
# Python, from scratch
```

**In practice**: packages in R / Python.

{{< mcmc-end >}}

{{< mcmc-section tag="Diagnostics" title="Convergence gotchas" teaser="..." >}}

<!-- What goes wrong with THIS sampler, and how it shows up in traces, R-hat, ESS, acceptance.
     Always include a four-sleigh "Rudolph check" figure (scripts/mcmc/rudolph_figures.mjs, same
     starts and seeds as the scoreboard): which town shows this sampler's failure mode, and does
     R-hat catch it (red nose) or not (every sleigh making the same mistake)? -->

{{< mcmc-end >}}

{{< mcmc-section tag="Results" title="What Santa found" teaser="..." >}}

<!-- Same results table as Day 1, so days can be compared. -->

{{< mcmc-end >}}

{{< mcmc-section tag="Benchmark" title="The scoreboard" teaser="..." >}}

<!-- Run: node scripts/mcmc/scoreboard.mjs  (add today's sampler to SAMPLERS first) -->

| Sampler | Home town | Long Lane | Candy Cane Lane | Wreath | Two Villages |
|---|---|---|---|---|---|
| Day 1: Random-walk Metropolis | 109 | 7 | ✗ | 4 | ✗ |
| Day 2: Adaptive Metropolis | 110 | 107 | ✗ | ✗ | ✗ |
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | ✗ | 4.3 | ✗ |
| Day 4: Slice (w = 1) | 66 | 1.9 | 0.8 | 2.2 | ✗ |
| Day 5: MALA (tuned ε) | 187 | 2.6 | ✗ | 0.9 | ✗ |
| Day 6: HMC (tuned ε and L) | 238 | 21 | ✗ | 19 | ✗ |
| Day 7: NUTS (tuned ε) | 120 | 5.9 | ✗ | 6.1 | ✗ |
| Day 8: Parallel tempering (5 Santas) | 34 | 6.0 | 4.4 | 7.0 | 4.3 |
| Day 9: Ensemble (16 walkers) | 27 | 25 | 3.5 | 1.7 | ✗ |
| Day 10: SMC (1,000 Santas, 5 hops) | 40 | 65 | 19 | 62 | 58 |
| Day 11: Pseudo-marginal (noisy list) | 57 | 4.1 | ✗ | ✗ | ✗ |
| Day 12: Variational inference (full-rank) | ✓ | ✗ | ✗ | ✗ | ✗ |
| Day N: ... | | | | | |

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="..." >}}

<!-- Especially in infectious disease models. End with a spoiler-free teaser for tomorrow. -->

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="..." >}}

-

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
