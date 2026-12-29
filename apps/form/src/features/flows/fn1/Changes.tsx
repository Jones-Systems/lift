// What changed, for the workout just finished and for any day in History. Everything here is corrected in place, and every
// number and comparison on the screen follows at once.
import { useContext, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Act } from './FlowFn1';
import {
  changeOf, compare, earlier, entryOf, fixIn, isBodyweight, lifted, longDay, mark, nameOf, NEXT_DAY, number, opened, placeOf, PLAN_NAME, saySets, shortDay, TODAY, versusOf,
  type Entry, type Session, type State,
} from './model';
import { c, chart, font, PASSED, s, TALL, type as sizes } from './tokens';
import { Button, Chip, Fixed, Glyph, Rise, Stepper, T, TextButton, TextSize, useRoomy } from './ui';

export function Changes({ state, act }: { state: State; act: Act }) {
  const session = opened(state), then = versusOf(state), past = earlier(state.sessions, session), diff = then ? compare(session, then) : null, roomy = useRoomy(), tall = useWindowDimensions().height > TALL;
  const [below, setBelow] = useState(false), sets = !!state.move && !!entryOf(session, state.move)?.sets.length;
  const scroll = useRef<ScrollView>(null), feet = useRef<Record<string, number>>({}), list = useRef(0), seen = useRef({ y: 0, high: 0 });
  // An opened movement comes fully into view, moving the page only as far as it must, so the totals above usually stay in sight.
  useEffect(() => {
    if (!state.move) return undefined; const move = state.move;
    const id = setTimeout(() => { const by = list.current + (feet.current[move] ?? 0) + 8 - seen.current.y - seen.current.high; if (by > 0) scroll.current?.scrollTo({ y: seen.current.y + by, animated: true }); }, 60);
    return () => clearTimeout(id);
  }, [state.move, sets]);
  return (
    <View style={s.screenWide} testID="fn1-changes">
      <View style={[s.scrollBar, s.bar]}>
        {state.fresh ? <View style={s.shrink}><T kind="name" accessibilityRole="header">{PLAN_NAME[session.plan]}</T></View> : <TextButton label="History" before="chevron-left" color={c.ink} onPress={() => act({ type: 'close' })} testID="fn1-back" />}
        {/* Once the total has scrolled away it stays here, so a correction further down still shows what it does. */}
        <T kind={below ? 'name' : 'small'} color={below ? c.ink : c.soft} style={[s.shrink, s.end, s.tabular]}>{below ? `${number(lifted(session))} lb` : state.fresh ? 'Saved' : PLAN_NAME[session.plan]}</T>
      </View>
      <ScrollView ref={scroll} scrollEventThrottle={32} onScroll={(e) => { seen.current.y = e.nativeEvent.contentOffset.y; setBelow(seen.current.y > PASSED); }} onLayout={(e) => { seen.current.high = e.nativeEvent.layout.height; }} style={s.fill} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <T color={c.soft}>{`${longDay(session.date)}, ${session.time}`}</T>
        <View style={[s.headline, tall && s.headTall, roomy && s.headlineStack]} accessibilityLiveRegion="polite">
          <View style={s.shrink}>
            <T kind="figure" style={s.tabular} testID="fn1-total">{`${number(lifted(session))} lb`}</T>
            <T testID="fn1-weight-change">{diff ? `lifted, ${diff.weight.charAt(0).toLowerCase()}${diff.weight.slice(1)}` : 'lifted in all'}</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${session.minutes} minutes. Correct the time`} accessibilityState={{ expanded: state.panel === 'minutes' }} onPress={() => act({ type: 'panel', panel: 'minutes' })} testID="fn1-minutes" style={[s.minutes, roomy && s.minutesStart]}>
            <T kind="heading" style={[s.tabular, s.under]}>{`${session.minutes} min`}</T>
            <T>{diff ? diff.minutes : ' '}</T>
          </Pressable>
        </View>
        {state.panel === 'minutes' ? <Minutes state={state} act={act} /> : null}
        {past.length ? (
          <View style={s.gap12}>
            <T color={c.soft}>{diff?.note ?? 'Compared with'}</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsBox} contentContainerStyle={s.chips} accessibilityRole="radiogroup">
              {past.map((x) => <Chip key={x.id} label={shortDay(x.date)} on={x.id === then?.id} onPress={() => act({ type: 'versus', id: x.id })} testID={`fn1-versus-${x.id}`} />)}
            </ScrollView>
          </View>
        ) : <T color={c.soft} style={s.gap12}>{`Your first ${PLAN_NAME[session.plan]}, so there is nothing earlier to compare it with.`}</T>}
        <View style={s.moves} onLayout={(e) => { list.current = e.nativeEvent.layout.y; }}>
          {session.entries.map((e) => <View key={e.move} onLayout={(x) => { feet.current[e.move] = x.nativeEvent.layout.y + x.nativeEvent.layout.height; }}><Movement state={state} act={act} session={session} then={then} entry={e} /></View>)}
        </View>
        <Note state={state} act={act} session={session} then={then} />
      </ScrollView>
      {state.fresh && state.panel !== 'note' ? <View style={[s.scrollBar, s.foot]}><Button label="Done" onPress={() => act({ type: 'close' })} testID="fn1-close" /></View> : null}
    </View>
  );
}

function Minutes({ state, act }: { state: State; act: Act }) {
  const fix = state.fixes.minutes;
  return (
    <Rise style={s.panel}>
      <Stepper value={opened(state).minutes} unit="minutes" name="minutes" onPaper onStep={(by) => act({ type: 'change-minutes', by })} testID="fn1-min" />
      <View style={s.fixRow}>
        {fix ? <Fixed text={fix.text} onUndo={() => act({ type: 'undo', place: 'minutes' })} testID="fn1-undo-minutes" /> : <T kind="small" color={c.soft} style={s.shrink}>First set to last set.</T>}
        <TextButton label="Close" onPress={() => act({ type: 'panel', panel: 'minutes' })} testID="fn1-minutes-close" />
      </View>
    </Rise>
  );
}

function Movement({ state, act, session, then, entry }: { state: State; act: Act; session: Session; then: Session | undefined; entry: Entry }) {
  const open = state.move === entry.move, change = changeOf(entry, entryOf(then, entry.move)), roomy = useRoomy(), name = nameOf(entry.move), up = change.way === 'up', done = entry.sets.length, tall = useWindowDimensions().height > TALL;
  const line = done ? `${saySets(entry)}${done < entry.planned ? `. ${done} of ${entry.planned} sets` : ''}` : entry.movedTo ? '' : session.date === TODAY ? 'Left out today' : 'Left out that day', says = then || !done ? change.text : '';
  return (
    <View style={[s.move, open && s.moveOpen]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${name}. ${line}. ${says}`} accessibilityHint={done ? 'Opens its sets' : 'Shows what you can do about it'} onPress={() => act({ type: 'move', move: entry.move })} testID={`fn1-move-${entry.move}`} style={[s.moveHead, tall && s.moveTall, roomy && s.moveHeadStack]}>
        <View style={[s.fill, roomy && { flex: undefined }]}>
          <T kind="name">{name}</T>
          {line ? <T kind="small" color={c.soft} style={s.tabular}>{line}</T> : null}
        </View>
        <View style={[s.row, s.tight]}>
          {up ? <Glyph name="trending-up" color={c.green} small /> : null}
          <T kind={up ? 'name' : 'body'} color={up ? c.green : c.soft} testID={`fn1-change-${entry.move}`}>{says}</T>
          <Glyph name={open ? 'chevron-up' : 'chevron-down'} color={c.soft} small />
        </View>
      </Pressable>
      {open ? <Rise>{done ? <Sets state={state} act={act} session={session} then={then} entry={entry} /> : <LeftOut state={state} act={act} entry={entry} />}</Rise> : null}
    </View>
  );
}

function Sets({ state, act, session, then, entry }: { state: State; act: Act; session: Session; then: Session | undefined; entry: Entry }) {
  const at = entry.sets.findIndex((x) => x.id === state.set), chosen = entry.sets[at], fix = fixIn(state, entry.move), roomy = useRoomy();
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.setStripBox} contentContainerStyle={s.setStrip}>
        {entry.sets.map((x, i) => {
          const on = x.id === state.set;
          return (
            <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Set ${i + 1}, ${x.lb === null ? 'bodyweight' : `${x.lb} pounds`}, ${x.reps} reps. Correct it`} onPress={() => act({ type: 'set', id: x.id })} testID={`fn1-set-${i + 1}`} style={({ pressed }) => [s.setPill, pressed && s.chipPressed, on && s.chipOn]}>
              <T kind="small" color={on ? c.white : c.soft}>{`Set ${i + 1}`}</T>
              <T kind="name" color={on ? c.white : c.ink} style={s.tabular}>{x.lb === null ? `${x.reps} reps` : `${x.lb} × ${x.reps}`}</T>
            </Pressable>
          );
        })}
        <Pressable accessibilityRole="button" accessibilityLabel="Add a set you forgot to log" onPress={() => act({ type: 'add-set', move: entry.move })} testID="fn1-add-set" style={({ pressed }) => [s.setPill, s.addPill, pressed && s.chipPressed]}><Glyph name="plus" /></Pressable>
      </ScrollView>
      {/* The steppers take the place of the line of past days, so opening a set moves nothing below it. */}
      <View style={s.detail}>
        {chosen ? (
          <View>
            <View style={[s.steppers, roomy && s.stack]}>
              {chosen.lb === null ? null : <Stepper value={chosen.lb} unit="lb" name="weight" by={5} onPaper onStep={(by) => act({ type: 'change-set', field: 'lb', by })} testID="fn1-fix-lb" />}
              <Stepper value={chosen.reps} unit="reps" name="reps" onPaper onStep={(by) => act({ type: 'change-set', field: 'reps', by })} testID="fn1-fix-reps" />
            </View>
            <View style={s.fixRow}>
              {fix ? <Fixed text={fix[1].text} onUndo={() => act({ type: 'undo', place: fix[0] })} testID="fn1-undo-set" /> : <View />}
              <TextButton label="Remove set" color={c.ink} onPress={() => act({ type: 'remove-set' })} testID="fn1-remove-set" />
            </View>
          </View>
        ) : (
          <View>
            {fix ? <Fixed text={fix[1].text} onUndo={() => act({ type: 'undo', place: fix[0] })} testID="fn1-undo-set" /> : <T kind="small" color={c.soft} style={s.gap12}>{`${isBodyweight(entry) ? 'Most reps in a set' : 'Heaviest set'}, day by day`}</T>}
            <Past state={state} act={act} session={session} then={then} entry={entry} />
          </View>
        )}
      </View>
    </View>
  );
}

/** One movement over the days it was done. The two days being compared carry their numbers; tapping a day compares with it. */
function Past({ state, act, session, then, entry }: { state: State; act: Act; session: Session; then: Session | undefined; entry: Entry }) {
  const [width, setWidth] = useState(0), roomy = useRoomy(), days = [...earlier(state.sessions, session).reverse(), session].filter((x) => mark(entryOf(x, entry.move)) !== null), values = days.map((x) => mark(entryOf(x, entry.move))!);
  if (days.length < 2) return <T color={c.soft} style={s.gap8}>One day so far. The next one will show here.</T>;
  const low = Math.min(...values), span = Math.max(1, Math.max(...values) - low), x = (i: number) => chart.side + (i / (days.length - 1)) * (width - chart.side * 2), extra = roomy ? chart.roomy : 0, high = chart.high + extra, y = (v: number) => high - chart.bottom - ((v - low) / span) * (chart.high - chart.bottom - chart.top - 10);
  const unit = isBodyweight(entry) ? 'reps' : 'lb';
  return (
    <View>
      <View style={{ height: high }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width ? (
          <Svg width={width} height={high} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Path d={values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')} fill="none" stroke={c.green} strokeWidth={chart.line} strokeLinejoin="round" strokeLinecap="round" />
            {values.map((v, i) => { const on = days[i].id === session.id || days[i].id === then?.id; return <Circle key={days[i].id} cx={x(i)} cy={y(v)} r={on ? chart.dot + 1 : chart.dot} fill={days[i].id === then?.id ? c.mist : c.green} stroke={days[i].id === then?.id ? c.green : c.mist} strokeWidth={chart.ring} />; })}
          </Svg>
        ) : null}
        {width ? days.map((d, i) => {
          const named = d.id === session.id || d.id === then?.id;
          return (
            <Pressable key={d.id} disabled={d.id === session.id} accessibilityRole="button" accessibilityLabel={`${shortDay(d.date)}, ${values[i]} ${unit}${d.id === session.id ? '' : '. Compare with this day'}`} onPress={() => act({ type: 'versus', id: d.id })} testID={`fn1-day-${d.id}`} style={[s.chartTap, { left: x(i) - chart.tap / 2 }]}>
              {named ? <T kind="name" style={[s.tabular, s.chartLabel, { top: y(values[i]) - chart.label - extra }]}>{values[i]}</T> : null}
            </Pressable>
          );
        }) : null}
      </View>
      <View style={s.chartDays}>{days.filter((d, i) => !roomy || i === 0 || d.id === session.id).map((d) => <T key={d.id} kind="small" color={d.id === session.id || d.id === then?.id ? c.ink : c.soft} maxFontSizeMultiplier={1.2} style={s.tabular}>{d.date === TODAY ? 'Today' : shortDay(d.date)}</T>)}</View>
    </View>
  );
}

/** A movement that was left out. Nothing has to be done about it; these are the three things someone may want. */
function LeftOut({ state, act, entry }: { state: State; act: Act; entry: Entry }) {
  const place = placeOf(entry.move, null), fix = state.fixes[place], today = state.open === TODAY;
  return (
    <View style={[s.tight, s.gap4]}>
      {fix ? <Fixed text={fix.text} onUndo={() => act({ type: 'undo', place })} testID="fn1-undo-set" /> : null}
      {today && !entry.movedTo ? <TextButton label={`Add it to ${NEXT_DAY}’s workout`} onPress={() => act({ type: 'postpone', move: entry.move })} testID="fn1-postpone" /> : null}
      {state.fresh ? <TextButton label="Go back and do it now" onPress={() => act({ type: 'back-to-workout' })} testID="fn1-do-now" /> : null}
      <TextButton label="I did it. Add the sets" onPress={() => act({ type: 'add-set', move: entry.move })} testID="fn1-did-it" />
    </View>
  );
}

const STARTERS = ['Felt strong', 'Short on time', 'Something felt sore'];
function Note({ state, act, session, then }: { state: State; act: Act; session: Session; then: Session | undefined }) {
  const editing = state.panel === 'note', fix = state.fixes.note, open = () => act({ type: 'panel', panel: 'note' });
  if (editing) return <NoteEditor key={session.id} state={state} act={act} session={session} then={then} />;
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={session.note ? `Your note: ${session.note}. Change it` : 'Add a note'} onPress={open} testID="fn1-note" style={s.noteRow}>
        <Glyph name="square-pen" color={c.green} />
        {session.note ? <View style={s.fill}><T>{session.note}</T>{session.remind && session.date === TODAY ? <T kind="small" color={c.soft}>{`Shows before your next ${PLAN_NAME[session.plan]}`}</T> : null}</View> : <T kind="name" color={c.green}>Add a note</T>}
      </Pressable>
      {fix ? <Fixed text={fix.text} onUndo={() => act({ type: 'undo', place: 'note' })} testID="fn1-undo-note" /> : null}
    </View>
  );
}

function NoteEditor({ state, act, session, then }: { state: State; act: Act; session: Session; then: Session | undefined }) {
  const [text, setText] = useState(session.note), [remind, setRemind] = useState(session.remind), box = useRef<View>(null), size = useContext(TextSize), height = useWindowDimensions().height;
  useEffect(() => { const el = box.current as unknown as { scrollIntoView?: (o: object) => void }; const id = setTimeout(() => el?.scrollIntoView?.({ block: 'end', behavior: 'smooth' }), 30); return () => clearTimeout(id); }, [height]);
  const add = (words: string) => setText((was) => (was.trim() ? `${was.trim().replace(/[.]?$/, '.')} ${words}.` : `${words}.`));
  return (
    <View ref={box}><Rise style={s.panel}>
      <T kind="name">Your note</T>
      {then?.note ? <T kind="small" color={c.soft} style={s.gap4}>{`On ${shortDay(then.date)} you wrote: ${then.note}`}</T> : null}
      <View style={[s.row, s.wrap, s.tight, s.gap12]}>{STARTERS.map((w) => <Pressable key={w} accessibilityRole="button" accessibilityLabel={`Add “${w}”`} onPress={() => add(w)} testID={`fn1-starter-${w.split(' ')[0].toLowerCase()}`} style={({ pressed }) => [s.chip, s.roundOnPaper, pressed && s.chipPressed]}><T>{w}</T></Pressable>)}</View>
      <TextInput multiline value={text} onChangeText={setText} accessibilityLabel="Your note" placeholder="Or write your own" placeholderTextColor={c.soft} testID="fn1-note-text" style={[s.input, s.gap12, { fontSize: sizes.body.size * size, lineHeight: sizes.body.line * size, fontFamily: font.text }]} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: remind }} accessibilityLabel={`Show it before my next ${PLAN_NAME[session.plan]}`} onPress={() => setRemind((r) => !r)} testID="fn1-remind" style={[s.tickRow, s.gap8]}>
        <View style={[s.tick, remind && s.tickOn]}>{remind ? <Glyph name="check" color={c.white} small /> : null}</View>
        <T style={s.shrink}>{`Show it before my next ${PLAN_NAME[session.plan]}`}</T>
      </Pressable>
      <View style={[s.gap8, s.tight]}>
        <Button label="Save note" onPress={() => act({ type: 'note', note: text.trim(), remind })} testID="fn1-note-save" />
        <TextButton label="Cancel" color={c.ink} onPress={() => act({ type: 'panel', panel: 'note' })} testID="fn1-note-cancel" />
      </View>
    </Rise></View>
  );
}
