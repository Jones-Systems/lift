// What Coach understands here: everything the shared app's Coach does, and who in your group is training.
import { answer as shared, type Answer, type Where } from '../../whole/areas/people/coachTalk';
import type { Facts } from '../../whole/core/types';
import { withHelp } from '../shared/care';
import { together, type Pal } from './people';

const WARNING = /pain|hurt|faint|dizz|breath|numb|sharp/i, WHO = /\bwho\b.*\b(train|work|here|now|today|group)|anyone (else )?(training|working)|is (my )?group training/i;
export function answer(f: Facts, said: string, pals: readonly Pal[], at?: Where, notes?: readonly string[]): Answer {
  const safe = shared(f, said, at, notes);
  if (WHO.test(said) && !WARNING.test(said) && !safe.stop) {
    const on = pals.filter((p) => p.today === 'doing').map((p) => p.name), done = pals.filter((p) => p.today === 'done').map((p) => p.name);
    return { text: [on.length ? `${together(on)} ${on.length > 1 ? 'are' : 'is'} training now.` : pals.length ? 'Nobody is training right now, as far as they let you see.' : 'You are not in a group yet.', done.length ? `${together(done)} ${done.length > 1 ? 'have' : 'has'} done today's.` : ''].filter(Boolean).join(' '), links: [{ label: pals.length ? 'See your group' : 'Start or join a group', to: [pals.length ? 'people' : 'find-group'] }] };
  }
  return withHelp(said, safe);
}
