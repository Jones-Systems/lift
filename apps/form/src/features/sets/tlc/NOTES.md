# Talk with the coach live during a workout: ten takes

Hands are busy, the phone is on the floor or a bench, and someone wants to ask, tell or be told something without stopping.
A web set, delivered through the design gallery: `?gallery=1&page=set-tlc&chrome=0&v=1` to `v=10`, with `&state=<name>`.

## The ten ideas

| | Style | Idea | Who speaks first | Microphone is on |
| --- | --- | --- | --- | --- |
| 1 | Standard | The whole upper half is one button: hold it, talk, let go | You | Only while held, or until touched again |
| 2 | Standard | The rest is the conversation; the line closes with every set | Either | From logging a set to starting the next |
| 3 | Standard | Coach asks one short thing when a set is logged | Coach | Eight seconds after a question |
| 4 | Standard | Touch the place on the body you mean; answers are silent | You | Never: there is none |
| 5 | Refined | Agree up to three things before the start; Coach says those at their moment and nothing else | You | Only before the first set |
| 6 | Refined | The person moves to four short stops you hear in headphones; press to ask at a stop | Coach | From a press to the end of the question |
| 7 | Refined | Six words on the page are all Coach hears, and each is a button | You | While the words are on the page |
| 8 | Clinical | A number is said, read back on the set itself, then written | You | From Report to the end of the sentence |
| 9 | Clinical | Coach keeps the count and you call changes over it | Coach | While it counts |
| 10 | Clinical | One line open for the whole workout writes itself down | You | The whole workout, with one touch to mute |

## Patterns learned from elsewhere

1: walkie-talkies. 5: the prompter in a theatre. 6: museum audio guides. 7: "say what you see" in car voice control.
8: the cockpit read-back. 9: a rowing cox. 10: meeting transcripts.

## Useful behavior beyond the request

- Talking over Coach marks where it stopped, and "Say the rest" picks up there (all).
- After two unanswered questions Coach offers to ask less (3).
- Words picked up from someone else can be left out, and are not kept (10).
- A weight for the last set can be said before the first one, and Coach brings it up when that set comes (5).
- A fourth reminder is not taken on until one of the three goes (5).
- A question becomes part of the guide the next time (6). A word nobody uses is offered for a swap (7).
- The pace asked for is remembered (9). Sound stops by itself when headphones come off (6).

## Rules every take follows

- The microphone sign is large and in words while it is on, on a calm light tone, and small when it is off.
- Reps, weight and log stay in one place through every state. What Coach writes shows there, with Undo beside it.
- Coach says it cannot see the person when that matters, and that it is software.
- Chest pain and dizziness lead to "Stop. Sit down." and emergency services; a sharp pain or a bad joint leads to leaving the
  movement out and seeing someone. "That's not what I said" is there for a misheard warning.
- Two takes (2 and 10) show the first microphone question and the first question that would leave the phone. A no keeps the
  workout, the counting, the numbers and the movement answers.

## What is simulated

- Speech. Tapped sample lines stand in for a voice. No page asks for a microphone.
- Coach. Its answers are written in `model.ts`; nothing is sent anywhere. What the consent screen says would be sent has to match
  the real service before it ships.
- Coach's voice is off until the speaker button is touched; then the browser's own voice reads the answers.
- Headphone presses, the phone's permission question and the emergency call. The call button says that nothing was called.
- The live 3D person in takes 4 and 6 is web only. Without WebGL, and on iPhone, take 4 lists the places on the body and take 6
  shows the words of each stop alone. The person moves with empty hands; the weights are not drawn.
