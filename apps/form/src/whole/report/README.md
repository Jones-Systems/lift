# Reporting a problem: the shared part

Takes a true picture of Form's own screen and works out what someone can point at. No screens and no sending live here.

| File | Job |
| --- | --- |
| `shot.ts` | What a picture is, and `partsAt(shot, x, y)`: the parts under a finger, smallest first |
| `capture.web.ts` | `takePicture('view' or 'page')` copies the live screen and draws the copy, so the app under it is never touched. `paintOver` covers places for good |
| `capture.ts` | Phone builds: says it cannot, until a picture module is added |
| `report.ts` | A report's pages, spots and covers, and `packetOf`: exactly what would be sent. `START_COVERED` holds the two switches for what starts covered: `chat` and `body`. `neverSent` is what nobody can show: passwords, card numbers and someone's own video |
| `chat.ts` | What people have written to each other or to Coach, to find it on any screen |

- The picture is of `form-app` (or `first`). Draw anything about reporting outside it, so it is never in the picture.
- `newPage(shot, screen, title, under, chat)` needs the screen on top and, for a sheet or Coach, the screen that shows behind it.
- A place that shows someone's own video, live, playing or a still, needs `testID="film"` (a `<video>` is found without it). It is always covered.
- Coordinates are the app's own points, from the top of the picture. On a long page, `seen` is the part that was on the screen.
