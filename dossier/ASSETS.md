# Dossier: assets

## Fonts

Both are loaded from Google Fonts with one `<link>` in `index.html`:
`https://fonts.googleapis.com/css2?family=Archivo+Narrow:wght@400;500;600;700&family=Courier+Prime:ital,wght@0,400;0,700;1,400&display=swap`

| Font | Used for | Weights loaded | Licence | Source |
| --- | --- | --- | --- | --- |
| Courier Prime | Typed matter: slips, minutes, reports, the order pad, the day log | 400, 700, 400 italic | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Courier+Prime |
| Archivo Narrow | Printed form labels, tabs, stamps, headings | 400, 500, 600, 700 | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Archivo+Narrow |

If they do not load, these system fonts stand in: Courier New and Courier for Courier Prime, Arial Narrow,
Helvetica Neue and Arial for Archivo Narrow.

## Artwork

All the artwork is original and written by hand for this demo:

- The paper clip, the treasury tag and the drawing of the empty wire tray are inline SVG in `app.js`.
- The rubber stamps, tick boxes, folder tabs, form rules, the wire tray, the minute sheet's margin rule, the
  ruled order pad and the hole punches are CSS.
- The paper grain and the worn ink of the stamps are small SVG noise filters (`feTurbulence`) written inline
  as data URIs in `style.css`.

The demo uses no images, photographs, icon sets or audio, and nothing from any film.
