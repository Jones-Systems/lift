# Notifications you control: ten takes (SNT)

Design exploration. Nothing here is wired into the app, and nothing is sent or scheduled. All workouts, times and history are
invented sample data.

Open `?gallery=1&page=set-snt&chrome=0&v=1` to `v=10`. Add `&state=<name>` for a named moment; the names are listed in
`SetSntGallery.tsx`.

## Where the patterns come from

| | Take | Pattern, and where it is good |
| --- | --- | --- |
| 1 | Set on the workout itself | An alert belongs to its event: calendars |
| 2 | One volume, Quiet to More | A single volume control |
| 3 | One sentence, after coffee | Tie a new thing to an old habit; fill-in sentences |
| 4 | One daily note | The morning briefing |
| 5 | Agreed with Coach | A short talk that ends in a written agreement |
| 6 | Notes to yourself | Letters to a future self |
| 7 | Which would you rather get? | "Better one, or two?" at the optician |
| 8 | The record is the control | Bank statements, and mail that says why you got it |
| 9 | A map of your week | Heating schedules |
| 10 | A weekly limit, in order | A household budget |

## How each one answers the hard questions

| | When nobody answers | Ceiling a week |
| --- | --- | --- |
| 1 | It ends with the day. Nothing follows | One for each workout |
| 2 | The volume drops a step after three | 0, 3 or 7 |
| 3 | It asks once, in the app, whether the moment is wrong | One for each chosen day |
| 4 | It comes on workout days only, then stops | One a day |
| 5 | Quiet for that week, or Coach asks once in the app | What was agreed |
| 6 | The note rests and comes back to its writer | One a day |
| 7 | The person picks: go quiet, or one question on Today | Three |
| 8 | That kind pauses itself, and the record says so | Three |
| 9 | That day ends itself after two; the others stay | The bars on the map |
| 10 | The limit drops by one after three | The person sets it, 0 to 8 |

Suggested times are the middle of when someone really started, less half an hour. One late evening does not move them.

## Added, and not asked for

- 1: if the phone says no, the workout can go in the calendar, which has its own alert.
- 3: the reminder retires after eight workouts begun without it.
- 6: a word about the body or health is noticed while typing, and that note arrives covered.
- 8: "Why did I get this?" is on the lock screen, and what was held back is listed beside what was sent.

## Rules shared by all ten

- The phone's own question comes only after someone has read the exact words and pressed a button. After a no, Form does not ask again.
- Lock screen words never mention a body, pain, health or the workout's name.
- Messages from people have their own switch and are never counted with reminders.
- "Start" on the lock screen opens the workout, which then waits for Start.
- Movement snacks have one line and are not designed here.

The refined look uses Newsreader (SIL Open Font License, in `newsreader-OFL.txt`), cut to one weight.
