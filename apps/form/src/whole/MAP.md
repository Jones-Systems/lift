# The whole Form app: what lives where

One app, one sample person, one plan, one history. Every screen below is part of it. Open it at
`?gallery=1&page=app&chrome=0`. Add `&at=<screen>` to start somewhere else with the normal navigation showing.

## Always there
| Piece | Job |
| --- | --- |
| Five tabs: Today, Plan, Progress, People, More | The only way around. They show on every screen except a workout, first launch and full-screen camera steps. |
| Coach button, bottom right | Talk or type on any screen. Coach opens over the screen without dimming it, changes it in view, and offers Undo. It sits at the top during a workout, so the set stays in view. Coach has no tab. Add `&coach=1` to an address to open it, or `&coach=<words>` to say something. |
| Workout under way | While a workout is open, a strip above the tabs brings you back to the same set. |

## The tabs
| Tab | Its one job | Lives here | Not here |
| --- | --- | --- | --- |
| **Today** | What do I do now? The home page. | The week in one row, today's workout listed, Start, a shorter version, your group at a glance with one-tap cheers, one short session, and lower down the week by body part | Editing, charts, settings, reading |
| **Plan** | What is coming, and can I change it? | This week and next, each day's movements with every set, move to another day, swap, add, remove, reorder | Doing a workout, past numbers |
| **Progress** | Is it working? | Weight lifted, sets, minutes and workouts over time, each movement, movement goals and check-ins, alignment over time, body weight, past workouts as logs | Advice, plan changes |
| **People** | Who is with me? | Groups, chat, sharing a workout, a trainer or therapist, safety tools | The AI coach |
| **More** | Everything you need now and then | Movements (the library), Learn, Body and health, Short sessions, Reminders, Membership, Settings, Help | Anything needed every day |

## Full-screen moments
| Moment | Opens from | Leads to |
| --- | --- | --- |
| First launch | The very first open | Today |
| Workout | Start on Today or Plan, or a short session. A short warm-up comes first, except in a short session or for someone who always skips it | Finish |
| Finish | The last set, or stopping early | Today, or the saved workout in Progress |

## Who owns what
Folders are in `areas/`. An owner changes only their folder. Shared files (`core/`, `kit.tsx`, `look.tsx`, `Shell.tsx`)
belong to the app's coordinator.

| Folder | Area | Screens |
| --- | --- | --- |
| `today` | Today, plan and week | `today` `plan` `day` `move-day` `add-move` |
| `workout` | Doing a workout | `workout` `change` `weight` `reps` `seconds` `hands-free` `pause` `cues` `finish` |
| `learn` | Learning a movement, alignment, progress over time | `progress` `history` `session` `trend` `movements-done` `body-weight` `goals` `goal` `check-in` `felt` `alignment` `align-check` `learn` `practice` `article` |
| `body` | Body and health | `body` `sore` `spot` `unwell` `health` `weigh` `reads` `safety` `seen` `limits` `get-help` |
| `people` | Coach and real people | `people` `group` `group-manage` `find-group` `join` `person` `message` `chat-add` `chat-log` `share` `trainer` `about-you` `live-guide` `live-mic` `live-lock` and Coach |
| `snacks` | Short sessions, reminders, home screen | `snacks` `reminders` `home-screen` `week-body` |
| `account` | Membership, settings, permissions, trouble | `more` `account` `membership` `settings` `today-parts` `permissions` `help` `trouble` `waiting` and their sheets |
| `form` | Form review, credits and measurements | `form-reviews` `form-review` `form-judged` `film` `film-first` `credits` `add-credits` `coach-cost` `measurements` |
| `library` | Movements (from `src/movements`) | `library` `movement` and its filter sheets |
| `first` | First launch (one folder per design) | chosen with `&first=<name>` |

## Designed, or holding a place
`core/standIns.ts` lists every screen that is only a stand-in, one line for each area. Everything else is designed. Take a screen off
your line when it is truly finished. Today: designed are Today, the workout, rest, cues and the finish, the movement library, Coach,
everything under People, and More with everything in `account`.

## How an area plugs in
- Export `screens` from `areas/<name>/index.tsx`. Each has a title, a component and a place: `tab`, `page`, `cover` or `sheet`.
- Move with `go(name, params)` and `back()`. Never draw your own tab bar, back button, sheet or coach button.
- Read and change the shared person, week, workout and history with `useForm()`. Use `change(words, update)` for anything
  someone may regret: it shows what changed and offers Undo.
- Keep anything only your area needs in `mine('<name>')`.
- Colors, type and spacing come from `look.tsx`; controls from `kit.tsx`. No colors or font sizes of your own. Exact sizes
  go in your folder's `tokens.ts` (`npm run check:tokens`).
- Pictures of people come from `person.tsx`: `Pic` in rows and corners, one `Person` large on a page.
- What is hard or sore for someone has one home, `core/care.ts`. Before suggesting a movement ask `fits()`, or `answerFor()` for the whole answer. Can’t and “it hurts” are never offered. “I’d rather not” and an old spot are never suggested, but stay theirs to choose. “I can with help” is offered with `helpFor()` said beside it. Words for sore spots come from `soreNames()`. See it with `&hard=floor,balance:help,bend:rather&sore=knee`.
- What someone did is always listed as a log: movement, date, each set with reps and weight (`LastTime`, `SetLines`).

## Parts that cross areas
| Part | Made by | Shown in |
| --- | --- | --- |
| Your group at a glance (`CrewGlance` in `people/Crew.tsx`): who has started, one tap to cheer, or the way to a first group | `people` | Today, People |
| Typing and talking (`Composer`, `Talking`, `Words` in `people/Composer.tsx`): the voice, whether someone is heard, and their words to fix | `people` | Coach, chats, a trainer, first launch |
| What Coach knows about you (`about-you`) | `people` | Coach, and a row in More or Settings |
| Live coaching on the workout screen (`workout/Live.tsx`, `workout/calls.ts`): the coach’s words and the place to talk sit above the log, and holds and slow reps are called out with or without the coach. `hands-free` is its sheet: start, end, how it hears you, what was said | `workout` | The workout |
| Live coaching (`people/live`): `useLiveCoach()` for what it says, whether it can hear and the time left, `callOutAt()` for the seconds left and slow reps, `walkFor()` for a movement in the coach’s own sentences. Written cues are never read aloud | `people` | The workout, a locked phone |
| How a goal feels now: offered when a check-in is due (`workout/CheckInSpot.tsx`, from `learn/data.ts`) | `learn`, `workout` | The first set of a workout, and Change |
| The week by body part: sets done of a gentle goal, tap a part for a quick exercise | `snacks` | Low on Today, its own page |
| Movement goals: everyday things someone wants to do, with a short check-in every few weeks | `learn` | Progress, first launch, an offer at the start of a workout that can be skipped |
| Everything someone should leave alone (`core/care.ts`) | `body` | Every suggestion, swap, goal and short session |
| What a doctor or therapist said to avoid (`toldToAvoid`, `takenOut` in `core/care.ts`): Coach goes through it before the first workout, whichever Start is used. Add `&told=<words>` to an address to see it | `people` | Coach, every Start, every suggestion |
| The line that says there is no internet or a set is not sent yet (`account/Trouble.tsx`) | `account` | The foot of every screen and of a workout, drawn by `Shell.tsx` |
| The reason before the phone asks (`usePermission` in `account/Permissions.tsx`) | `account` | Where the camera, microphone, Apple Health or notifications are first needed |
| Parts someone turned off (`prefs.hide`, read with `shows`) | `account` | Today and the workout |
| Every way to sign in (`src/whole/SignIn.tsx`, from `src/sign-in`) | shared | First launch, signed out, getting back in, settings. No screen draws its own button. See each moment at `&at=sign-in-set&state=…` |
| Filming a set (`form/InWorkout.tsx`): Film beside Log set, the camera in the middle of the workout screen, a card during the rest, and what to try above the next set’s cues. Filming never uses a credit and never holds up a set | `form` | The workout, the finish, a past workout |
| The ways to a form review: a set under way, the rest, the finish, a past workout, a movement’s page, Progress, Learn, and asking Coach to check your form. They all open the same screen | `form` | `workout`, `learn`, `library`, `people` |
| Credits (`form/keep.ts`, `form/Credits.tsx`): one form review or 5 minutes of talking is one credit, and the cost is said before anything starts. All amounts are samples | `form` | The workout, form review, membership, More |
| Cues beside the small person (`workout/Stage.tsx`) | `workout` | Workout, and a movement's page reads the same cues |

Made by one area, shown in another: the maker exports a component; the other area only places it.

## Decisions
- Coach is a button, not a tab, so it is on every screen.
- Workout is not a tab. Today lists the workout; Start goes straight into it.
- Exercises use pounds unless someone changes it. Body weight and timed sets never show "0 lb".
- One calm grey-green stage is the only full-screen color: Today's top, the workout and the finish.
- One accent: green. Amber is only for "take care" and red only for "stop".
- The person is the library's 3D person everywhere, in small pictures too.
