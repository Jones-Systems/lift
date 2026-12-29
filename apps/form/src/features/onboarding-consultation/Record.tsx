// What the person takes away: the written summary of the meeting, the plan it becomes, and the choice to keep it.
import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { interpolateColor, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon } from '../shared/icons';
import { FIGURE_CREDIT, MovementFigure, hasFigure } from './figure';
import { useFlow, type Left } from './flow';
import {
  areaNouns, buildSession, DAY_LONG, count, daysPhrase, experienceOf, gearPhrase, listOf, DAY_MID, MISSED, sessionLine, setsLine, minutesFor, personFor, remindWords, shouldCheckFirst, weekNote, signOf, toldToCheck, stepWeight, upcoming, wantOf,
  type Answers, type PlanRow, type ScreenId, type SetPlan, type Unit,
} from './model';
import { WeekPicker } from './Questions';
import { isWaiting } from './Session';
import type { SourceId } from './sources';
import { gutter, useLook } from './theme';
import { Answer, Button, Help, Laid, rise, settle, Spoken, T, TextLink } from './ui';
import { dim, space } from './tokens';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (d: Date) => `${DAY_LONG[(d.getDay() + 6) % 7]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;

function Page({ children, footer, scroller }: { children: ReactNode; footer: ReactNode; scroller?: Ref<ScrollView> }) {
  const f = useFlow(), { c } = useLook();
  return (
    <>
      <ScrollView ref={scroller} testID="consult-scroll" style={r.fill} contentContainerStyle={r.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      <View style={[r.footer, { paddingBottom: f.bottom + 14, backgroundColor: c.paper }]}>{footer}</View>
    </>
  );
}

/** Says what just changed, where it changed, with Undo beside it. With `idle` the line is always there, so nothing moves under a finger. */
export function Undo({ where, idle }: { where: string; idle?: string }) {
  const f = useFlow(), { c } = useLook(), last = f.last?.where === where && f.last.text ? f.last : null;
  if (!last) return idle ? <View style={r.undoIdle}><T role="detail" tone="soft">{idle}</T></View> : null;
  return (
    <Laid key={idle ? 'here' : last.text} style={[r.undo, { backgroundColor: c.wash }]}>
      <T role="label" style={r.fill} accessibilityLiveRegion="polite">{last.text}</T>
      <Pressable testID={`undo-${where}`} accessibilityRole="button" accessibilityLabel={`Undo: ${last.text}`} onPress={f.undo} style={r.undoButton}><Icon name="undo-2" size="inline" color={c.green} /><T role="strong" tone="green">{last.times > 1 ? 'Undo all' : 'Undo'}</T></Pressable>
    </Laid>
  );
}

/* ---------------- the summary ---------------- */

/** Words in the summary that came from an answer. Pressing them reopens that question. */
function Said({ to, children, changed }: { to: ScreenId; children: string; changed: boolean }) {
  const f = useFlow(), { c } = useLook();
  return <T role="voice" tone="green" testID={`said-${to}`} accessibilityRole="link" accessibilityLabel={`${children}. Change`} onPress={() => f.revisit(to)} style={[r.said, { textDecorationColor: c.green }, changed && { backgroundColor: c.light }]}>{children}</T>;
}

export function Summary() {
  const f = useFlow(), { a, last } = f, { c, text, height, reduce } = useLook(), today = useMemo(() => new Date(), []);
  const page = useRef<ScrollView | null>(null), letterTop = useRef(0);
  const now = (...keys: (keyof Answers)[]) => last?.where === 'summary' && keys.some((k) => k in last.undo);
  const changed = { want: now('want'), sign: now('sign', 'want'), experience: now('experience'), week: now('days', 'minutes'), place: now('place', 'gear'), careful: now('areas', 'areasDone'), missed: now('missed') };
  const undo = (on: boolean) => (on ? <TextLink testID="undo-summary" icon="undo-2" label="Changed just now. Undo" onPress={f.undo} /> : null);
  /** Coming back from a change, the paragraph it touched is in view with its Undo. */
  const place = (on: boolean) => (on ? (e: LayoutChangeEvent) => { const { y, height: tall } = e.nativeEvent.layout; setTimeout(() => { const foot = letterTop.current + y + tall + 24 - (height - 200); if (foot > 0) page.current?.scrollTo({ y: foot, animated: !reduce }); }, 80); } : undefined);
  // Loose lines, so each underlined answer is an easy target.
  const open = { lineHeight: Math.round(text('voice').lineHeight * 1.24) };
  const nouns = areaNouns(a), missed = MISSED.find((m) => m.id === a.missed) ?? MISSED[0];
  return (
    <Page scroller={page} footer={<Button testID="consult-continue" label="See the plan this makes" onPress={() => f.go('plan')} />}>
      <View style={r.title}>
        <T role="question" accessibilityRole="header">Summary of our first meeting</T>
        <View style={r.prepared}>
          <T role="detail" tone="soft">{longDate(today)}. Prepared for</T>
          <TextInput testID="summary-name" value={a.name} onChangeText={(name) => f.set({ name })} placeholder="your name" placeholderTextColor={c.soft} accessibilityLabel="Your name, optional" maxLength={40}
            style={[r.name, text('strong'), { lineHeight: undefined, color: c.ink, borderBottomColor: c.green }]} />
        </View>
      </View>
      <View style={r.letter} onLayout={(e) => { letterTop.current = e.nativeEvent.layout.y; }}>
        <View onLayout={place(changed.want || changed.sign)}><Spoken>
          <T role="voice" style={open}>You’d like to <Said to="want" changed={changed.want}>{wantOf(a).phrase}</Said>. You’ll know it’s working when <Said to="sign" changed={changed.sign}>{signOf(a).phrase}</Said>.</T>
          {undo(changed.want || changed.sign)}
        </Spoken></View>
        <View onLayout={place(changed.experience || changed.week || changed.place)}><Spoken order={1}>
          <T role="voice" style={open}>You’re <Said to="experience" changed={changed.experience}>{experienceOf(a).phrase}</Said>. You’ll train on <Said to="week" changed={changed.week}>{`${daysPhrase(a.days) || 'days you choose'} for ${a.minutes} minutes`}</Said>, <Said to="place" changed={changed.place}>{gearPhrase(a)}</Said>.</T>
          {undo(changed.experience || changed.week || changed.place)}
        </Spoken></View>
        <View onLayout={place(changed.careful || changed.missed)}><Spoken order={2}>
          <T role="voice" style={open}>{nouns ? 'We’ll look after your ' : 'There’s '}<Said to="careful" changed={changed.careful}>{nouns || (a.areasDone === 'skipped' ? 'nothing noted to be careful with' : 'nothing to be careful with')}</Said>{nouns ? '' : ' for now'}. If you miss a week, <Said to="missed" changed={changed.missed}>{missed.phrase}</Said>.</T>
          {undo(changed.careful || changed.missed)}
        </Spoken></View>
        {toldToCheck(a) ? <View style={[r.warn, { backgroundColor: c.warn }]}><T role="body" tone="warn">Please speak with a clinician before the first session. We’ll ask you about it before it opens.</T></View> : null}
        <T role="detail" tone="soft">Tap anything underlined to change it.</T>
      </View>
      <View style={r.section}>
        <T role="heading" accessibilityRole="header">What we’ll do, and why</T>
        <Rule source="who" title="Work the whole body each time" text="Every session works legs, back and chest, so a missed day costs you little." />
        <Rule source="effort" title="Stop with one or two left" text="Hard enough to count, and you finish each set in control." />
        <Rule source="spread" title="Let your log set the pace" text="People respond very differently, so your weights go up when your own sets say so." />
      </View>
      <View style={r.section}>
        <T role="heading" accessibilityRole="header">What to expect</T>
        <T role="body">The first session should feel almost too easy. Movements become familiar first. Strength you can use takes longer, and we won’t promise you a date.</T>
        <T role="label" tone="soft">What we’ll be looking out for</T>
        <T role="voice">{signOf(a).scene}</T>
      </View>
      <View style={r.section}>
        <T role="heading" accessibilityRole="header">What we can’t do</T>
        <T role="body">Form can’t see you move, and doesn’t diagnose, treat or replace a clinician. The studies above weren’t about Form.</T>
      </View>
    </Page>
  );
}
function Rule({ source, title, text }: { source: SourceId; title: string; text: string }) {
  const f = useFlow();
  return (
    <View style={r.rule}><View style={r.fill}><T role="strong">{title}</T><T role="body" tone="soft">{text}</T></View><Help about={title.toLowerCase()} testID={`rule-${source}`} onPress={() => f.cite([source], text)} /></View>
  );
}

/* ---------------- the plan ---------------- */

export function Plan({ openFirst }: { openFirst?: boolean }) {
  const f = useFlow(), { a } = f, { c } = useLook(), today = useMemo(() => new Date(), []);
  const dates = upcoming(a, today), done = f.left?.state === 'done' ? f.left : null, paused = f.left?.state === 'paused' && isWaiting(a) ? f.left : null, [at, setAt] = useState(done ? 1 : 0), [openRow, setOpen] = useState<string | null>(openFirst ? 'A-legs' : null), [editing, setEditing] = useState(false);
  const page = useRef<ScrollView | null>(null), rowsTop = useRef(0), tops = useRef<Record<string, number>>({}), { reduce, large } = useLook();
  /** Opening or swapping an exercise brings its name to the top, so the change and its Undo are what you see. */
  const show = (key: string) => setTimeout(() => page.current?.scrollTo({ y: Math.max(0, rowsTop.current + (tops.current[key] ?? 0) - 8), animated: !reduce }), 80);
  const toggle = (key: string) => { const next = openRow === key ? null : key; setOpen(next); if (next) show(next); };
  const day = dates[Math.min(at, dates.length - 1)], session = useMemo(() => buildSession(day.session, a), [a, day.session]);
  return (
    <Page scroller={page} footer={paused ? <Button testID="plan-carry-on" label="Carry on with the session" onPress={() => f.go('session')} />
      : done && f.kept ? <Button testID="consult-done" label="That’s all for today" onPress={() => f.open({ title: 'Until then', testID: 'consult-until', body: <T role="voice">{`Your next session is planned for ${longDate(dates[1].date)}. In the full app this opens Today.`}</T> })} />
        : f.kept ? <Button testID="open-first-session" label="Look at the first session" onPress={() => f.open({ title: 'Your first session', testID: 'consult-confirm', body: <ConfirmStart /> })} />
          : <Button testID="consult-continue" label="Keep this plan" onPress={f.next} />}>
      <View style={r.title}>
        <T role="question" accessibilityRole="header">{a.name.trim() ? `${a.name.trim()}’s plan` : 'Your plan'}</T>
        {paused ? <T role="note" tone="green" testID="plan-paused">{`Paused at ${paused.move}, ${paused.sets} ${paused.sets === 1 ? 'set' : 'sets'} logged. Your place is kept.`}</T> : null}
        {done ? <T role="note" tone="green" testID="plan-done">{`First session done: ${done.sets} ${done.sets === 1 ? 'set' : 'sets'} in ${done.minutes} ${done.minutes === 1 ? 'minute' : 'minutes'}.`}</T> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={r.dates} accessibilityRole="tablist" testID="plan-dates">
        {dates.map((d, i) => <DateTab key={d.key} order={i} on={i === at} done={!!done && i === 0} top={d.label.split(' ')[0]} month={MONTHS[d.date.getMonth()].slice(0, 3)} date={d.date.getDate()} label={`${done && i === 0 ? 'Done. ' : ''}${longDate(d.date)}, ${buildSession(d.session, a).name}`} onPress={() => { setAt(i); setOpen(null); }} testID={`plan-date-${i}`} />)}
      </ScrollView>
      {f.last?.where === 'plan' ? <View style={r.sessionHead}><Undo where="plan" /></View> : null}
      <View style={r.sessionHead}>
        <View style={large ? r.stacked : r.actions}><T role="heading" accessibilityRole="header" style={large ? undefined : r.fill}>{session.name}</T><TextLink testID="plan-edit-week" label={editing ? 'Done' : 'Days and time'} onPress={() => setEditing(!editing)} /></View>
        <T role="body" tone="soft">{done && at === 0 ? 'Done today, ahead of its day. This is what you logged.' : `${at === 0 ? 'Your first session, ' : done && at === 1 ? 'Next, ' : ''}${longDate(day.date)}. ${sessionLine(session, a)}.`}</T>
        {editing ? (
          <Laid style={r.edit}>
            <WeekPicker days={a.days} minutes={a.minutes} onDays={(days) => days.length && f.change('week', `Now ${listOf(days.map((d) => DAY_MID[d]))}`, { days })} onMinutes={(minutes) => f.change('week', `Now ${minutes} minutes`, { minutes })} />
            <T role="detail" tone="soft" testID="plan-week-note">{weekNote(a).note}</T>
          </Laid>
        ) : null}
        <Undo where="week" />
      </View>
      <View style={r.rows} onLayout={(e) => { rowsTop.current = e.nativeEvent.layout.y; }}>
        {done && at === 0 ? <Logged left={done} /> : session.rows.map((row, i) => <View key={row.key} onLayout={(e) => { tops.current[row.key] = e.nativeEvent.layout.y; }}><Row row={row} order={i} every={session.name.replace('Full body, ', '')} logged={paused && at === 0 ? paused.logged.find((x) => x.key === row.key) : undefined} open={openRow === row.key} onToggle={() => toggle(row.key)} onChanged={() => show(row.key)} /></View>)}
      </View>
      <T role="detail" tone="soft" style={{ paddingHorizontal: gutter, color: c.soft }}>Sessions alternate, so each date above opens its own. Nothing starts until you start it.</T>
      <T role="detail" tone="soft" style={{ paddingHorizontal: gutter }}>{FIGURE_CREDIT}</T>
    </Page>
  );
}
/** The finished day: what was really done, and the way back to it in the history. */
function Logged({ left }: { left: Left }) {
  const f = useFlow(), { c } = useLook();
  return (
    <>
      {left.logged.map((x, i) => <Laid key={x.key} order={i} style={[r.row, r.rowHead]}><View style={[r.rowMark, { backgroundColor: x.done ? c.green : c.faint }]} /><View style={r.fill}><T role="voice">{x.name}</T><T role="strong" tone={x.done ? 'green' : 'soft'}>{x.text}</T></View>{x.done ? <Icon name="check" size="standard" color={c.green} /> : null}</Laid>)}
      <View style={r.history}><TextLink testID="plan-history" label="See it in your history" onPress={f.review} /></View>
    </>
  );
}
function DateTab({ on, done, top, month, date, label, onPress, testID, order }: { on: boolean; done: boolean; top: string; month: string; date: number; label: string; onPress: () => void; testID: string; order: number }) {
  const { c, reduce, large } = useLook(), v = useSharedValue(on ? 1 : 0);
  useEffect(() => { v.value = withTiming(on ? 1 : 0, { duration: reduce ? 0 : 240, easing: rise }); }, [on, reduce, v]);
  const back = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(v.value, [0, 1], [c.wash, c.green]) }));
  return (
    <Laid order={order}>
      <Pressable testID={testID} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} aria-selected={on} onPress={onPress}>
        <Reanimated.View style={[r.date, large && r.dateLarge, back]}><T role="label" style={{ color: on ? c.onGreen : c.soft }}>{top}</T>{done ? <View style={r.dateDone}><Icon name="check" size="standard" color={on ? c.onGreen : c.green} /></View> : <T role="heading" style={[r.dateNumber, { color: on ? c.onGreen : c.ink }]}>{date}</T>}<T role="detail" style={{ color: on ? c.onGreen : c.soft }}>{done ? 'Done' : month}</T></Reanimated.View>
      </Pressable>
    </Laid>
  );
}

function Row({ row, every, logged, open, onToggle, onChanged, order }: { row: PlanRow; /** The kind of session this row belongs to, in words. */ every: string; logged?: Left['logged'][number]; open: boolean; onToggle: () => void; onChanged: () => void; order: number }) {
  const f = useFlow(), { a } = f, { c, reduce } = useLook(), [swapping, setSwapping] = useState(false), [flat, setFlat] = useState(false);
  useEffect(() => { if (!open) setSwapping(false); }, [open]);
  const grow = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { grow.value = reduce ? 1 : withDelay(order * 60, withTiming(1, { duration: 420, easing: rise })); }, [grow, order, reduce, row.move.id]);
  const mark = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }));
  const { move } = row, setSets = (sets: SetPlan[], text: string) => f.change(row.setsKey, text, { sets: { ...a.sets, [row.setsKey]: sets } });
  return (
    <Reanimated.View layout={reduce ? undefined : LinearTransition.duration(260).easing(settle)} style={[r.row, open && { backgroundColor: c.raised }]}>
      <Pressable testID={`plan-row-${row.slot}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} accessibilityLabel={`${move.name}. ${setsLine(row, a.unit)}. ${row.reason}`} onPress={onToggle} style={r.rowHead}>
        <Reanimated.View style={[r.rowMark, { backgroundColor: open ? c.green : c.wash }, mark]} />
        <View style={r.fill}>
          <T role="voice">{move.name}</T>
          <T role="strong" tone="green">{logged ? `${logged.done} of ${logged.of} sets logged` : setsLine(row, a.unit)}</T>
          <T role="detail" tone="soft">{row.reason}</T>
        </View>
        {logged && logged.done >= logged.of ? <Icon name="check" size="standard" color={c.green} /> : null}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="standard" color={c.soft} />
      </Pressable>
      <Undo where={row.key} />
      {open ? (
        <View style={r.detail} testID={`plan-detail-${row.slot}`}>
          {hasFigure(move.id) && !flat ? <View style={r.figure}><MovementFigure move={move.id} height={250} bodyweight={move.tool === 'none'} look={personFor(a)} tone="light" onUnavailable={() => setFlat(true)} reduceMotion={reduce} accessibilityLabel={`${move.name}, shown by a person. Drag to turn.`} /><T role="detail" tone="soft" style={r.center}>Drag to turn</T></View>
            : null}
          <View style={r.cues}>{move.cues.map((cue, i) => <View key={cue} style={r.cue}><T role="heading" tone="green" style={r.cueNumber}>{i + 1}</T><T role="body" style={r.fill}>{cue}</T></View>)}</View>
          {row.source ? <TextLink testID={`plan-source-${row.slot}`} label="Why this is in your plan" onPress={() => f.cite([row.source as SourceId], row.reason)} /> : null}
          <View style={r.sets}>
            {row.sets.map((set, i) => (
              <SetLine key={i} index={i} set={set} unit={a.unit} row={row} onChange={(next, text) => setSets(row.sets.map((x, j) => (j === i ? next : x)), text)} />
            ))}
            <Undo where={row.setsKey} idle="Change any set, and it’s kept for next time." />
          </View>
          {row.options.length ? <TextLink testID={`plan-swap-${row.slot}`} icon="repeat" label={swapping ? 'Keep this one' : 'Swap this exercise'} onPress={() => setSwapping(!swapping)} /> : <T role="detail" tone="soft">We have nothing better to suggest for this one yet.</T>}
          {swapping ? (
            <View style={r.swaps}>
              {row.options.map((o, i) => <Laid key={o.id} order={i}><Pressable testID={`swap-to-${o.id}`} accessibilityRole="button" accessibilityLabel={`Swap to ${o.name}. ${o.does}`} onPress={() => { f.change(row.key, `Now ${o.name.toLowerCase()}, in every “${every}” session`, { swaps: { ...a.swaps, [row.key]: o.id } }); setSwapping(false); onChanged(); }} style={[r.swap, { backgroundColor: c.wash }]}><T role="strong">{o.name}</T><T role="detail" tone="soft">{`${o.does}${hasFigure(o.id) ? '' : '. Written steps, no moving figure yet'}`}</T></Pressable></Laid>)}
            </View>
          ) : null}
        </View>
      ) : null}
    </Reanimated.View>
  );
}

function SetLine({ index, set, unit, row, onChange }: { index: number; set: SetPlan; unit: Unit; row: PlanRow; onChange: (next: SetPlan, text: string) => void }) {
  const { large } = useLook(), per = row.move.unit === 'seconds' ? 5 : 1, word = row.move.unit === 'seconds' ? 'sec' : 'reps';
  return (
    <View style={[r.setLine, large && r.setLineLarge]} accessibilityLabel={`Set ${index + 1}`}>
      <T role="label" tone="soft" style={r.setName}>{`Set ${index + 1}`}</T>
      {set.weight === null ? <T role="body" tone="soft">{row.move.tool === 'band' ? 'Light band' : 'Bodyweight'}</T> : (
        <Stepper testID={`set-${index}-weight`} value={`${set.weight}`} unit={unit} what={`weight for set ${index + 1}`} onStep={(by) => { const weight = stepWeight(set.weight as number, unit, by); onChange({ ...set, weight }, `Set ${index + 1} is now ${weight} ${unit}`); }} />
      )}
      <Stepper testID={`set-${index}-reps`} value={`${set.reps}`} unit={word} what={`${word} for set ${index + 1}`} onStep={(by) => { const reps = Math.max(per, set.reps + by * per); onChange({ ...set, reps }, `Set ${index + 1} is now ${reps} ${word}`); }} />
    </View>
  );
}
export function Stepper({ value, unit, what, onStep, testID }: { value: string; unit: string; what: string; onStep: (by: 1 | -1) => void; testID: string }) {
  const { c } = useLook();
  const button = (by: 1 | -1) => (
    <Pressable testID={`${testID}-${by > 0 ? 'more' : 'less'}`} accessibilityRole="button" accessibilityLabel={`${by > 0 ? 'More' : 'Less'} ${what}`} onPress={() => onStep(by)} hitSlop={4} style={({ pressed }) => [r.step, { backgroundColor: c.wash, opacity: pressed ? 0.6 : 1 }]}><Icon name={by > 0 ? 'plus' : 'minus'} size="inline" color={c.green} /></Pressable>
  );
  return <View style={r.stepper}>{button(-1)}<View style={r.stepText} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value} ${unit}`}><T role="voice" style={r.stepValue}>{value}</T><T role="label" tone="soft" style={r.center}>{unit}</T></View>{button(1)}</View>;
}

/* ---------------- keeping it, and the first session ---------------- */

export function Keep() {
  const f = useFlow(), { a } = f, { c } = useLook(), { kept, keep } = f;
  const first = useMemo(() => upcoming(a, new Date())[0], [a]), session = buildSession(first.session, a), health = a.areas.length > 0 || a.health === 'yes' || a.health === 'no';
  if (kept && !f.returning) return (
    <Page footer={<><Button testID="open-first-session" label="Look at the first session" onPress={() => f.open({ title: 'Your first session', testID: 'consult-confirm', body: <ConfirmStart /> })} /><Button testID="consult-done" kind="quiet" label="That’s all for today" onPress={() => f.open({ title: 'Until then', testID: 'consult-until', body: <><T role="voice">{`Your first session is planned for ${longDate(first.date)}. You’ll find it on Today, and nothing starts before you do.`}</T><T role="body" tone="soft">In the full app this opens Today.</T></> })} /></>}>
      <View style={[r.title, r.ready]}>
        <Spoken><T role="display" accessibilityRole="header">{a.name.trim() ? `Thank you, ${a.name.trim()}. Your plan is ready.` : 'Thank you. Your plan is ready.'}</T></Spoken>
        <Spoken order={1}><T role="voice">{`Your first session is planned for ${longDate(first.date)}${shouldCheckFirst(a) ? `, once ${toldToCheck(a) ? 'you’ve spoken with a clinician' : 'we’ve asked about your sore area'}` : ''}: ${session.name.toLowerCase()}, about ${minutesFor(session)} minutes.`}</T></Spoken>
        <Spoken order={2}><T role="body" tone="soft">{kept === 'account' ? 'Account creation would open here. This is a preview, so nothing was saved or sent.' : 'Your plan stays on this phone. You can save it to an account later.'} After a few weeks we’ll ask whether {signOf(a).phrase}, and adjust from there.</T></Spoken>
        {a.remind && a.remind !== 'none' ? <Spoken order={3}><T role="body" tone="soft" testID="kept-reminder">{`Reminder: ${remindWords(a)}.`}</T><TextLink testID="kept-change" label="Change the reminder" onPress={() => keep(null)} /></Spoken> : null}
      </View>
    </Page>
  );
  return (
    <Page footer={f.returning ? <Button testID="consult-continue" label="Done" onPress={f.next} /> : <><Button testID="keep-account" label="Save it to an account" onPress={() => keep('account')} /><Button testID="keep-phone" kind="quiet" label="Keep it on this phone" onPress={() => keep('phone')} /></>}>
      <View style={r.title}>
        <T role="question" accessibilityRole="header">Keep your plan</T>
        <T role="body" tone="soft">An account lets your plan and history follow you to another phone. It isn’t needed to begin.</T>
      </View>
      {health ? (
        <View style={r.section}>
          <Pressable testID="keep-health" accessibilityRole="switch" accessibilityState={{ checked: a.keepHealth }} aria-checked={a.keepHealth} accessibilityLabel="Keep my answers about my body and health with my plan" onPress={() => f.set({ keepHealth: !a.keepHealth })} style={[r.consent, { backgroundColor: c.wash }]}>
            <View style={r.fill}><T role="strong">Keep my health answers with the plan</T><T role="detail" tone="soft">{a.keepHealth ? 'They’ll be kept so future changes respect them. You can delete them at any time.' : 'Off. They shaped this plan and won’t be kept. We’d have to ask again before changing it.'}</T></View>
            <Switch on={a.keepHealth} />
          </Pressable>
        </View>
      ) : null}
      <View style={r.section}>
        <T role="heading" accessibilityRole="header">Would a reminder help?</T>
        <View style={r.reminders} accessibilityRole="radiogroup">
          <Answer testID="remind-morning" title="In the morning" detail="7:30 on training days" selected={a.remind === 'morning'} onPress={() => f.set({ remind: 'morning' })} />
          <Answer testID="remind-evening" title="In the evening" detail="5:30 on training days" selected={a.remind === 'evening'} onPress={() => f.set({ remind: 'evening' })} />
          <Answer testID="remind-none" title="No reminders" selected={a.remind === 'none'} onPress={() => f.set({ remind: 'none' })} />
        </View>
      </View>
    </Page>
  );
}
function Switch({ on }: { on: boolean }) {
  const { c, reduce } = useLook(), v = useSharedValue(on ? 1 : 0);
  useEffect(() => { v.value = withTiming(on ? 1 : 0, { duration: reduce ? 0 : 200, easing: rise }); }, [on, reduce, v]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(v.value, [0, 1], [c.raised, c.green]), borderColor: interpolateColor(v.value, [0, 1], [c.soft, c.green]) })), knob = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(v.value, [0, 1], [c.soft, c.onGreen]), transform: [{ translateX: v.value * 22 }] }));
  return <Reanimated.View style={[r.switch, track]}><Reanimated.View style={[r.knob, knob]} /></Reanimated.View>;
}

/** Names the session and everything in it before anything starts. */
export function ConfirmStart() {
  const f = useFlow(), { a } = f, { large } = useLook(), [seen, setSeen] = useState(false), session = buildSession('A', a), told = toldToCheck(a), wait = shouldCheckFirst(a);
  return (
    <>
      <View><T role="voice">{session.name}</T><T role="body" tone="soft">{`${sessionLine(session, a)}. ${count(session.rows.length)} exercises:`}</T></View>
      <View style={r.confirmList}>{session.rows.map((row) => <View key={row.key} style={large ? undefined : r.confirmRow}><T role="strong" style={r.fill}>{row.move.name}</T><T role="detail" tone="soft">{setsLine(row, a.unit).replace(', bodyweight', '').replace(' each hand', '')}</T></View>)}</View>
      {a.health === 'skipped' || a.health === null ? <T role="body" tone="soft">You skipped the health question. With a heart, kidney or metabolic condition, or chest discomfort, dizziness or unusual breathlessness, speak with your doctor first.</T> : null}
      {wait ? <Answer many testID="confirm-seen" title={told ? 'I’ve spoken with a clinician about starting' : `My ${areaNouns(a)}: nothing new, severe or getting worse, or a clinician has seen it`} selected={seen} onPress={() => setSeen(!seen)} /> : null}
      <Button testID="confirm-start" label="Start this session" disabled={wait && !seen} onPress={() => { f.close(); f.go('session'); }} />
      <Button testID="confirm-later" kind="quiet" label="Not now" onPress={f.close} />
    </>
  );
}

const r = StyleSheet.create({
  fill: { flex: 1 }, center: { textAlign: 'center' }, scroll: { paddingTop: space.s14, paddingBottom: space.s28, gap: space.s20 }, footer: { paddingHorizontal: gutter, paddingTop: space.s10, gap: space.s6 },
  title: { paddingHorizontal: gutter, gap: space.s6 }, ready: { gap: space.s18, paddingTop: space.s40 }, prepared: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, name: { flex: 1, minWidth: dim.record.name.minWidth, minHeight: dim.record.name.minHeight, borderBottomWidth: dim.record.name.borderBottomWidth, paddingVertical: space.s4 },
  letter: { paddingHorizontal: gutter, gap: space.s14 }, said: { textDecorationLine: 'underline', textDecorationStyle: 'solid', ...(Platform.OS === 'web' ? ({ whiteSpace: 'normal', textDecorationThickness: 1.5, textUnderlineOffset: 5 } as object) : null) }, warn: { borderRadius: dim.record.warn.borderRadius, padding: space.s16 },
  section: { paddingHorizontal: gutter, gap: space.s12 }, rule: { flexDirection: 'row', gap: space.s12, alignItems: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: space.s10, borderRadius: dim.record.undo.borderRadius, paddingLeft: space.s16, paddingRight: space.s6, paddingVertical: space.s4, marginVertical: space.s6 }, undoButton: { flexDirection: 'row', gap: space.s6, alignItems: 'center', minHeight: dim.record.undoButton.minHeight, paddingHorizontal: space.s12 },
  undoIdle: { minHeight: dim.record.undoIdle.minHeight, justifyContent: 'center' },
  dates: { paddingHorizontal: gutter, gap: space.s8 }, date: { width: dim.record.date.width, minHeight: dim.record.date.minHeight, borderRadius: dim.record.date.borderRadius, alignItems: 'center', justifyContent: 'center' },
  dateNumber: { marginVertical: dim.record.dateNumber.marginVertical }, dateDone: { height: dim.record.dateDone.height, justifyContent: 'center' }, dateLarge: { width: dim.record.dateLarge.width, paddingVertical: space.s8 }, stacked: { alignItems: 'flex-start', gap: space.s2 }, sessionHead: { paddingHorizontal: gutter, gap: space.s4 }, actions: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, edit: { gap: space.s12, paddingVertical: space.s10 },
  history: { paddingHorizontal: space.s14, paddingTop: space.s6 }, rows: { paddingHorizontal: gutter - 14, gap: space.s4 }, row: { borderRadius: dim.record.row.borderRadius, paddingHorizontal: space.s14 }, rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.s14, paddingVertical: space.s10 }, rowMark: { width: dim.record.rowMark.width, alignSelf: 'stretch', borderRadius: dim.record.rowMark.borderRadius },
  detail: { gap: space.s14, paddingBottom: space.s18 }, figure: { gap: space.s2 }, cues: { gap: space.s8 }, cue: { flexDirection: 'row', gap: space.s12, alignItems: 'baseline' }, cueNumber: { width: dim.record.cueNumber.width },
  sets: { gap: space.s8 }, setLine: { flexDirection: 'row', alignItems: 'center', gap: space.s8, justifyContent: 'space-between' }, setLineLarge: { flexWrap: 'wrap' }, setName: { minWidth: dim.record.setName.minWidth, flexShrink: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center' }, step: { width: dim.record.step.width, height: dim.record.step.height, borderRadius: dim.record.step.borderRadius, alignItems: 'center', justifyContent: 'center' }, stepText: { minWidth: dim.record.stepText.minWidth, alignItems: 'center' }, stepValue: { textAlign: 'center', marginBottom: dim.record.stepValue.marginBottom },
  swaps: { gap: space.s8 }, swap: { borderRadius: dim.record.swap.borderRadius, padding: space.s14, minHeight: dim.record.swap.minHeight }, consent: { flexDirection: 'row', alignItems: 'center', gap: space.s14, borderRadius: dim.record.consent.borderRadius, padding: space.s16 }, switch: { width: dim.record.switch.width, height: dim.record.switch.height, borderRadius: dim.record.switch.borderRadius, borderWidth: dim.record.switch.borderWidth, padding: dim.record.switch.padding }, knob: { width: dim.record.knob.width, height: dim.record.knob.height, borderRadius: dim.record.knob.borderRadius },
  reminders: { marginHorizontal: dim.record.reminders.marginHorizontal }, confirmList: { gap: space.s6 }, confirmRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.s12 },
});
