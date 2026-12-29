// Doing a set: the two-sided panel, one line of news, the sets, the numbers and the log button. Nothing below the panel
// ever changes place, whichever side is up and whether you are resting, changing a set or done.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { EXERCISES, exerciseAt, nextUp, setNow, short, sideOf, type Action, type Entry, type State } from './model';
import { Panel } from './Panel';
import { s } from './styles.tokens';
import { c, font, size } from './tokens';
import { Icon, Main, Round, T, useRoom, useType, Words } from './ui';

export const clock = (ms: number): string => { const left = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; };

export function SetScreen({ st, act, now }: { st: State; act: (a: Action) => void; now: number }) {
  const { scale } = useRoom(), exercise = exerciseAt(st.at), sets = st.sets[st.at], current = setNow(st), done = current < 0, editing = st.editing, following = nextUp(st);
  const left = st.restUntil === null ? 0 : st.restUntil - now, resting = left > 0, target = editing ?? (done ? sets.length - 1 : current);
  const turned = useCallback((side: 'move' | 'cues') => act({ type: 'turn', side }), [act]);
  return (
    <>
      <View style={s.header}>
        <View style={s.fill}>
          <T role="title" face="title" accessibilityRole="header" testID="wk2-name">{exercise.name}</T>
        </View>
        <T color={c.soft} accessibilityLabel={`Exercise ${st.at + 1} of ${EXERCISES.length}`}>{`${st.at + 1} of ${EXERCISES.length}`}</T>
        <Round icon="list" label="Whole workout" testID="wk2-list" onPress={() => act({ type: 'list' })} />
      </View>
      <Panel key={exercise.id} exercise={exercise} side={sideOf(st)} onTurn={turned} cue={target % exercise.cues.length} set={target + 1} resting={resting}
        note={st.kept.includes(exercise.id) && target === 0 ? 'You left this on the cues last time' : undefined} />
      <View style={s.status} testID="wk2-status">
        {editing !== null ? (
          <><T face="strong">{scale > 1 ? `Set ${editing + 1}` : `Changing set ${editing + 1}`}</T>
            <View style={s.row}><Words testID="wk2-clear" onPress={() => act({ type: 'clear' })} color={c.soft}>Not done</Words><Words testID="wk2-keep" style={s.wordsEnd} onPress={() => act({ type: 'leave-edit' })}>Cancel</Words></View></>
        ) : done ? (
          <><T style={s.shrink}>{resting ? `All ${sets.length} sets done. Rest ${clock(left)}` : `All ${sets.length} sets done`}</T><Words testID="wk2-add" style={s.wordsEnd} onPress={() => act({ type: 'add' })}>Add a set</Words></>
        ) : resting ? (
          <><T role="lead" face="strong" accessibilityLabel={`Rest, ${Math.ceil(left / 1000)} seconds left`} testID="wk2-rest">{`Rest ${clock(left)}`}</T>
            <View style={s.row}><Words testID="wk2-more" label="Rest 30 seconds longer" onPress={() => act({ type: 'more-rest', now: Date.now() })}>+30 sec</Words><Words testID="wk2-skip" label="End the rest" style={s.wordsEnd} onPress={() => act({ type: 'skip-rest' })}>Skip</Words></View></>
        ) : <T color={c.soft}>{st.restUntil !== null ? `Rest is over. Set ${current + 1} when you’re ready.` : `Last time ${exercise.last}`}</T>}
      </View>
      <SetRow st={st} act={act} />
      <Numbers key={`${st.at}`} draft={st.draft} act={act} idle={done && editing === null} />
      {done && editing === null
        ? <Main testID="wk2-next" onPress={() => act({ type: 'next' })}>{following < 0 ? 'Finish workout' : `Next: ${EXERCISES[following].name}`}</Main>
        : <Main testID="wk2-log" onPress={() => act({ type: 'log', now: Date.now() })}>{editing !== null ? `Save set ${editing + 1}` : `Log set ${current + 1}`}</Main>}
    </>
  );
}

/** The sets, side by side. A logged one opens for changes; the last one touched carries its own Undo. */
function SetRow({ st, act }: { st: State; act: (a: Action) => void }) {
  const { width, scale } = useRoom(), sets = st.sets[st.at], current = setNow(st), focus = st.editing ?? (current < 0 ? sets.length - 1 : current), row = useRef<ScrollView | null>(null);
  const share = (Math.min(width, size.column) - 2 * size.gutter - size.gap * (Math.min(sets.length, 3) - 1)) / Math.min(sets.length, 3), wide = Math.max(share, size.chipLeast * scale);
  useEffect(() => { row.current?.scrollTo({ x: Math.max(0, (focus - 1) * (wide + size.gap)), animated: true }); }, [focus, wide]);
  const plan = exerciseAt(st.at).plan;
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} style={s.sets} contentContainerStyle={s.setsIn}>
      {sets.map((entry, i) => {
        const now = st.editing === i || (st.editing === null && current === i), undo = st.undo?.set === i, dark = st.editing === i, ink = dark ? c.cuesText : c.ink;
        const inside = (
          <>
            <View style={s.row}><T role="small" color={dark ? c.cuesSoft : c.soft}>{`Set ${i + 1}`}</T>{entry ? <Icon name="check" px={size.icon * 0.75} color={dark ? c.cuesText : c.green} /> : null}</View>
            <T face={entry || now ? 'strong' : 'body'} color={entry || now ? ink : c.soft} numberOfLines={1}>{now ? short(st.draft) : short(entry ?? { reps: plan.reps, weight: st.draft.weight })}</T>
          </>
        );
        return (
          <View key={i} style={[s.chip, { width: wide }, now && s.chipNow, dark && s.chipEdit]}>
            {entry ? <Pressable testID={`wk2-set-${i + 1}`} accessibilityRole="button" accessibilityLabel={`Set ${i + 1}, done, ${short(entry)}. Change it`} onPress={() => act(dark ? { type: 'leave-edit' } : { type: 'edit', set: i })} style={({ pressed }) => [s.chipIn, pressed && s.itemDown]}>{inside}</Pressable>
              : <View testID={`wk2-set-${i + 1}`} accessible accessibilityLabel={`Set ${i + 1}, ${now ? 'now' : 'to do'}`} style={s.chipIn}>{inside}</View>}
            {undo ? <Pressable testID="wk2-undo" accessibilityRole="button" accessibilityLabel={`Undo set ${i + 1}`} onPress={() => act({ type: 'undo' })} style={({ pressed }) => [s.undo, pressed && s.itemDown]}><T role="small" face="bold" color={c.green}>Undo</T></Pressable> : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

function Numbers({ draft, act, idle }: { draft: Entry; act: (a: Action) => void; idle: boolean }) {
  return (
    <View style={[s.steppers, idle && s.off]} pointerEvents={idle ? 'none' : 'auto'} aria-hidden={idle}>
      <Stepper name="Reps" unit="reps" value={draft.reps} by={1} least={1} field="reps" act={act} />
      <Stepper name="Weight" unit="lb" value={draft.weight} by={5} least={0} field="weight" act={act} />
    </View>
  );
}

function Stepper({ name, unit, value, by, least, field, act }: { name: string; unit: string; value: number; by: number; least: number; field: keyof Entry; act: (a: Action) => void }) {
  const [typing, setTyping] = useState<string | null>(null), number = useType('number'), body = field === 'weight' && value === 0 && typing === null;
  const keep = () => { const n = Number(typing); if (typing !== null && typing.trim() !== '' && Number.isFinite(n)) act({ type: 'put', field, value: n }); setTyping(null); };
  return (
    <View style={[s.stepper, field === 'weight' && s.weight]} accessibilityLabel={name}>
      {/* At bodyweight there is nothing to take off, so the word gets the room. */}
      {body ? null : <Round icon="minus" label={`Less: ${name.toLowerCase()}`} testID={`wk2-${field}-less`} disabled={value <= least} onPress={() => act({ type: 'step', field, by: -Math.min(by, value - least) })} />}
      <View style={s.stepperMiddle}>
        {body ? <Pressable accessibilityRole="button" accessibilityLabel="Bodyweight. Type a weight" onPress={() => setTyping('')} testID="wk2-bodyweight" style={s.bodyweight}><T face="strong" numberOfLines={1}>Bodyweight</T></Pressable> : (
          <>
            <TextInput testID={`wk2-${field}`} accessibilityLabel={name} inputMode="numeric" selectTextOnFocus autoFocus={typing === ''} value={typing ?? String(value)} onFocus={() => setTyping((v) => v ?? String(value))} onChangeText={(v) => setTyping(v.replace(/[^0-9]/g, '').slice(0, 3))}
              onBlur={keep} onSubmitEditing={keep} allowFontScaling={false} style={[s.input, number, { fontFamily: font.strong }]} />
            <T role="small" color={c.soft}>{unit}</T>
          </>
        )}
      </View>
      <Round icon="plus" label={`More: ${name.toLowerCase()}`} testID={`wk2-${field}-more`} onPress={() => act({ type: 'step', field, by })} />
    </View>
  );
}
