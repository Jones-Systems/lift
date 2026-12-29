# Free, trial and member, day to day: ten takes

What happens around the paywall: someone uses Form free, tries membership, joins, has a payment problem, pauses,
leaves, comes back, or gets it as a gift. In every take they can see where they stand, what is theirs to keep and
what one tap does. This is a web set, shown through the gallery at `?gallery=1&page=set-mlv&chrome=0&v=1` to `v=10`.

## The ten ideas

1. Standard. The app is free and Coach is the membership, so everything about membership is settled in the conversation with Coach.
2. Standard. Today is always free and membership opens the days ahead; trial days and payments are days in your own calendar.
3. Standard. One program on the go is free for good; membership is more places on the go, like a library card.
4. Standard. Everything is there for everyone, three helpers a month; the one you're in the middle of always finishes first.
5. Refined. Form writes letters: one a month free, one a week for members, and every change is agreed by letter.
6. Refined. You write your own list of what helps you; the first is free and the price follows the length of the list.
7. Refined. A year at a time that never renews by itself, with an honest account of whether it was worth it.
8. Clinical. Coaching goes on for a training block and off between; you plan the on and off months of your year.
9. Clinical. A status board: every part of Form has a state and an end date, and a payment problem is one entry in its log.
10. Clinical. One switch shows your own app with and without membership, before you join and before you leave.

## Patterns learned from elsewhere

- 1: the info page behind a contact in a messaging app. 2: a calendar, where a payment is an appointment you can take off.
- 3: a public library card and its places. 4: a phone plan that lends you from next month.
- 5: a private bank's correspondence, and a contract with the changeable words underlined. 6: a menu à la carte.
- 7: an annual report. 8: a season pass. 9: a service status page. 10: before and after in a photo editor.

## Behaviors nobody asked for

- Leaving Coach comes with a handover note to train on with (1).
- A change for a day that isn't open yet is kept and made that morning (2).
- You can borrow one helper from next month (4).
- Form says so when the year wasn't worth paying for again (7).
- A block you started always finishes, even after coaching goes off (8).
- You can walk through your app as it will be without membership before you decide to leave (10).

## The same in all ten

- History, logged sets, how to do a movement and when to stop are free in every take. Nothing is deleted when someone leaves.
- Every price is a placeholder and says so. No countdowns, savings claims or second attempts to keep someone.
- A reminder comes three days before the first charge; in 6 and 7 there is no charge at all without a separate yes. After a failed payment everything stays on for 16 days.
- Paying, stopping and changing a card happen on Apple's page. A plain stand-in marks where it opens.
- "Finish for today" goes to the next day that matters, so the whole relationship can be walked by tapping.
- `&state=` opens a moment: free, limit, trial, reminder, membership, problem, leaving, left, back and, in 3, 5 and 9, gift.

## Assumptions to check before building

- Letters, gifts, blocks and lists need matching App Store products. The trial without payment details
  (6 and 7) is Form's own; it ends in nothing unless the person agrees to pay.
- The 16 days after a failed payment are one of Apple's grace period lengths; the length is a choice in App Store Connect.
- Stopping has to happen on Apple's page, so "off" in take 8 is a reminder and a link, not something Form can do alone.
