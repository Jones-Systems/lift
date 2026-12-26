// The running workout: one header that never leaves (time, pause, the track) and, under it, the set, the rest or the pause.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EXERCISES } from '../core/library';
import { currentItem, elapsedClock, elapsedMs, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Round, Txt, useShell, useShellLook } from './kit';
import { c, hueOf, sp } from './tokens';
import { Track, type Launch } from './Track';
import { WorkoutActive } from './WorkoutActive';
import { Liquid } from './WorkoutLiquid';
import { WorkoutPaused } from './WorkoutPaused';
import { WorkoutRest } from './WorkoutRest';
import { WorkoutSwap } from './WorkoutSwap';

export function WorkoutLive({ app, session }: { app: FormApp; session: Session }) {
  const { top } = useShell();
  const { act, state, now } = app;
  const { large } = useThemeText();
  const { phase } = session;
  const item = currentItem(session);
  const tone = hueOf(item.exerciseId);
  const ink = phase === 'rest' ? c.ink : tone.on;
  const [head, setHead] = useState<number>(top + sp[104]);
  const [swapping, setSwapping] = useState(false);
  const launch = useRef<Launch | null>(null);
  /** Tapped twice in a row, a liquid splash each time. */
  const [stir, setStir] = useState(0);
  useShellLook({ status: ink, nav: false, blob: tone });
  useEffect(() => {
    if (state.launch !== 'swap') return;
    setSwapping(true);
    act({ type: 'view', launch: null });
  }, [state.launch, act]);
  const goTo = (n: number) => {
    const open = session.items[n].sets.findIndex((set) => !set.done);
    act({ type: 'go-to', at: { item: n, set: open < 0 ? session.items[n].sets.length - 1 : open } });
  };
  const time = elapsedClock(elapsedMs(session, now));
  const last = session.last ? session.items[session.last.item] : item;
  return (
    <View style={s.fill}>
      <Liquid session={session} from={hueOf(last.exerciseId)} to={tone} head={head} stir={stir} />
      <View style={[s.head, { paddingTop: top }]} onLayout={(e) => setHead(e.nativeEvent.layout.height)}>
        <View style={s.bar}>
          <Round icon="down" label="Back to Today, workout keeps going" size={sp[48]} fill={c.white} onPress={() => act({ type: 'tab', to: 'today' })} />
          <Txt role="heading" color={ink} align="center" label={`${time} so far`} style={s.time}>{time}</Txt>
          {phase === 'paused' ? <View style={s.gap} /> : <Round icon="pause" label="Pause" size={sp[48]} fill={c.white} onPress={() => act({ type: 'pause', now: Date.now() })} />}
        </View>
        {phase === 'paused' ? null : <Track session={session} ink={ink} from={launch} onItem={goTo} />}
      </View>
      {phase === 'work' ? <WorkoutActive app={app} session={session} launch={launch} onSwap={() => setSwapping(true)} large={large} />
        : phase === 'rest' ? <WorkoutRest app={app} session={session} onStir={() => setStir((n) => n + 1)} />
          : <WorkoutPaused app={app} session={session} onSwap={() => setSwapping(true)} />}
      {swapping ? (
        <WorkoutSwap item={item} onClose={() => setSwapping(false)} onPick={(exerciseId) => {
          act({ type: 'swap-now', exerciseId });
          // The field floods and the new name is read out, so a message over the Log button would only be in the way.
          act({ type: 'dismiss-notice' });
          setSwapping(false);
        }} />
      ) : null}
      <Txt role="body" live style={s.heard}>{phase === 'work' ? `${EXERCISES[item.exerciseId].name}, set ${session.at.set + 1} of ${item.sets.length}` : ''}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  head: { zIndex: 2, paddingHorizontal: sp[14] },
  bar: { flexDirection: 'row', alignItems: 'center', gap: sp[8] },
  time: { flex: 1, fontVariant: ['tabular-nums'] },
  gap: { width: sp[48] },
  /** Spoken only: the same words are on the screen, larger, in more than one place. */
  heard: { position: 'absolute', width: sp[1], height: sp[1], overflow: 'hidden', opacity: 0 },
});
