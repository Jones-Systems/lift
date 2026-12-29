import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import type { Session } from '../../contract';
import { usePace, type Stage } from '../app';
import { p } from '../deep';
import { Button, Page, Head, Round, Txt } from '../kit';
import { clock } from '../model';
import { Tap, useBreath } from '../motion';
import { Settling } from '../Settling';
import { useBackStep } from '../web';
import { Clock } from './Clock';
import { TypeNumber, type Field } from './Numbers';
import { NotWorking, Paused, Unwell, type Help } from './Paused';
import { Rest, Swell } from './Rest';
import { LoggedSets, Review } from './Review';
import { CueSheet, SetScreen } from './SetScreen';
import { Track } from './Track';
import { useSession, type Live } from './useSession';

type Panel = Field | Help | 'cue' | 'sets';

/** Time in the workout. While the clock runs, tapping it pauses. */
function Timer({ live }: { live: Live }) {
  const { elapsed, running, pause } = live;
  const [seconds, setSeconds] = useState(elapsed);
  useEffect(() => {
    setSeconds(elapsed());
    if (!running) return;
    const timer = setInterval(() => setSeconds(elapsed()), 1000);
    return () => clearInterval(timer);
  }, [elapsed, running]);
  const time = clock(seconds);
  const figures = <Clock time={time} size={p.type.lead[0]} label={`${time} in this workout`} color={running ? p.theme.ink : p.theme.muted} />;
  if (!running) return <View style={s.timer}>{figures}</View>;
  return (
    <Tap onPress={pause} label="Pause workout" hint={`${time} so far`} testID="workout-pause" style={[s.timer, s.running]}>
      <Icon name="pause" size={18} color={p.theme.ink} />{figures}
    </Tap>
  );
}

function Open({ session }: { session: Session }) {
  const live = useSession(session);
  const window = useWindowDimensions();
  const [view, setView] = useState({ width: Math.min(window.width, 440), height: window.height });
  const short = view.height < 720;
  const { stage } = live;
  // One slow breath for the light, the words and the person between sets.
  const breath = useBreath(stage === 'rest');
  // Sheets open over the whole workout, and close with the part they belong to.
  const [opened, setOpened] = useState<{ panel: Panel; on: Stage } | null>(null);
  const panel = opened?.on === stage ? opened.panel : null;
  const open = (next: Panel) => setOpened({ panel: next, on: stage });
  const close = () => setOpened(null);
  useBackStep(stage === 'review' && live.next ? 1 : 0, live.cancelReview);
  return (
    <View testID="workout" style={s.page} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width && layout.height && (layout.width !== view.width || layout.height !== view.height)) setView({ width: layout.width, height: layout.height });
    }}>
      <Swell on={stage === 'rest'} breath={breath} />
      <View style={s.bar}>
        <View style={s.side}><Round icon="chevron-left" label={stage === 'review' && live.next ? 'Back' : 'Leave for now'} hint={stage === 'review' && live.next ? undefined : 'Your workout stays open'} onPress={stage === 'review' ? live.cancelReview : live.leave} /></View>
        <Timer live={live} />
        <View style={[s.side, s.end]}>
          {stage !== 'review' && <Button kind="plain" compact label="Finish" hint="Look back at your sets before saving" onPress={live.review} testID="workout-finish" style={s.finish} />}
        </View>
      </View>
      <Track plan={live.plan} done={live.entries.length} skipped={live.skipped} width={view.width} short={short} />
      {stage === 'set' && <SetScreen key={live.changing ? `again-${live.changing.at}` : `set-${live.entries.length}`} live={live} view={view} short={short} open={open} />}
      {stage === 'rest' && <Rest key={live.entries.length} live={live} view={view} short={short} breath={breath} />}
      {stage === 'paused' && <Paused live={live} short={short} open={open} />}
      {stage === 'review' && <Review live={live} short={short} pick={() => open('sets')} />}
      {(panel === 'reps' || panel === 'kg') && live.value && (
        <TypeNumber field={panel} value={live.value} unit={live.unit} setUnit={live.setUnit} done={live.update} close={close} />
      )}
      {panel === 'sets' && <LoggedSets live={live} close={close} />}
      {panel === 'cue' && <CueSheet live={live} close={close} />}
      {panel === 'unwell' && <Unwell live={live} close={close} />}
      {panel === 'swap' && <NotWorking live={live} close={close} />}
      <Settling key={[stage, live.changing?.at, live.entries.length, live.undone, panel].join()} />
    </View>
  );
}

/** The open workout. It stays mounted behind the coach, so nothing is lost while someone asks a question. */
export function Workout() {
  const { active, back, go } = usePace();
  if (!active) return null;
  if (!active.plan.moves.length) return (
    <Page>
      <Head back={back} />
      <Txt role="display">{active.plan.name}</Txt>
      <Txt>Nothing is planned right now. The coach can help you find something that feels good.</Txt>
      <Button label="Ask the coach" onPress={() => go('coach', 'workout')} />
    </Page>
  );
  return <Open key={active.id} session={active} />;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: p.space.ml, paddingTop: p.space.s },
  side: { minWidth: p.space.huge * 2 },
  end: { alignItems: 'flex-end' },
  finish: { paddingHorizontal: p.space.s },
  timer: { minHeight: p.size.touch, flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingHorizontal: p.space.ml, borderRadius: p.radius.pill },
  running: { backgroundColor: p.theme.soft },
});
