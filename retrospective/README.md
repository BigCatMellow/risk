# How we made Risk, and what the process taught us

Written 26 December 2026, covering the first build to the four-version playtest. The verdict on MAPSL is in [MAPSL-DECISION.md](MAPSL-DECISION.md).

**In short:** showing James a playable game and fixing what he felt, in minutes, worked best. Four agents reworking their own copies found ideas that loop had not. But the agents only picked a favourite. Whether it is better is still James's call, and he has not made it yet.

## What happened

Times are UTC. "Turnaround" is from James's message to a version he could try.

| When | What James said | What came back | Turnaround |
| --- | --- | --- | --- |
| 25 Dec 20:29 | Simple mobile Risk, using MAPSL and the Design Bible | Playable game: rules, computer rivals, landscape layout | 14 min |
| 22:01 | Needs zoom or bigger touch zones | Both ([PR 1](https://github.com/BigCatMellow/risk/pull/1)) | 3 min |
| 22:13 | "Still hasn't updated" | Cause: phones keep old files for 10 minutes. Self-refresh added ([PR 2](https://github.com/BigCatMellow/risk/pull/2)) | 1 min |
| 23:29 | Chunkier map, one-tap attacks | Both | 7 min |
| 23:50 | More like the actual world | Real outlines, small lands still enlarged | 4 min |
| 26 Dec 04:00 | A *real* map, not "something a kid drew from memory" | Rebuilt from geographic data | 8 min |
| 04:15 | Skip to my turn, unless I turn it off | Done, with a switch | 2 min |
| 04:31 | Quick, but let me see it happen | Fast visible turns ([PR 3](https://github.com/BigCatMellow/risk/pull/3)) | 4 min |
| 04:36 | No confirm after placing | Done | 2 min |
| 05:02 | "Go for it" on supply lines | Optional mode ([PR 4](https://github.com/BigCatMellow/risk/pull/4)) | 6 min |
| 05:44 | Games that end, fair dice, streamlined, fresh agents on separate versions | Four versions, two judges, one winner: Crowns ([PR 5](https://github.com/BigCatMellow/risk/pull/5)) | 85 min |

PRs 1 and 2 are merged. PRs 3, 4 and 5 are open as this is written.

## The two processes

**1. The feel loop.** Build something playable, James plays it, he says what bothers him, one small change comes back.

**2. The bake-off.** For questions with no obvious answer:

1. Four fresh agents each get a copy of the game and a *different* starting idea: a clock, momentum, a goal to chase, fewest taps.
2. Each plays through the real phone-sized screen, logs what bored, confused or annoyed them, changes the game and plays again.
3. Computer-only games check length and turn-order fairness, hundreds at a time.
4. Two new agents play all four without seeing the notes, in opposite order, and score them.
5. The best one is fixed using the judges' complaints, and good ideas from the rest are noted.

## What worked

- **Playable first.** James's most useful notes came from holding the phone. No plan would have produced "let me see it happen".
- **Different starting ideas.** Four agents told only to "improve it" could easily have made four similar games.
- **Agreement from different directions.** All four dropped the Move step and card matching. Two separately chose the same dice rule. That says more than any single score.
- **Playing and simulating together.** Simulation killed ideas that sounded good: with "8 rounds, most lands wins", the last player won 45% of games and the first 10%. Playing caught what numbers cannot, such as a 12 v 2 attack that lost 10 armies and killed none.
- **Writing down what was dropped.** The logs say what was tried and why it went, so nobody has to try it again.
- **Judges who had not built anything.** They found faults the Crowns designer had missed.

## What did not

- **We guessed at the map.** The real-world map took three redraws. We bent the lands to make them tappable before asking whether he minded. The fix was to separate the two: a true map, with the army tokens as the tap targets.
- **"Done" was not on his phone.** He looked at the old version because of caching and because the test link and his site were different places.
- **The bake-off drifted from things James had asked for.** Crowns removes the off switch he requested for quick turns, and the drawn supply lines he had just said "seems to work well". The PR lists both; the message to him mentioned the supply lines but not the switch. His earlier choices should have been fixed rules, or flagged as trade-offs.
- **Some evidence was not kept.** The averages are in the playtest notes, but not each judge's own scores or comments. Only Crowns has its source in the repo. The other three survive as playable files, so reusing their code would be hard.
- **The final Crowns was not judged again.** The scores are for the version before the last fixes.
- **We used MAPSL lightly.** The design brief says "method-only". No one independent reviewed the code, though MAPSL asks for that on user-interface changes, and the problems above were not logged when they happened.
- **Changes piled up.** PR 5 contains PRs 3 and 4, so James can't take the bake-off result without them.

## How far to trust the Crowns result

Rechecked for this write-up on PR 5's code: its 13 tests pass, and 800 simulated four-player games gave a median of 7 rounds and a longest of 10, matching the notes.

**One new problem:** with four *easy* computer players and no person, whoever goes first wins about 65% of games (25% would be even). Normal rivals are fair, at 26 to 28%. The notes give turn-order figures only for normal. How this affects a person playing against easy rivals was not measured.

Still unknown:

- **Whether people like it.** Two AI judges are a filter, not an audience.
- **Whether the idea won, or the agent did.** Each idea had one designer, so a good idea with a weaker designer could have lost.
- **Whether four versions beat one.** Nobody tried one agent with the same time.
- **Whether the judges were truly independent.** They were new to the game, but AI judges may share the designers' tastes.

## Next time

1. Get something playable in front of the person first. Use a bake-off only when the direction is unclear.
2. Write down what the person has already chosen, and give it to every designer.
3. Give each designer a different idea, the same time limit and the same tests.
4. Include the untouched version among those judged. "Better than before" was never scored.
5. Commit every version and each judge's raw notes.
6. Judge the final version again if it changed after judging.
7. Let the person play the best two before one is built up and the rest are dropped.

## Sources

[Playtest summary](https://github.com/BigCatMellow/risk/blob/d6e55253b832fa226c99aeaa0e030cf814468593/docs/playtest/README.md) and the designers' logs beside it, PRs 1 to 5, and the project's conversations. How the agents were briefed is not in the repo, so nothing here relies on it.
