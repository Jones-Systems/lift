import type { Finished } from '../contract';
import { setsDone, sumUp } from '../data/record';
import { useHost, useNav } from '../nav';

/** Ending a workout early, from the pause or from the coach. What was done is kept, with Undo. */
export function useStop() {
  const nav = useNav();
  const host = useHost();
  const { live } = host;
  const plan = host.workouts.find(w => w.id === live?.workoutId);
  const sets = live ? setsDone(live) : 0;
  const stop = () => {
    if (!live || !plan) { nav.go({ screen: 'today' }); return; }
    if (!sets) { host.setLive(null); nav.go({ screen: 'workout' }); nav.say('Nothing was logged, so nothing is saved'); return; }
    const sum = sumUp(plan, live);
    const undo = host.finish(sum);
    nav.go({ screen: 'history', day: sum.date });
    nav.say(`Saved with ${sets} ${sets === 1 ? 'set' : 'sets'}`, () => { undo(); nav.go({ screen: 'session', id: plan.id }); });
  };
  return { stop, sets, saves: sets ? `Save the ${sets} ${sets === 1 ? 'set' : 'sets'} you did` : 'Nothing is logged yet' };
}
/** Carries on with a workout that stopped early. Another one still open is saved first, and that is said. */
export function useRest() {
  const nav = useNav();
  const host = useHost();
  return (session: Finished) => {
    const { live } = host, other = live && live.workoutId !== session.workoutId && setsDone(live) ? host.workouts.find(w => w.id === live.workoutId) : undefined;
    host.reopen(session.id);
    nav.go({ screen: 'session', id: session.workoutId });
    if (other) nav.say(`What you did of ${other.name} is saved`);
  };
}
