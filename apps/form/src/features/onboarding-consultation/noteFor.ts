// The trainer's note at the foot of every question: why it is asked, then what was understood from the answer.
import type { Flow } from './flow';
import {
  AGES, buildSession, careNote, count, easedNote, EXPERIENCES, gearPhrase, LIFTS, listOf, MISSED, soreNouns, weekNote, WANTS,
} from './model';
import type { SourceId } from './sources';

export type NoteSpec = { kicker: string; note: string; why?: string; source?: SourceId | null; use?: string; /** Shows the way to urgent care beside the note. */ urgent?: boolean };
const ask = (note: string): NoteSpec => ({ kicker: 'Why we ask', note });
const got = (note: string, why?: string, source?: SourceId | null, use?: string): NoteSpec => ({ kicker: 'Understood', note, why, source, use });
/** The same, when the note is something Form will do. */
const will = (...of: Parameters<typeof got>): NoteSpec => ({ ...got(...of), kicker: 'What we’ll do' });

export function noteFor({ a, screen }: Flow): NoteSpec {
  switch (screen) {
    case 'reading': return a.easier ? got('Larger, bolder and higher in contrast. It stays this way until you change it in the meeting notes.') : ask('Reading shouldn’t be part of the effort.');
    case 'want': {
      const x = WANTS.find((w) => w.id === a.want);
      return x ? got(x.note, x.why, x.source, 'It decides what comes first in each session, and what joins when there’s time.') : ask('Everything after this follows from it: which movements come first, and how we’ll judge progress.');
    }
    case 'experience': {
      const x = EXPERIENCES.find((e) => e.id === a.experience);
      return x ? will(x.note, x.why, x.source, 'It sets how many sets you begin with and how light the first weights are.') : ask('It sets how many sets you start with, and how light.');
    }
    case 'place': {
      if (!a.place) return ask('We only plan what you can actually do where you are.');
      if (!a.gear.length) return ask('Choose what’s there, and your first session appears above.');
      return got(`${gearPhrase(a).replace(/^./, (x) => x.toUpperCase())}. The session above changes as you choose.`, a.gear.includes('none') ? 'Without equipment, pulling is the hardest thing to train. A band would be the most useful first addition.' : undefined);
    }
    case 'lift': {
      const x = LIFTS.find((l) => l.id === a.lift);
      if (!x) return ask('This is used once: to choose the first weights in your plan. We don’t need your own weight for that.');
      const rows = [...buildSession('A', a).rows, ...buildSession('B', a).rows].filter((r) => r.sets[0].weight !== null && r.move.tool === 'dumbbells').slice(0, 2);
      const text = rows.map((r) => `${r.move.name.toLowerCase()} at ${r.sets[0].weight} ${a.unit} each hand`);
      return will(rows.length ? `We’ll begin with ${listOf(text)}.` : 'We’ll begin with the lightest setting and go from there.', 'That should feel easy. How we get from one to the other is our own judgment, and you can change any weight.');
    }
    case 'week': {
      const x = weekNote(a);
      return a.days.length ? got(x.note, x.why, x.source, 'It is why every session covers legs, back and chest, however few days you choose.') : ask(x.note);
    }
    case 'missed': {
      const x = MISSED.find((m) => m.id === a.missed);
      return x ? will(x.id === 'ease' ? easedNote(a) : x.note, x.why, x.source, 'A gap never resets your plan or your history.') : ask('It will happen, and it’s fine. We’d rather agree on it now than have you feel behind later.');
    }
    case 'careful': return a.areas.length || a.areasDone === 'none' ? will(careNote(a)) : ask('It changes which movements we choose. This isn’t a diagnosis.');
    case 'careful-check': {
      if (a.worsening === 'no') return will(`${soreNouns(a) ? `We’ll work around your ${soreNouns(a)}` : 'We’ll keep a hand on something steady'} and keep every movement in a range you control.`);
      if (a.worsening === 'yes' || a.worsening === 'unsure') return got('Then it’s worth having it looked at first. We’ll explain on the next page.');
      return ask(soreNouns(a) ? 'New, severe or worsening pain should be seen by a clinician before you train it.' : 'A new change in balance should be seen by a clinician before you train.');
    }
    case 'health': {
      if (a.health === 'yes') return { ...will('Please speak with your doctor before the first session. If you have chest pain or severe breathlessness now, get help now.', undefined, 'check'), urgent: true };
      if (a.health === 'no') return will('We’ll start gently all the same.', 'Sports-medicine guidance lets many people without symptoms start gently, though about half of adults over 40 are advised to check first.', 'check');
      return ask('With any of these, a doctor should have a say before you start. The answer isn’t shared.');
    }
    case 'age': {
      const x = AGES.find((g) => g.id === a.age);
      return x ? (x.id === '65s' || x.id === '75s' ? will : got)(x.note, undefined, x.source) : ask('It decides two things: whether we add balance work, and how long you warm up. We don’t ask your height or weight, because nothing in the plan uses them.');
    }
    default: return ask(`${count(1)} question at a time.`);
  }
}
