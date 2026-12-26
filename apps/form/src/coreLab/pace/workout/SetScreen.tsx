import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { usePace } from '../app';
import { Button, Choice, laneOf, p, Sheet, Txt, useLarge } from '../kit';
import { setWords, weightWord, type PaceMove } from '../model';
import { Hop, Tap, useStill } from '../motion';
import { Numbers, TypeNumber, type Field } from './Numbers';
import { Stage } from './Stage';
import { slotsOf, type Live } from './useSession';
import { w } from './workout.tokens';

const cuesOf = (move: PaceMove) => move.cues?.length ? move.cues : [move.cue];

/** Every set of this exercise, side by side along one lane. Finished ones can be opened again. */
function SetChips({ live, move, index, first, at, value }: { live: Live; move: PaceMove; index: number; first: number; at: number; value: { reps: number; kg: number } }) {
  const lane = laneOf(index);
  const still = useStill();
  const scroll = useRef<ScrollView>(null);
  const places = useRef<Record<number, number>>({});
  const { entries, unit } = live;
  const here = at - first;
  useEffect(() => { scroll.current?.scrollTo({ x: Math.max(0, (places.current[here] ?? here * w.chip.wide) - p.space.huge), animated: !still }); }, [here, still]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips} accessibilityLabel={`Sets of ${move.name}`}>
      <View style={[s.chipLane, { backgroundColor: lane.bed }]} />
      {move.targets.map((target, i) => {
        const slot = first + i;
        const logged = slot < entries.length ? entries[slot] : undefined;
        const now = slot === at;
        const shown = now ? value : logged ?? target;
        const past = !!logged && !now;
        const reach = !!logged || slot === entries.length;
        const label = `Set ${i + 1}${logged ? ', done' : now ? ', now' : ', later'}. ${setWords(shown, unit)}`;
        const content = (
          <>
            <View style={s.chipTop}>
              {logged && <Icon name="check" size={15} color={p.theme.ink} />}
              <Txt role="strong" color={now || logged ? p.theme.ink : p.theme.muted}>{`${shown.reps} ${shown.reps === 1 ? 'rep' : 'reps'}`}</Txt>
            </View>
            <Txt role="small" color={now || logged ? p.theme.ink : p.theme.muted} center>{weightWord(shown.kg, unit)}</Txt>
          </>
        );
        const look = [s.chip, { backgroundColor: past ? lane.fill : now ? p.theme.card : lane.bed, borderColor: now ? lane.fill : past ? lane.fill : lane.bed }];
        return (
          <View key={i} style={s.chipHold} onLayout={event => { places.current[i] = event.nativeEvent.layout.x; }}>
            {reach && !now
              ? <Tap label={label} hint={logged ? 'Opens this set so you can change it' : 'Goes back to this set'} onPress={() => logged ? live.open(slot) : live.closeChange()} testID={`set-${i + 1}`} style={look}>{content}</Tap>
              : <View accessible accessibilityLabel={label} style={look}>{content}</View>}
          </View>
        );
      })}
    </ScrollView>
  );
}

function CueSheet({ move, current, choose, close }: { move: PaceMove; current: string; choose(cue: string): void; close(): void }) {
  return (
    <Sheet title="One thing to think about" detail="Pick the reminder that helps you most today." onClose={close} testID="cue-picker">
      <View accessibilityRole="radiogroup" accessibilityLabel={`Reminders for ${move.name}`} style={s.cues}>
        {cuesOf(move).map(cue => <Choice key={cue} label={cue} selected={cue === current} tone={p.color.sun} onPress={() => { choose(cue); close(); }} />)}
      </View>
    </Sheet>
  );
}

/** Doing and logging one set. The athlete, the reminder and the numbers share the screen. */
export function SetScreen({ live, short }: { live: Live; short: boolean }) {
  const app = usePace();
  const large = useLarge();
  const [typing, type] = useState<Field | null>(null);
  const [cues, showCues] = useState(false);
  const { changing, plan, entries, unit } = live;
  const slot = changing ? slotsOf(plan)[changing.at] : live.next;
  const value = changing?.value ?? live.draft;
  if (!slot || !value) return null;
  const { move, index, number, at } = slot;
  const lane = laneOf(index);
  const first = at - (number - 1);
  const cue = app.cues[move.id] ?? move.cue;
  const newest = changing?.at === entries.length - 1;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-set" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
        <View>
          <View style={[s.title, large && s.titleLarge]}>
            <Txt role={short ? 'title' : 'display'}>{move.name}</Txt>
            <Hop beat={number} height={6}><Txt role="lead" color={lane.deep}>{`Set ${number} of ${move.targets.length}`}</Txt></Hop>
          </View>
          <Tap onPress={() => showCues(true)} label={`Reminder. ${cue}`} hint="Choose another reminder" testID="workout-cue" style={s.cue} give={0.985}>
            <Txt style={s.cueText} role={short ? 'detail' : 'body'}>{cue}</Txt>
            {cuesOf(move).length > 1 && <Icon name="chevron-down" size={18} color={lane.deep} />}
          </Tap>
        </View>
        <Stage key={move.id} move={move} index={index} kg={value.kg} done={Math.max(0, Math.min(move.targets.length, entries.length - first))} min={large ? w.stage.minLarge : w.stage.min} />
        <SetChips live={live} move={move} index={index} first={first} at={at} value={value} />
        <Numbers value={value} weighted={move.weighted} unit={unit} lane={lane} short={short} update={live.update} type={type} />
        {!changing && !!live.lastTime && <Txt role="small" color={p.theme.muted} center>{`Last time ${live.lastTime}`}</Txt>}
        {changing && (
          <View style={s.change}>
            <Txt role="detail" color={p.theme.muted} style={s.cueText}>This set is done. Change it if you like.</Txt>
            {newest && <Button kind="plain" label="Take it back" hint="This set will be waiting for you again" onPress={live.undo} testID="set-undo" style={s.snug} />}
          </View>
        )}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        {changing
          ? <Button label={`Keep set ${number} like this`} icon="check" onPress={live.keepChange} testID="set-keep" />
          : <Button label="Log set" text={`Done, that’s set ${number}`} hint={`Logs ${setWords(value, unit)} of ${move.name}`} onPress={live.log} testID="set-done" />}
      </View>
      {typing && <TypeNumber field={typing} value={value} unit={unit} setUnit={live.setUnit} done={live.update} close={() => type(null)} />}
      {cues && <CueSheet move={move} current={cue} choose={picked => app.pickCue(move.id, picked)} close={() => showCues(false)} />}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  body: { flexGrow: 1, paddingHorizontal: p.space.l, gap: p.space.m, paddingBottom: p.space.xs },
  bodyShort: { gap: p.space.s },
  title: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: p.space.s },
  titleLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  cue: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, minHeight: p.size.touch },
  cueText: { flexShrink: 1 },
  chipScroll: { flexGrow: 0, flexShrink: 0, marginHorizontal: -p.space.l },
  chips: { flexGrow: 1, paddingHorizontal: p.space.l, gap: p.space.s },
  chipLane: { position: 'absolute', left: 0, right: 0, top: w.chip.high / 2 - w.chip.line / 2, height: w.chip.line },
  chipHold: { flexGrow: 1, minWidth: w.chip.wide },
  chip: { minHeight: w.chip.high, paddingHorizontal: p.space.m, paddingVertical: p.space.xs, borderRadius: p.radius.xl, borderWidth: p.size.ring + 1, alignItems: 'center', justifyContent: 'center' },
  chipTop: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  cues: { gap: p.space.s },
  change: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  snug: { paddingHorizontal: 0 },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  dockShort: { paddingBottom: p.space.s, paddingTop: p.space.xs },
});
