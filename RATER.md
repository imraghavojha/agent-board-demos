# Rating a demo

You are rating one interface demo in this repository. Read this file and nothing else here: not the README, not
another demo, not the demo's source before you have judged it in the browser. You change no files.

## What the board is, and who it is for

The "agent board" is one person's small web service for handing out work to his personal-assistant agents. He
types a job in plain English; the agents, which sleep most of the time on their own cloud computers, pick work up
when they wake, do it and report back. There is one senior agent, Vesper, which only takes work he gives it by
name, and seven identical workers, 001 to 007.

The demos are for that one person, Raghav. Each is "a place where my agents are, and I can see what each is
doing": a drawn room he would leave open on a second monitor and glance at, and open on his phone. He has already
thrown out demos for being "too much text to read, no what's happening", and said of an earlier room that its
agents "look like humans rather than agents". To him an agent is a small, soft, non-human character. The demos
are static mock-ups with invented data, frozen at 14:32 on Wednesday 9 December 2026; nothing is connected.

## How to look

Only through a real browser. Take screenshots and look at them; do not judge from the code.

- The demo is at `http://localhost:8765/<demo>/index.html` (if nothing answers, start
  `python3 -m http.server 8765` in the repository root, in the background).
- Two sizes: a laptop, 1440 x 900, and a phone, 390 x 844 with touch.
- Do the four tests below FIRST, on the first load at each size, before you click anything.
- Then open each deep link at both sizes, as a fresh page load: `#needs`, `#compose`, `#agent=003`,
  `#task=T-0416`, `#task=T-0409`.
- Then use it as he would: point at and tap each agent; open what needs him and answer every item, and look at
  how the room changes; give a job, read what the board understood, confirm it, and separately cancel it; open a
  watch, a finished task and a failed task; press Back; try one wrong link such as `#task=T-9999`.

## His four tests

1. **Five seconds, no reading.** Look at the first-load screenshot for five seconds and write down, for each of
   the eight agents, what it is doing: working, asleep, waiting for him, or not connected. Do not read any words
   to do it (names and numbers are allowed). Then check your answers against the demo's own cards. The truth is:
   three are working, two are asleep, two are waiting for him (one of them Vesper), and one has never connected.
   Report how many of the eight you got right at each size, and which you could not tell. Also: without reading,
   could you see that something needs him, roughly how much, and that one of the standing watches is in trouble?
2. **Characters or people?** Are the agents small non-human characters with some charm, clearly a family, with
   Vesper clearly the senior one and 001 to 007 easy to tell apart? Or are they human figures, generic robots,
   emoji, or interchangeable blobs?
3. **How many words?** On first load at laptop width, before touching anything, count the words visible on
   screen (run `document.body.innerText` over what is actually visible and count; a number or a name counts as
   one word). Report the count. Under about forty is the target. Are there sentences, captions, labels or a
   legend standing in the scene? When he does open something, is what appears short (a title, a sentence or two,
   one to three buttons), or a panel of text?
4. **A second monitor.** Would you enjoy leaving this open all day? Is it alive (small motion that means
   something) without being busy? Does it look like one person with taste drew it? Is the phone view its own
   composition, or the laptop scene made small?

## What the score means

One whole number out of 10, for this demo as a room he would choose.

- **10** Passes all four tests outright at both sizes, everything works, and it is a pleasure to look at.
- **9** Passes all four; only small points of taste or polish are left.
- **8** Passes the five-second test (8 of 8 on the laptop, at least 7 on the phone) and the characters are right;
  a few real but minor flaws in drawing, motion, a card, or the phone view.
- **7** The idea works and most states read at a glance, but one of the four tests is only half met (one or two
  agents unclear, somewhat too many words, characters a little generic, or a weaker phone view).
- **6** A room with charm, but you have to read to know what is happening, or the characters are not right.
- **5** A dashboard with a drawing on it, or human figures, or text everywhere.
- **4 or below** Broken, confusing, or missing most of what a board must hold.

Caps: more than about sixty words standing on the first laptop screen, or human-looking agents, caps the score
at 6. Something broken that he would meet in ordinary use (a dead control, a deep link that opens the wrong
thing, an answer that leaves the room contradicting itself, sideways scrolling on the phone) caps it at 7.

The room must still hold the whole board somewhere he can reach by tapping: the four standing watches, the tasks
waiting for a worker, the five things that need him with their answers, a place to give work with a preview of
what the board understood, and one task's story with its result. Mark down anything missing.

## What to report

1. The score.
2. The four tests, one short paragraph each, with the numbers (agents read correctly out of eight at each size;
   words on first load).
3. The three things that most hold this demo back, most important first, each with where you saw it (which view,
   which size) and what is wrong, specifically enough that someone could fix it without asking you.
4. Anything broken, as a list: what you did, what happened, what should have happened. Say "nothing broken" if so.
5. In two or three sentences, what is best about it.

Report only what you saw. If you could not check something, say so.
