# Reporting a problem in place

Nobody leaves the screen. Starting a report holds the screen still at its real size, without its color; what someone marks gets its
color back. Everything else is in one tray at the foot. Only with `&report=2` in the address; without it the app is as it was.

| File | Job |
| --- | --- |
| `index.tsx` | Sits around the app (`InPlace`, one line in `Shell.tsx`). Keeps the report, holds the screen, moves between moments |
| `Board.tsx`, `still.ts` | The held screen. A long page scrolls, and the tabs, Coach and the workout strip stay where they stood until its end; then it all moves up, clear of the tray |
| `Tray.tsx`, `panels.tsx` | The tray, and what it holds: pointing, the list of parts, writing, where to go, what goes, closing |
| `Bar.tsx` | While someone looks for the page. The app moves down to make room, so the bar can't cover anything in it |
| `start.tsx` | The ways to begin: Coach, the top of a sheet, the pause sheet, Help. Each draws nothing without `&report=2` |
| `words.ts` | The words, and every line of what would go, made from the packet itself |
| `page.web.ts` | What only a browser needs: focus, `inert`, Escape, the keyboard's room |
| `moments.ts` | `&step=` for each moment: `point marked whole low list where elsewhere find write hurt two check details sent close`. `&mark=<codes>` chooses the parts, `&wrote=<words>` the words |

- The app under a held screen stays mounted and running. It is only out of reach, so a rest or a workout goes on, and the tray says so.
- Started from Coach, Coach closes for the picture unless someone has already talked with it.
- Screens without Coach get the same start in a corner; first launch, and those screens on a short phone, get it on a line of its own.
- Sending is a sample: nothing leaves the phone.
