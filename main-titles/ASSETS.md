# Main titles: assets

## Fonts

All three are loaded from Google Fonts with one `<link>` in `index.html`:
`https://fonts.googleapis.com/css2?family=Anton&family=Archivo:wdth,wght@62..125,400..800&family=DM+Serif+Display:ital@1&display=swap`

| Font | Used for | Licence | Page |
| --- | --- | --- | --- |
| Anton (regular 400) | The display capitals: the title, section titles, worker numbers, counts, scene times | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Anton |
| Archivo (variable, weight 400 to 800, width 62% to 125%; upright only) | All running text, buttons, and the condensed spaced capitals that label everything (width 80%) | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Archivo |
| DM Serif Display (italic 400 only) | The name Vesper, the words "in" and "with" in the billing, quotations in results, the typed job on the call sheet | SIL Open Font License 1.1 | https://fonts.google.com/specimen/DM+Serif+Display |

Checked in Chromium with `document.fonts`: the page loads exactly these three faces, Anton 400, Archivo 400 to 800
(62% to 125% wide) and DM Serif Display italic. The fallbacks in `style.css` are Impact or Arial Narrow for Anton,
Helvetica Neue or Arial for Archivo, and Didot, Bodoni 72 or Georgia for DM Serif Display.

## Artwork

Every shape on the page is original, drawn by hand for this demo as inline SVG (written in `app.js`) or plain CSS:
the cut-paper key, the lease clock wedges, the closed and open eyes, the unplugged lead, the telephone, the alarm
clock, the keyhole, the result sheet, the retry disc and the bar disc, the title disc, the state swatches, and the
hazard stripe behind the unclaimed watch (a small SVG written into `style.css` as a data URI).

There are no images, photographs, icon sets, icon fonts, downloaded artwork, logos or audio files. Nothing on the
page refers to a particular film, studio or character; the agents' names, Vesper and 001 to 007, are Raghav's own.
