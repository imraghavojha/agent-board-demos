# Agent board demos

Interface directions for a personal "agent board": a small service where one person hands out work and their
assistant agents (one main agent, Vesper, and seven workers, 001 to 007) pick it up, do it and report back.

**Open them: https://imraghavojha.github.io/agent-board-demos/**

These are static mock-ups for comparing look and feel. They are connected to nothing.

| Folder | Idea |
|---|---|
| [`side-office/`](side-office/) | The side-on office redrawn: the agents as small round creatures, no words on the walls. |
| [`pixel-room/`](pixel-room/) | A small pixel-art office seen from above. |
| [`round-table/`](round-table/) | One table seen from the ceiling, the eight agents around it. |
| [`headquarters/`](headquarters/) | An isometric cutaway building where the room an agent is in says what it is doing. |
| [`field-office/`](field-office/) | The original drawn office, with human figures and labels. |
| [`dossier/`](dossier/) | The paperwork of a sixties intelligence section: case files, standing orders, a tray for signature. |

Four earlier directions (`quiet/`, `main-titles/`, `timetable/`, `briefing/`) were set aside; their folders remain
but are not linked from the index. Each variation has a `sheet.html` showing its eight characters in every state.
[`RATER.md`](RATER.md) is what the independent raters read before scoring a demo.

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
  [side-office](side-office/ASSETS.md), [pixel-room](pixel-room/ASSETS.md), [round-table](round-table/ASSETS.md),
  [headquarters](headquarters/ASSETS.md), [field-office](field-office/ASSETS.md), [dossier](dossier/ASSETS.md).
