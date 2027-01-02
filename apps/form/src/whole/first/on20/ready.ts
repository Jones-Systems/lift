// Ready-made moments for looking at one screen: `&first=on20&state=<moment>&person=<who>`. `ask-<question>` opens the
// conversation at that question, and `row` names what "About you" opens with.
import { Platform } from 'react-native';
import { answer, begin, type Interruption, type Session } from './coach';
import { PEOPLE, personOf, sayingFor, type Person } from './people';

export type Page = 'welcome' | 'talk' | 'about' | 'review' | 'plan';
export type SheetId = 'allow' | 'pass' | 'health' | 'who' | 'existing';
/** Where a preview begins. The app itself always begins at the welcome. */
export type Begin = Readonly<{ page?: Page; session?: Session; talking?: boolean; sheet?: SheetId; safety?: NonNullable<Interruption>; focus?: string; person: Person | 'nobody' }>;

/** A whole conversation, answered by an invented person, up to a question or to its end. */
export function played(person: Person, until?: string): Session {
  let x = begin(person.name, 'Apple');
  for (let n = 0; !x.done && n < 40 && x.ask.id !== until; n += 1) x = answer(x, sayingFor(person, x.ask.id, x.tries[x.ask.id] ?? 0), 'typed');
  return { ...x, interruption: null, trigger: null };
}
const afterOne = (person: Person): Session => { let x = played(person); while (x.turns.length > 1 && x.past) x = x.past; return x; };

export function beginAt(state: string, name: string | null, row: string | null): Begin {
  const person = name === 'nobody' ? 'nobody' as const : personOf(name) ?? PEOPLE[0], own = person === 'nobody' ? PEOPLE[0] : person;
  if (state.startsWith('ask-')) return { page: 'talk', session: played(own, state.slice(4)), person };
  switch (state) {
    case 'hello': return { page: 'talk', person };
    case 'talking': return { page: 'talk', talking: true, person };
    case 'permission': return { page: 'talk', sheet: 'allow', person };
    case 'heard': return { page: 'talk', session: afterOne(own), person };
    case 'end': return { page: 'talk', session: played(own), person };
    case 'about': return { page: 'about', session: played(own), focus: row ?? undefined, person };
    case 'about-early': return { page: 'about', session: afterOne(own), person };
    case 'review': return { page: 'review', session: played(own), person };
    case 'plan-made': return { page: 'plan', session: played(own), person };
    case 'urgent': return { page: 'talk', session: { ...played(own), trigger: own.id === 'sam' ? 'I get chest pain when I climb the stairs' : null }, safety: 'urgent', person };
    case 'checked': { const x = played(own); return { page: 'talk', session: { ...x, known: { ...x.known, sore: x.known.sore.map((y) => ({ ...y, worse: 'yes' as const })) } }, safety: 'checked', person }; }
    case 'health': return { page: 'talk', session: played(own, 'numbers'), sheet: 'health', person };
    case 'pass': return { page: 'talk', session: played(own, 'health'), sheet: 'pass', person };
    default: return { person };
  }
}
export function asked(): Begin {
  const q = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.search : '');
  return q.get('first') === 'on20' ? beginAt(q.get('state') ?? '', q.get('person'), q.get('row')) : beginAt('', null, null);
}
