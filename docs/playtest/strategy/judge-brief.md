# Judge five versions of one game mode

A phone game of Risk has a third mode called Strategy. Five versions exist: A, B, C, D, E. You are a fresh player and judge. Other judges exist; you will not meet them.

**Who it is for.** James plays on a phone held sideways. His words: "in my mind risk has always been this deep strategic game where choices really matter and playing too recklessly can (sometimes) lead to your downfall". About an earlier mode: "I love it but I feel like it reward aggressive play over strategic. Let's keep it and try again on something more strategic". He also likes: a quick pace, few taps and choices on screen, fair dice, games that end, rivals' turns that are fast but visible, a real world map.

**Rules for you.** Do not open any file under /home/user/lab except this one, your own notes and your screenshots. No source code, no docs, no git, no other folder names. Judge only what the screen shows. Do not start other agents. Pick every tap yourself: no scripts or bots that decide for you (you may put a few taps you have already chosen in one shell command).

**Playing.** For each version, in the order you were given, start: `node /home/user/lab/rig.cjs /home/user/lab/blind/<letter> <port> &` in the background, wait until ready, then `curl -s "localhost:<port>/look"`. Commands: `/new` (fresh start), `/pick?name=mode&value=strategy`, `/btn?t=Start%20game`, `/land?n=Ural` (tap a land), `/btn?t=End%20turn`, `/shot` (saves a PNG; Read it, two or three per version). Every reply is what the screen shows. The Menu button holds the rules: read them there, as a player would. Stop your rig, by its process id, before the next version.

Play one full game of each: mode Strategy, the default players, level and length. Aim for about 10 to 12 minutes a version. Play to win, thinking as a careful human would, but at least once per game make the greedy move on purpose and see whether it comes back to bite. If you are knocked out or clearly beaten, stop there and say when.

**Notes.** Write in your notes file as you go: result, rounds, taps, turning points, a choice you had to think about, what confused or bored you, when you knew who would win.

**Scores**, 1 to 10, for each version, right after playing it (you may adjust at the end; say so):
- Planning pays: thinking ahead beat grabbing
- Real choices: more than one sensible move, and it mattered
- Reckless play is punished, sometimes and fairly
- Ending: tension until late, does not drag
- Easy to grasp and few taps
- Feels like Risk
- Play again

**At the end**, in the notes file: the score table, a full ranking with reasons, the best idea in each version, the worst problem in each, any bug seen (with exact taps), and what you would change first in your winner. Also answer: which ONE would James most likely call "strategic", and is there one he would find tedious? Be blunt and honest, including if none beats another by much. Final message: the table, the ranking and the key reasons, under 500 words.
