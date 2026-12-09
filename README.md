# Agent board demos

Six interface directions for a personal "agent board": a small service where one person hands out work and their
assistant agents (one main agent, Vesper, and seven workers, 001 to 007) pick it up, do it and report back.

**Open them: https://imraghavojha.github.io/agent-board-demos/**

These are static mock-ups for comparing look and feel. They are connected to nothing.

| Folder | Idea |
|---|---|
| [`quiet/`](quiet/) | The calm dashboard: one column, one input, no cards. |
| [`field-office/`](field-office/) | A drawn office where the agents sit at their desks; point at one to see what it is doing. |
| [`dossier/`](dossier/) | The paperwork of a sixties intelligence section: case files, standing orders, a tray for signature. |
| [`main-titles/`](main-titles/) | A film title sequence: flat colour, cut paper, the agents as the cast. |
| [`timetable/`](timetable/) | One printed timetable around the clock: what happened above the line, what happens next below. |
| [`briefing/`](briefing/) | The board writes a short letter in plain sentences, and you answer it. |

Every demo shows the same things: the eight agents and what each is doing, the task list, the standing watches,
the "needs me" list, a box for giving work with a preview of what the board understood, and one task in full.

## Run locally

No build step. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Useful deep links inside each demo: `#needs`, `#compose`, `#agent=003`, `#task=T-0416` (a finished task) and
`#task=T-0409` (one that gave up).

## Data

All demos load [`shared/data.js`](shared/data.js). Everything in it is invented: the companies, people, prices
and quotations are fictional, and every domain ends in `.example`. The clock is frozen at 14:32 on 9 December 2026.

## Assets and licences

- **Artwork:** all drawings, shapes and textures are original, written by hand as inline SVG and CSS for this
  repository. There are no photographs, downloaded images, icon sets or audio.
- **Spy theme:** the themed demos evoke the genre in general (sixties graphic design, briefing rooms, paper files).
  They use no film stills, likenesses, studio or franchise marks, music or character names.
- **Fonts:** loaded from Google Fonts, each under the SIL Open Font License 1.1 unless noted. The index page uses
  Newsreader and Hanken Grotesk. Each demo lists its own fonts in its `ASSETS.md`:
  [quiet](quiet/ASSETS.md), [field-office](field-office/ASSETS.md), [dossier](dossier/ASSETS.md),
  [main-titles](main-titles/ASSETS.md), [timetable](timetable/ASSETS.md), [briefing](briefing/ASSETS.md).
