---
# Create with:  hugo new --kind mcmc-day post/mcmcNN-short-name
# Set the date to the day it should go live (07:00 Berlin). The daily
# GitHub Action rebuild publishes it then; until that date it stays hidden.
# Never name future samplers anywhere in a post: they're a surprise.
title: "Day N: Sampler name"
subtitle: "a one-line Santa hook"
summary: "Day N of 12: ..."
authors:
- admin
tags:
- MCMC
- Bayesian inference
- 12 Days of MCMC
categories:
- 12 Days of MCMC
date: "2026-12-DDT07:00:00+01:00"
lastmod: "2026-12-DDT07:00:00+01:00"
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
| Day 3: Gibbs (griddy, K = 100) | 4.1 | 0.1 | 0.1 | 4.3 | ✗ |
| Day N: ... | | | | | |

{{< mcmc-end >}}

{{< mcmc-section tag="Discussion" title="When to use it (and when not)" teaser="..." >}}

<!-- Especially in infectious disease models. End with a spoiler-free teaser for tomorrow. -->

{{< mcmc-end >}}

{{< mcmc-section tag="Further reading" title="References" teaser="..." >}}

-

{{< mcmc-end >}}

*Merry Christmas, and see you tomorrow.* 🎄
