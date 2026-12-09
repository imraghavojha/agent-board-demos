# Pixel room: assets

## Artwork
All artwork in this folder is original, drawn for this repository in code: every character, desk, dial, parcel,
tray, bell, door, plant and floor tile is drawn pixel by pixel by `sprites.js` onto small canvases that the page
scales up with `image-rendering: pixelated`. No image files, tiles, icons or emoji are used, and nothing is traced
or copied from another work or from any existing game. The agents are an original family of round, soft creatures
(one body plan; Vesper in a dark suit and tie, 001 to 007 in numbered jerseys, each with its own colour and prop).

## Palette (20 colours)
| Name | Hex | Used for |
| --- | --- | --- |
| ink | `#3b2c35` | outlines, eyes, z marks, text |
| cream | `#f6ead0` | the creatures, paper, cards |
| creamS | `#dcc8a4` | cream in shadow, keyboards, monitor casings |
| cheek | `#eb9a8c` | cheeks |
| suit | `#2d2a36` | Vesper's suit, dark screens, page background |
| wine | `#8b3a4a` | Vesper's tie, chair and rug; scarves, bow, cap |
| floor | `#cfab82` | floorboards, wood highlights |
| floorD | `#bb966c` | floorboard joints |
| wood | `#a2724b` | desk tops, drawers, door |
| woodD | `#73503a` | desk fronts, chairs, cabinet |
| wall | `#5d7266` | back wall |
| wallD | `#4c5f55` | wall panelling |
| red | `#d9443a` | the waiting "!", the overdue watch, the tray's count |
| teal | `#2f8b84` | 001 |
| mustard | `#c7952f` | 002, brass (bell, lamp) |
| coral | `#d9644d` | 003, flower pots |
| sky | `#4f8dc5` | 004 |
| lilac | `#8e74ba` | 005 |
| leaf | `#5e9346` | 006, healthy lamps, working screens, plants |

The twentieth is grey `#7d7874`: 007, and the dimmed screen dot. Sleeping desks are shown by laying `suit` at 34 %
over the desk and chair; that is the only blended colour.

## Fonts
| Font | Use | Licence | URL |
| --- | --- | --- | --- |
| Silkscreen (Jason Kottke) | names on the desks, card titles, small labels | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Silkscreen |
| Inter (Rasmus Andersson) | sentences and buttons in the cards | SIL Open Font License 1.1 | https://fonts.google.com/specimen/Inter |

## Data
Everything shown comes from `../shared/data.js` (fictional, on `.example` domains).
