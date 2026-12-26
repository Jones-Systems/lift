// The Workout tab: what is in it before you start, the workout itself, and the celebration. One field of colour lies under
// all of it, so starting, changing movement and finishing are each a flood from the finger.
import { StyleSheet } from 'react-native';
import { currentItem } from '../core/model';
import type { FormApp } from '../core/useFormApp';
import { Flood } from './kit';
import { c, hueOf } from './tokens';
import { WorkoutFinish } from './WorkoutFinish';
import { WorkoutLive } from './WorkoutLive';
import { WorkoutReady } from './WorkoutReady';

export function Workout({ app }: { app: FormApp }) {
  const { session } = app.state;
  const live = session && session.phase !== 'finished' ? session : null;
  // Resting shows the pale side of the movement just done; its full colour is the liquid on top.
  const rested = live?.phase === 'rest' ? live.items[(live.last ?? live.at).item] : null;
  const field = rested ? hueOf(rested.exerciseId).wash : live ? hueOf(currentItem(live).exerciseId).base : c.paper;
  return (
    <Flood color={field} style={s.fill}>
      {live ? <WorkoutLive app={app} session={live} /> : session ? <WorkoutFinish app={app} session={session} /> : <WorkoutReady app={app} />}
    </Flood>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
