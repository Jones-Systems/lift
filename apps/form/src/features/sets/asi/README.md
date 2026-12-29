# ASI: sign in, getting back in, and using Form before signing in

Ten takes on one feature, on web. Open one at `?gallery=1&page=set-asi&chrome=0&v=1` to `v=10`. Add `&state=<name>` for a main
state; the names are listed per version in `model.ts`.

| Version | The idea in one line | Where people meet it |
| --- | --- | --- |
| 1 Standard | There is no sign-in screen. The first finished set asks “Keep this?” | First open, then once more after six workouts |
| 2 Standard | Form never asks. This phone and a new phone stand side by side, and you tap what comes along | One line in Settings |
| 3 Standard | One box takes an email or a number and works out the rest | At the bottom of Today, from the first open |
| 4 Standard | The finished workout is emailed to you, and any of those emails is the way back in | The end of a workout |
| 5 Refined | Getting back in starts from what the person still has, one way at a time | First open, “Yes, let me back in” |
| 6 Refined | The old phone lets the new one in with three matching words. No account | A new phone |
| 7 Refined | A ticket instead of an account: one word and eight numbers | Today, once there is something to keep |
| 8 Clinical | Practise losing your phone and see which ways in are left | Settings, and a check every few months |
| 9 Clinical | Two sets of training are compared, joined, and can be taken apart | Signing in after training as a guest |
| 10 Clinical | The phone remembers who trains on it and how each person got in | The front door of a shared phone |

Patterns learned from elsewhere: a phone’s backup settings (2), a browser’s address bar (3), a shop’s emailed receipt (4), a
lost-luggage desk (5), signing in on a television (6), a coat check (7), a fire drill (8), bank reconciliation (9) and choosing
who you are on a shared computer (10).

Useful things nobody asked for: what a new phone would show today (2), what should happen to the old phone (6), practising a
lost phone, and asking whether a number is still yours while you can still change it (8), catching an empty account before it
becomes a second one (5 and 9), and copying the last sets before signing out (10).

## Rules every version keeps

- Everything that needs no account works without one, and the guest state says plainly that training is on this phone only.
- The guest state can remove everything on this phone. An account can be deleted in the app (2 and 3), and so can a ticket (7).
- Wherever someone signs in, Apple and Google are offered together, at the same size. One alone is only ever a hint about
  which was used before, or the one still to add.
- Before a code is entered, the words are the same whether or not an address has an account.
- Codes and buttons are described by what they do. No version makes a claim about how safe something is.

## What would need building

The app is invite-only and has no guest mode. All ten need: training kept on the phone without a session, moving it into an
account once, and open sign-up. Beyond that:

- 1, 3, 9 and 10: joining guest training with an account, including the same workout in both places, and taking it apart.
- 2: choosing which kinds of data are copied, and an account that keeps some of them on the phone only.
- 3: one sign-in that takes an email or a number and starts or continues an account with the same code.
- 4: workout emails, a sign-in link in each, and an old link that sends a fresh one to the same address.
- 5: letting a new phone in from an old one, a reminder of which way was used, and a person who can help.
- 6: sending training from phone to phone.
- 7: an account with no name or address behind it, replacing a ticket, and tearing one up.
- 8: a list of someone’s ways in, and changing a number while signed in.
- 10: several people on one phone, each kept apart.

A forgotten-password screen, changing email and changing password already exist on the main line. These takes sit in front of
them: a code gets the person in first, and a new password can wait.

## Files

`model.ts` holds the sample data and every rule (codes, addresses, tickets, joining, which ways still work). `kit.tsx` holds the
shared parts, `look.ts` the three styles, `home.tsx` the rest of the app around a take, and `v1.tsx` to `v10.tsx` one take each.
Version 1 shows the shared 3D person, on web only. Apple’s and Google’s own sheets are stand-ins.
