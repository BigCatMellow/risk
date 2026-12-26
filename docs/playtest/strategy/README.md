# Strategy playtest, 26 December 2026

Goal: a third mode where planning beats rushing. Same process as [Crowns](../README.md), with its [lessons](../../../retrospective/README.md) applied: the player's earlier choices were fixed rules, the untouched version was judged too, raw judge notes and every version's source are kept, and the top two were judged again after changes.

Four AI designers each played a copy and reworked it from a different idea. Two new AI judges played all five blind, one game each, in opposite order. A third judge then played the top two.

| Version | Idea | Judge 1 | Judge 2 | Judge 3 | Total | Rush / never attack / careful wins* |
| --- | --- | --- | --- | --- | --- | --- |
| **Joined lands** ([notes](fewest.md), [log](fewest-log.md)) | A point for each land in your biggest joined group | **56** | 53 | 40 | 149 | 4 / 10 / 34% |
| **Cities** ([notes](builders.md), [log](builders-log.md)) | Spend armies on cities, then keep them | 40 | **54** | **50** | 144 | 7 / 17 / 32% |
| White flags ([notes](fronts.md), [log](fronts-log.md)) | Cut-off lands surrender | 48 | 47 | | | 18 / 8 / 23% |
| Untouched | Lead continents, dice from position | 43 | 44 | | | 13 / 17 / 22% |
| Arrows ([notes](plans.md), [log](plans-log.md)) | Rivals' next strikes are shown | 43 | 43 | | | 5 / 9 / 21% |

Scores out of 70. *One seat trying each style against three planners, simulated; 25% is par. Joined lands and Arrows: 200 and 150 games a style, run after judging. Others: the designers' own 120 to 200 games, or 1,000 for untouched careful play.

Judges, unedited: [1](judge-1.md) (played C, A, E, B, D), [2](judge-2.md) (D, B, E, A, C), [3](judge-3.md) (P, Q, P). A untouched, B and Q Joined lands, C and P Cities, D Arrows, E White flags. Briefs: [designers](designer-brief.md), [judges](judge-brief.md). Source of each version: `git apply docs/playtest/strategy/versions/<name>.patch` on commit 36978c9 (Cities with the later changes below, the others as judged).

## What it says

- **The top two are close, and the judges split.** Judge 1 put Cities last. Judges 2 and 3 put it first, the third clearly.
- **Joined lands is in the game** because it is the easiest to learn (9, 9 and 8 from the judges) and always used ordinary dice. That decided it. The first person to play the untouched version lost 14 armies to 6 with a single die, and said it makes no sense that 17 can lose to 4 and that they might not understand the mode.
- **Every designer dropped double pay for whole continents and pay for saved orders.** Both judges found the untouched version freezes halfway.
- **Best shared idea: cutting a rival in two.** It is the one clever move everybody saw at once on the map.

## Changed after judging

From the judges (Joined lands): the first tap on your land only picks it, the second spends an order. The rules give the dice. A warning says when a cut can no longer stop the winner.

From that first game (both top versions): army size always counts. An attack rolls full dice; only the defence of a cut-off or surrounded land is weaker. Joined lands already worked so, Cities was changed. Odds show on every land you can attack. Attacks under 5% are refused. A gamble needs a second tap that a fast double tap cannot give. The land you chose stays chosen after that warning; before, another land could attack in its place. Results say "6 against 1". The first three turns each teach one thing (Joined lands). These came after judge 3 and were not judged again.

## Was it a bug?

Repeated losses at 6 v 1 were reported from the first version. 404 battles of 6 v 1, 17 v 4 and 15 v 11, set up and tapped on the real page, matched the odds: with one die, 6 v 1 won 133 of 135, and 17 v 4 won 123 of 134 but cost 9 armies on average. Army counts and results on screen were right too. One real fault turned up: after a "tap again" warning another land could attack than the one chosen. That is fixed.

## Still weak

- **Joined lands:** the leader in a quiet corner can run away, and late rounds are flat when you are behind. Against one rival, rushing does as well as planning. Continents mean nothing.
- **Cities:** rivals leave a steady leader alone. Building without ever attacking wins 17%, and 25% now that attacks roll full dice (140 games a style: rushing 11%, bold 21%, steady 27%, careful 30%).
- One game a version for each judge, all AI, no real phone.
