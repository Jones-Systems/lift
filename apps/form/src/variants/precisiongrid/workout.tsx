// The Workout tab: ready, a set, a rest, a pause and the finish. It only chooses the page and carries the red between
// them; each page lives in its own file.
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { screenName, type State } from '../session/model';
import { useStage } from '../session/stage';
import { Finish } from './finish';
import type { ScreenProps } from './index';
import { G } from './tokens';
import { ActiveSet } from './workout-active';
import { Paused } from './workout-pause';
import { Ready } from './workout-ready';
import { RedWave } from './workout-red';
import { Rest } from './workout-rest';
import { trackLayout, useTrackRoom } from './workout-track';
import { W } from './workout.tokens';

type Page = 'ready' | 'active' | 'rest' | 'paused' | 'finish';
function pageOf(state: State): Page {
  if (!state.session) return 'ready';
  if (state.session.status === 'complete') return 'finish';
  if (state.overlay?.kind === 'pause') return 'paused';
  return state.session.status === 'resting' ? 'rest' : 'active';
}
const PAGES = { ready: Ready, active: ActiveSet, rest: Rest, paused: Paused, finish: Finish } as const;

export function WorkoutScreen(props: ScreenProps) {
  const { state } = props;
  const page = pageOf(state);
  const Screen = PAGES[page];
  const trail = useRef({ from: page, to: page });
  if (trail.current.to !== page) trail.current = { from: trail.current.to, to: page };
  const before = trail.current.from;
  return (
    <View style={s.fill} accessibilityLabel={screenName(state)}>
      {before === 'active' && page === 'rest' ? <Carry key={state.session?.beat} kind="flood" state={state} /> : null}
      <Screen key={page} {...props} />
      {before === 'rest' && page === 'active' ? <Carry key={state.session?.beat} kind="gather" state={state} /> : null}
    </View>
  );
}

/** The red grows out of the button into a rest, and gathers into the dot on the track when the rest is over. */
function Carry({ kind, state }: { kind: 'flood' | 'gather'; state: State }) {
  const { width, height, top, bottom, compact } = useStage();
  const { gutter, room } = useTrackRoom();
  if (!state.session) return null;
  if (kind === 'flood') return <RedWave kind="flood" dot={W.log} at={{ x: width / 2, y: height - top - bottom - G.m3 - W.log / 2 }} />;
  const layout = trackLayout(state.plan.moves, state.session.spot.move, room, compact);
  const x = gutter + (layout.dots[state.session.spot.move]?.[state.session.spot.set] ?? 0);
  return <RedWave kind="gather" dot={layout.here} at={{ x, y: W.bar + W.track.height / 2 }} />;
}

const s = StyleSheet.create({ fill: { flex: 1 } });
