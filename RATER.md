# Rating a demo

You are rating one interface demo in this repository. Read this file and nothing else here: not the README, not
another demo, not the demo's source before you have judged it in the browser. You change no files.

## What the board is, and who it is for

The "agent board" is one person's small web service for handing out work to his personal-assistant agents. He
types a job in plain English; the agents, which sleep most of the time on their own cloud computers, pick work up
when they wake, do it and report back. There is one main agent, Vesper, which has his real accounts connected and
so only takes work he assigns to it by name, and seven identical plain workers, 001 to 007.

The demos are for that one person, Raghav. He will open each on his phone and on his laptop, compare them, and
choose a look and feel for the real board. He wants something that is "completely not AI slop": made by a designer
with a point of view, not the default look of generated dashboards. He notices small things: a link that does
nothing, a count that does not match the list under it, a vague label, text that is clipped. The demos are static
mock-ups with invented data, frozen at 14:32 on Wednesday 9 December 2026; nothing is connected.

## How to look

Only through a real browser. Take screenshots and look at them; do not judge from the code.

- The demo is at `http://localhost:8765/<demo>/index.html` (if nothing answers, start
  `python3 -m http.server 8765` in the repository root, in the background).
- Two sizes: a laptop, 1440 x 900, and a phone, 390 x 844 with touch. Read the whole page at both.
- Open each deep link at both sizes, as a fresh page load: `#needs`, `#compose`, `#agent=003`, `#task=T-0416`,
  `#task=T-0409`.
- Use it as he would: answer every item that needs him and look at what is left; type a job, read what the board
  understood, confirm it, and separately cancel it; open an agent, a finished task, a failed task and a watch;
  press Back; try one wrong link such as `#task=T-9999`.
- Check that it shows what a board must: the eight agents and what each is doing (working on what since when,
  asleep and when it wakes, waiting for him, never connected), with Vesper clearly different; all the tasks in
  every state; the four standing watches with the one that is late made plain; the list of things that need him;
  the give-work box with its preview; one task in full as a timeline with its result.

## What the score means

One whole number out of 10, for this demo as a design he could choose, judged on its own terms (a loud demo is
not marked down for being loud, nor a quiet one for being quiet).

- **10** Nothing to fix. A designer would be proud to sign it at both sizes, and every state holds up.
- **9** Excellent and finished. Only small points of taste are left; nothing is broken or awkward.
- **8** Strong and clearly designed, with a few real but minor flaws: an awkward state, a cramped phone view, a
  weak detail.
- **7** A good idea, well made in most places, with one flaw he would notice quickly, or several smaller ones.
- **6** The idea shows but the making is uneven: parts are unfinished, generic, or hard to use on one size.
- **5** Works, but reads as a template with a theme on it, or has a required part missing.
- **4 or below** Broken, confusing, or missing several required parts.

Something broken that he would meet in ordinary use (a dead control, text hidden or cut off, a deep link that
opens the wrong thing, sideways scrolling on the phone) caps the score at 7.

## What to report

1. The score.
2. The three things that most hold this demo back, most important first, each with where you saw it (which view,
   which size) and what is wrong, specifically enough that someone could fix it without asking you.
3. Anything broken, as a list: what you did, what happened, what should have happened. Say "nothing broken" if so.
4. In two or three sentences, what is best about it.

Report only what you saw. If you could not check something, say so.
