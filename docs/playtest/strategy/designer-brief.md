# Playtest lab: Strategy mode

One of three modes in a phone Risk game. Four designers each own a separate copy and start from a different idea. Fresh judges will later play all copies, and the untouched one, without your notes.

## What the player wants (James, plays on a Pixel 7a held sideways)
Aim: Risk as a deep strategy game. Choices really matter. Reckless play can *sometimes* bring you down. He loved the Conquest mode but said it "rewards aggressive play over strategic". Strategy is the answer to that: planning must beat rushing, and sitting still must lose too.

**Fixed. Do not break or remove these; if one blocks your idea, say so in your report rather than quietly dropping it.**
1. Games end. Dice feel fair (the middle of three rolls stays; same dice for everyone; odds shown are true).
2. Streamlined: few choices on screen, few taps, never a "confirm" between placing and attacking. One tap attacks to the end; only poor odds ask for a second tap.
3. Rivals' turns play fast but visibly, with a skip button.
4. The real world map as it is. Army tokens are the tap targets. Zoom stays. Do not touch map-data.js.
5. Armies move only through connected own lands.
6. A choice of game length at set-up; a very short game felt over too soon. Keep the pace: a normal game with 3 rivals about 10 to 18 rounds.
7. Crowns and Conquest play exactly as now. Only change Strategy.
8. Everything fits at 915x340 without scrolling during play, plain short words, no page errors, saves resume.

## How to work
Only edit files in your own folder. Never push, never touch other folders or /home/user/risk. Do not start other agents. Time limit: about 30 minutes in all. The machine has 4 cores shared by 4 designers: keep each simulation under a minute and run one process at a time.

1. **Play first, before reading the code.** Start the rig in the background: `node /home/user/lab/rig.cjs <your folder> <your port>` then `curl -s "localhost:<port>/look"`. Commands: `/new`, `/pick?name=mode&value=strategy`, `/btn?t=Start%20game`, `/land?n=Ural`, `/btn?t=End%20turn`, `/shot` (saves a PNG you can Read; look at a few). Each reply is what the screen shows. Menu (button "Menu") has the rules. Play a full game thinking like a player, and choose taps yourself: no bots or scripts that decide for you.
2. **Log as you go** in `docs/playtest/strategy/<name>-log.md`: what bored, confused, annoyed or excited you, when you knew who would win, whether the clever move beat the greedy one, taps, rounds, result.
3. **Change your copy** from your starting idea and what you felt. Update the computer players (`src/ai-strategy.js`), help text and tests with the rules. Prefer replacing a rule to adding one.
4. **Simulate**: `node tools/simulate.js 60 strategy` has styles reckless, passive, bold, steady, careful in one seat. Keep it working for your rules. Look at: planners clearly beat reckless and passive, length, turn-order fairness, every game ends (2 to 6 players).
5. **Play again** (restart is not needed; use /new). Repeat 2 or 3 rounds, until happy.
6. **Finish**: `node --test` passes; `git add -A && git commit` in your folder (your own local branch); write `docs/playtest/strategy/<name>.md`, at most 350 words: the experience in two sentences, rules that differ, before/after table (rounds, taps, simulated win rate per style), what helped most, what you tried and dropped, what is still weak, any fixed rule under strain. Stop your rig (by its process id).

Be honest: report numbers you measured, including bad ones. Your final message: that report, in short.
