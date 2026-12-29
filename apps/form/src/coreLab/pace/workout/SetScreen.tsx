import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { usePace } from '../app';
import { p } from '../deep';
import { Button, Choice, laneFor, Sheet, Txt, useLarge } from '../kit';
import { setWords, weightWord, type PaceMove } from '../model';
import { Tap, useStill } from '../motion';
import { Changed } from './Changed';
import { Numbers, type Field } from './Numbers';
import { Stage } from './Stage';
import type { Live } from './useSession';
import { w } from './workout.tokens';

const cuesOf = (move: PaceMove) => move.cues?.length ? move.cues : [move.cue];

/** Every set of this exercise, side by side. Finished ones can be opened again. */
function SetChips({ live, move, first, at, value }: { live: Live; move: PaceMove; first: number; at: number; value: { reps: number; kg: number } }) {
  const lane = laneFor(move, p.color);
  const still = useStill();
  const large = useLarge();
  const scroll = useRef<ScrollView>(null);
  const places = useRef<Record<number, number>>({});
  const { entries, unit } = live;
  const here = at - first;
  useEffect(() => { scroll.current?.scrollTo({ x: Math.max(0, (places.current[here] ?? here * w.chip.wide) - p.space.huge), animated: !still }); }, [here, still]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips} accessibilityLabel={`Sets of ${move.name}`}>
      {move.targets.map((target, i) => {
        const slot = first + i;
        const logged = slot < entries.length ? entries[slot] : undefined;
        const now = slot === at;
        const shown = now ? value : logged ?? target;
        const past = !!logged && !now;
        const reach = !!logged || slot === entries.length;
        const label = `Set ${i + 1}${logged ? ', done' : now ? ', now' : ', later'}. ${setWords(shown, unit)}`;
        const line = past ? lane.fill : now ? p.theme.ink : w.track.later;
        const content = (
          <>
            <View style={[s.chipLine, { backgroundColor: line }]} />
            <View style={s.chipTop}>
              <Txt role="strong" color={now || logged ? p.theme.ink : p.theme.muted}>{large ? `${shown.reps}` : `${shown.reps} ${shown.reps === 1 ? 'rep' : 'reps'}`}</Txt>
              {logged && <View style={s.keep}><Icon name="check" size={16} color={lane.deep} /></View>}
            </View>
            {/* Without a weight the line under the numbers says so once, instead of every set. */}
            {move.weighted && <Txt role="small" color={now ? p.theme.ink : p.theme.muted}>{weightWord(shown.kg, unit)}</Txt>}
          </>
        );
        return (
          <View key={i} style={[s.chipHold, large && s.chipLarge]} onLayout={event => { places.current[i] = event.nativeEvent.layout.x; }}>
            {reach && !now
              ? <Tap label={label} hint={logged ? 'Opens this set so you can change it' : 'Goes back to this set'} onPress={() => logged ? live.open(slot) : live.closeChange()} testID={`set-${i + 1}`} style={s.chip}>{content}</Tap>
              : <View accessible accessibilityLabel={label} style={s.chip}>{content}</View>}
          </View>
        );
      })}
    </ScrollView>
  );
}

/** The other reminders for this movement. The one that is picked stays under its name. */
export function CueSheet({ live, close }: { live: Live; close(): void }) {
  const app = usePace();
  const { move } = live.shown ?? {};
  if (!move) return null;
  const current = app.cues[move.id] ?? move.cue;
  return (
    <Sheet title="One thing to think about" detail="Pick what helps you today." onClose={close} testID="cue-picker">
      <View accessibilityRole="radiogroup" accessibilityLabel={`Reminders for ${move.name}`} style={s.cues}>
        {cuesOf(move).map(cue => <Choice key={cue} label={cue} selected={cue === current} onPress={() => { app.pickCue(move.id, cue); close(); }} />)}
      </View>
    </Sheet>
  );
}

/** Doing and logging one set. The person, the reminder and the numbers share the screen. */
export function SetScreen({ live, view, short, open }: { live: Live; view: { width: number }; short: boolean; open(panel: Field | 'cue'): void }) {
  const app = usePace();
  const large = useLarge();
  const { changing, entries, unit } = live;
  const { shown: slot, value } = live;
  if (!slot || !value) return null;
  const { move, number, at } = slot;
  const lane = laneFor(move, p.color);
  const first = at - (number - 1);
  const cue = app.cues[move.id] ?? move.cue;
  const newest = changing?.at === entries.length - 1;
  const reminder = (
    <Tap key="cue" onPress={() => open('cue')} label={`Reminder. ${cue}`} hint="Choose another reminder" testID="workout-cue" style={s.cue} give={0.985}>
      <Txt style={s.cueText} role={short || large ? 'detail' : 'body'}>{cue}</Txt>
      {cuesOf(move).length > 1 && <View style={s.keep}><Icon name="chevron-down" size={18} color={p.theme.muted} /></View>}
    </Tap>
  );
  const chips = <SetChips key="chips" live={live} move={move} first={first} at={at} value={value} />;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-set" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
        {!changing && <Changed live={live} brief={large && short} />}
        <View>
          <View style={[s.title, large && s.titleLarge]}>
            <Txt role={large ? 'lead' : short ? 'title' : 'display'}>{move.name}</Txt>
            <Txt role={large ? 'strong' : 'lead'} color={lane.deep}>{`Set ${number} of ${move.targets.length}`}</Txt>
          </View>
          {!large && reminder}
        </View>
        <Stage key={move.id} move={move} kg={value.kg} min={large ? w.stage.minLarge : w.stage.min} />
        {!large && chips}
        <Numbers value={value} weighted={move.weighted} unit={unit} lane={lane} short={short} width={view.width - p.space.l * 2} update={live.update} type={open} />
        {/* Larger text puts the numbers first, so they are in view without scrolling. */}
        {large && [reminder, chips]}
        {!changing && (!!live.lastTime || !move.weighted) && <Txt role="small" color={p.theme.muted} center>{live.lastTime ? `Last time ${live.lastTime}` : 'Bodyweight'}</Txt>}
        {changing && (
          <View style={s.change}>
            <Txt role="detail" color={p.theme.muted} style={s.cueText}>{live.was ? `Changed from ${live.was}.` : `Set ${number} is logged. Change it if you like.`}</Txt>
            {/* Undo takes back the last thing that was done: a changed number first, then logging the newest set. */}
            {(newest || !!live.was) && <Button kind="plain" label="Undo" hint={live.was ? `Puts back ${live.was}` : 'This set will be waiting for you again'} onPress={live.was ? live.undoChange : live.undo} testID="set-undo" style={s.snug} />}
          </View>
        )}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        {changing
          ? <Button label={`Keep set ${number} like this`} text={large ? `Keep set ${number}` : undefined} icon="check" onPress={live.keepChange} testID="set-keep" />
          : <Button label="Log set" text={large ? `Set ${number} done` : `Done, that’s set ${number}`} hint={`Logs ${setWords(value, unit)} of ${move.name}`} onPress={live.log} testID="set-done" />}
      </View>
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
  keep: { flexShrink: 0 },
  chipScroll: { flexGrow: 0, flexShrink: 0, marginHorizontal: -p.space.l },
  chips: { flexGrow: 1, paddingHorizontal: p.space.l, gap: p.space.ml },
  chipHold: { flexGrow: 1, minWidth: w.chip.wide },
  chipLarge: { minWidth: w.chip.wideLarge },
  chip: { minHeight: w.chip.high },
  chipLine: { height: w.chip.line, borderRadius: w.chip.line, marginBottom: p.space.xs },
  chipTop: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  cues: { gap: p.space.s },
  change: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: p.space.m },
  snug: { paddingHorizontal: 0 },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  dockShort: { paddingBottom: p.space.s, paddingTop: p.space.xs },
});
