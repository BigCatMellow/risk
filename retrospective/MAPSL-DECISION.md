# Does this process belong in MAPSL?

26 December 2026. Compared against MAPSL at [`c306e77`](https://github.com/BigCatMellow/MAPSL/tree/c306e77). This is a recommendation: nothing in MAPSL has been changed.

## Decision

**Yes to the bake-off, as an optional trial. Not yet as an official method, and never as the default.**

| Part | Verdict | Why |
| --- | --- | --- |
| Bake-off: rival versions, then fresh judges | **Trial** | MAPSL says to generate distinct directions, but not how to build and compare them |
| Feel loop: play, react, small fix | **One line, no new method** | MAPSL covers small changes and adapting to evidence. It lacks "for matters of taste, get a working version to the person early" |
| Fresh judges who did not build it | **Already there** | MAPSL already requires independent review |
| Logging what was tried and dropped | **Already there** | MAPSL's THINK method keeps rejected options that matter |

## Why it fits

- [THINK](https://github.com/BigCatMellow/MAPSL/blob/c306e77/playbook/DECISIONS_AND_SAFETY.md#think--reasoning-and-judgment) says that when alternatives matter, "generate genuinely distinct candidate directions before converging". The bake-off is a concrete way to do that when a direction has to be *used* to be judged.
- MAPSL's simulation guide tests how agents follow instructions, not whether a product is good. This fills a different gap.

## Why not make it official now

- **It has been used once.** James has not given a verdict on the winner.
- **There was no comparison.** We cannot say it beats one agent with the same time.
- **Earlier evidence urges caution.** In the [THINK experiments](https://github.com/BigCatMellow/Pilot_Projects/blob/main/autonomous-programs/project-evaluation/findings/PE-THINK-V1-full-retrospective.md), exploring several branches cost about five times as much for almost no gain. Those were written answers, not playable products, so it is a warning rather than a verdict.
- **It is slow.** It took 85 minutes and six agents. Feedback fixes took 2 to 8 minutes.
- **It brushes against a rule.** [Helpers and Communication](https://github.com/BigCatMellow/MAPSL/blob/c306e77/playbook/HELPERS_AND_COMMUNICATION.md#parallel-and-broadcast-work) says not to give one job to several workers and let them race to own it. A bake-off is only compatible if each worker has a different idea, nobody owns the result by winning, and one operator decides what is kept.

## When to use it

All of these must be true:

- The question is about experience or direction, and more than one answer is plausible.
- You have to use the thing to judge it.
- A version is cheap to build and easy to throw away.
- Quick feedback from the person has not settled it, or they asked for a bake-off.

Otherwise use one agent and the feel loop. Skip it for bug fixes, clear requests, or anything with one right answer.

## The trial version

1. **Fix the frame.** Goal, the person's earlier choices, time limit, shared tests.
2. **Two to four versions**, each from a different idea, each in its own worktree.
3. **Use, note, change, repeat.** Log what was dropped and why.
4. **Fresh judges** use every version plus the untouched one, in different orders, without the notes. Keep their raw scores.
5. **The person tries the best two.** Judges narrow the field; they do not choose.
6. **One operator** builds the final version, has it checked again, and keeps the source of the rest.

## What would settle it

Use it once more on a different project, beside one agent given the same total time. Judges and the person should not know which is which.

- **Adopt** if the person prefers the bake-off result there, and James also likes Crowns. Then add a short section to THINK, plus the exception in Helpers and Communication. No new playbook file.
- **Drop** if the single agent does as well, or the person picks against the judges both times.

Two uses would still be thin evidence, enough for an optional method and not for a default.

If James agrees, the next step is to record this in MAPSL as an experiment, which its [Emergence process](https://github.com/BigCatMellow/MAPSL/blob/c306e77/playbook/EMERGENCE.md) allows without adopting it.
