// The three check-ins. Each opens with its safety words and an easier way, can be done now, answered from memory or
// skipped, and ends as one private mark. The words never say whether a mark is good.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../shared/icons';
import { Person } from './body/Person';
import { cue, readyCue } from './cue';
import { openCheck, useFlow } from './flow';
import {
  BALANCE_MEMORY, besideOf, canTry, nearby, checkFirst, checkOf, CHECKS, isReading, REACH_LEVELS, readingChange, readingText, RISE_MEMORY, withMark,
  type CheckId, type Feel, type Reading,
} from './model';
import { Title } from './questions';
import { gap, size } from './settings';
import { Track } from './track';
import { Button, Chips, Help, Opens, Ruler, Stops, Txt, Undo, useEnv } from './ui';
import { dim } from './tokens';

const LEAD_IN = 5, LENGTH = 30;

/* ---------------- the list ---------------- */

export function CheckList() {
  const { answers, go, update, before, undo } = useFlow(), [gone, setGone] = useState<CheckId | null>(null), { tone, big, look } = useEnv(), tall = big || look === 'easy';
  return (
    <>
      <Title lead="Each gives you a private mark to compare with later. It is never a score, an age or a pass."
        help={<Help title="About the check-ins" testID="on16-help-checks">{['They answer one question: where are you today? Your plan uses that to choose how many, how long and how high. A low note and, on most phones, a short vibration mark the start and the end.', 'They are not a medical test, and Form doesn’t compare you with anyone. You can do them now, answer from memory, add them later or leave them out.', 'The person you see is a 3D figure. Body by Dan Ulrich, Blender Studio, CC0. BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution 4.0 International.']}</Help>}>Three check-ins, if you like</Title>
      <View style={[s.list, { backgroundColor: tone.lift }]}>
        {CHECKS.map((c) => {
          const r = answers.checks[c.id], done = isReading(r), text = done ? readingText(c.id, r) : null;
          return (
            <View key={c.id} style={[s.item, tall && s.itemTall]}>
              <Pressable testID={`on16-open-${c.id}`} accessibilityRole="button" accessibilityLabel={`${c.name}. ${text ? `${text.value} ${text.unit}. ${text.detail}. Change` : r === 'skipped' ? 'Skipped' : c.takes}`} onPress={() => go(openCheck(c.id, answers))}
                style={({ pressed }) => [s.itemPress, tall && { flex: undefined, alignSelf: 'stretch' }, pressed && { opacity: dim.checks.inline.opacity }]}>
                <View style={[s.itemDot, { borderColor: done ? tone.mark : tone.soft, backgroundColor: done ? tone.mark : 'transparent' }]} />
                <View style={s.fill}>
                  <Txt role="heading">{c.name}</Txt>
                  <Txt role="small" soft>{text ? `${text.value}${text.unit ? ` ${text.unit}` : ''}\n${text.detail}` : r === 'skipped' ? 'Left out for now' : before && gone === c.id ? 'Removed' : canTry(c.id, answers) ? nearby(c.takes, answers) : 'From memory'}</Txt>
                </View>
                {done || (before && gone === c.id) ? null : <Icon name="chevron-right" size={24} color={tone.soft} />}
              </Pressable>
              {done ? <Undo label="Remove" testID={`on16-remove-${c.id}`} onPress={() => { const { [c.id]: _, ...rest } = answers.checks; update({ checks: rest }, true); setGone(c.id); }} /> : before && gone === c.id ? <Undo testID="on16-undo" onPress={undo} /> : null}
            </View>
          );
        })}
      </View>
      {checkFirst(answers) ? <Opens style={[s.note, { backgroundColor: tone.notice }]}><Txt role="small">Because of what you told Form about your health, the timed versions are left out. You can answer from memory, or come back after talking with a clinician.</Txt></Opens> : null}
    </>
  );
}

/* ---------------- one check-in ---------------- */

export function CheckReady({ id }: { id: CheckId }) {
  const { answers, go, update, next } = useFlow(), { tone, calm, big } = useEnv(), { height, width } = useWindowDimensions(), small = height < 620, c = checkOf(id), old = answers.checks[id], try_ = canTry(id, answers), reach = id === 'reach';
  const [easier, setEasier] = useState(isReading(old) && old.how === 'now' ? old.easier : false), [level, setLevel] = useState(isReading(old) && reach ? old.value : -1);
  const tall = big ? 190 : Math.max(130, Math.min(reach ? 300 : 330, height - (reach ? 640 : 565)));
  const memory = () => go({ screen: 'checks', check: id, phase: 'memory' }), skip = () => { update(withMark(answers, id, 'skipped')); next(); };
  // On a short phone the picture gives way: when to stop and the easier way both stand above the start button.
  const stop = c.safe[c.safe.length - 1], safety = (lines: readonly string[]) => (lines.length ? (
    <View style={s.safe} accessibilityLabel="Before you start">
      {lines.map((line) => <View key={line} style={s.safeRow}><Icon name="check" size={20} color={tone.mark} /><Txt role="small" style={s.fill}>{nearby(line, answers)}</Txt></View>)}
    </View>
  ) : null);
  const version = try_ || reach ? <Chips row single label="Version" testID={`on16-${id}-version`} options={[{ id: 'off', title: c.easier.off }, { id: 'on', title: c.easier.on }]} selected={[easier ? 'on' : 'off']} onToggle={(v) => setEasier(v === 'on')} /> : <Txt role="small" soft>The timed version is left out because of your last answers.</Txt>;
  const height_ = reach ? <Track labels={REACH_LEVELS.map((l) => l.short)} value={level} onChange={setLevel} testID="on16-reach-level" label="How high your arms go" /> : null;
  return (
    <CheckPage actions={(
      <>
        {reach ? <Button label="Keep this mark" disabled={level < 0} note="Choose a height first." testID="on16-keep" onPress={() => { update(withMark(answers, 'reach', { how: 'now', value: level, easier, feel: null })); next(); }} />
          : try_ ? <Button label={id === 'rise' ? 'Start 30 seconds' : 'Start the timer'} testID="on16-start-check" onPress={() => { begin(id, easier); readyCue(); go({ screen: 'checks', check: id, phase: 'doing' }); }} />
            : <Button label="Answer from memory" testID="on16-memory" onPress={memory} />}
        <View style={s.pair}>{try_ ? <Button kind="plain" label={width < 360 ? 'From memory' : 'Answer from memory'} testID="on16-memory" onPress={memory} /> : null}<Button kind="plain" label={width < 360 ? 'Skip it' : 'Skip this one'} testID="on16-skip-check" onPress={skip} /></View>
      </>
    )}>
      <View style={{ gap: gap.s4 }}>
        <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>{c.name}</Txt><Help title={c.name} testID={`on16-help-${id}`}>{[nearby(c.how, answers), c.tells, 'Form can’t see you or judge how you move. This isn’t a medical test.']}</Help></View>
        <Txt role="small" soft>{nearby(c.how, answers)}</Txt>
      </View>
      {small ? <>{safety([stop])}{height_}{version}{safety(c.safe.slice(0, -1))}</> : null}
      {small && !reach ? null : <Person move={c.move} mode={reach || calm ? 'still' : 'play'} at={reach ? REACH_LEVELS[level]?.at ?? 0 : 1} tone="paper" easier={easier} person="one" scene={id === 'balance' ? besideOf(answers) : undefined} turnable reduceMotion={calm} label={`${c.name}, shown by a person${easier ? `, ${c.easier.on.toLowerCase()}` : ''}`} style={{ height: tall, marginHorizontal: -size.gutter, marginVertical: -gap.s8 }} />}
      {small ? null : <>{height_}{version}{safety(c.safe)}</>}
      {reach ? <Txt role="small" soft accessibilityLiveRegion="polite">{level < 0 ? 'Choose the height that matches. Lower counts as much as higher.' : readingChange('reach', { how: 'now', value: level, easier, feel: null }, answers)}</Txt> : null}
    </CheckPage>
  );
}

/** A check-in page keeps its actions in reach at the bottom, like every other page. */
function CheckPage({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  const { big, look } = useEnv(), { height } = useWindowDimensions(), insets = useSafeAreaInsets(), inline = big || height < 500 || (height < 620 && look === 'easy');
  return (
    <View style={s.fill}>
      <ScrollView testID="on16-scroll" style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>{children}{inline ? <View style={s.actions}>{actions}</View> : null}</ScrollView>
      {inline ? null : <View style={[s.dock, { paddingBottom: insets.bottom + gap.s8 }]}>{actions}</View>}
    </View>
  );
}

/** The version chosen on the first page travels with the check-in until its mark is kept. */
const running: { id: CheckId; easier: boolean; /** Null until a check-in has ended. Nought is a real reading. */ value: number | null; seconds: number } = { id: 'rise', easier: false, value: null, seconds: 30 };
const begin = (id: CheckId, easier: boolean) => { running.id = id; running.easier = easier; running.value = null; running.seconds = 30; };

export function CheckDoing({ id }: { id: CheckId }) {
  const { go, answers } = useFlow(), { height } = useWindowDimensions(), { tone, calm } = useEnv(), [clock, setClock] = useState(-LEAD_IN), [paused, setPaused] = useState(false), drawn = useSharedValue(0), last = useRef(0), time = useRef(-LEAD_IN), begun = useRef(false), rise = id === 'rise', ready = clock < 0;
  const finish = (seconds: number) => { running.id = id; running.value = seconds; running.seconds = seconds; go({ screen: 'checks', check: id, phase: 'note' }); };
  const end = useRef(finish); end.current = finish;
  useEffect(() => {
    if (paused) { drawn.value = drawn.value; return undefined; }
    last.current = Date.now();
    const id_ = setInterval(() => {
      const now = Date.now(); time.current += (now - last.current) / 1000; last.current = now;
      if (time.current >= LENGTH) { clearInterval(id_); cue('end'); end.current(LENGTH); return; }
      if (time.current >= 0 && !begun.current) { begun.current = true; cue('start'); }
      setClock(time.current); const share = Math.max(0, time.current / LENGTH); drawn.value = calm ? share : withTiming(share, { duration: 120, easing: Easing.linear });
    }, 100);
    return () => clearInterval(id_);
  }, [paused, calm, drawn, rise]);
  const line = useAnimatedStyle(() => ({ width: `${drawn.value * 100}%` }));
  const shown = ready ? Math.ceil(-clock) : rise ? Math.ceil(LENGTH - clock) : Math.floor(clock);
  const stop = () => (ready ? go({ screen: 'checks', check: id, phase: 'ready' }) : finish(Math.max(0, Math.floor(clock))));
  return (
    <View style={s.doing}>
      <View style={s.clock} accessible accessibilityRole="timer" accessibilityLabel={ready ? `Starting in ${shown}` : rise ? `${shown} seconds left` : `${shown} seconds`}>
        <Txt role="heading" soft align="center">{ready ? (rise ? 'Sit toward the front.\nStarting in' : nearby('Stand tall by the counter.\nStarting in', answers)) : rise ? 'Stand up and sit down, counting each rise' : 'Seconds on one leg'}</Txt>
        <Txt role="clock" align="center" testID="on16-clock">{shown}</Txt>
        <Txt soft align="center">{ready ? ' ' : rise ? 'Go at a pace you could keep.' : 'The check-in ends by itself at 30.'}</Txt>
      </View>
      <View style={[s.time, { backgroundColor: tone.faint }]}><Reanimated.View style={[s.timeRun, { backgroundColor: tone.mark }, line]}><View style={[s.timeMark, { backgroundColor: tone.mark }]} /></Reanimated.View></View>
      <Pressable testID="on16-stop" accessibilityRole="button" accessibilityLabel={ready ? 'Not yet' : rise ? 'Stop here' : 'My foot is down'} onPress={stop} style={({ pressed }) => [s.stop, height < 620 && { minHeight: dim.checks.inline.minHeight, marginTop: 0 }, { backgroundColor: pressed ? tone.actionDown : tone.action }]}>
        <Txt role="title" color={tone.onAction} align="center">{ready ? 'Not yet' : rise ? 'Stop here' : 'My foot is down'}</Txt>
        <Txt role="small" color={tone.onAction} align="center">{ready ? 'Go back and take your time' : rise ? 'Any number is a starting point' : 'Tap anywhere on this panel'}</Txt>
      </Pressable>
      <Button kind="plain" icon={paused ? 'play' : 'pause'} label={paused ? 'Carry on' : 'Pause'} onPress={() => setPaused((p) => !p)} testID="on16-pause" />
    </View>
  );
}

const FEELS: readonly { id: Feel; title: string }[] = [{ id: 'light', title: 'Comfortable' }, { id: 'some', title: 'Some effort' }, { id: 'hard', title: 'Hard work' }];
export function CheckNote({ id }: { id: CheckId }) {
  const { answers, update, go, next } = useFlow(), { tone } = useEnv(), rise = id === 'rise', old = answers.checks[id], own = running.id === id && running.value !== null, kept = isReading(old) && old.how === 'now' ? old : null;
  // Form cannot see the person, so a count of rises starts blank. Seconds on one leg come from the clock.
  const [value, setValue] = useState<number | null>(own ? (rise ? null : running.value) : kept?.value ?? null), [feel, setFeel] = useState<Feel | null>(own ? null : kept?.feel ?? null);
  const easier = own ? running.easier : kept?.easier ?? false, seconds = own ? running.seconds : kept?.seconds ?? 30, reading: Reading | null = value === null ? null : { how: 'now', value, easier, feel, ...(rise && seconds !== 30 ? { seconds } : null) };
  const leave = () => { running.value = null; next(); };
  return (
    <CheckPage actions={(
      <>
        <Button label="Keep this mark" disabled={!reading} note="Set your count first." testID="on16-keep" onPress={() => { if (reading) update(withMark(answers, id, reading)); leave(); }} />
        <View style={s.pair}><Button kind="plain" icon="undo-2" label="Do it again" testID="on16-again" onPress={() => go({ screen: 'checks', check: id, phase: 'ready' })} /><Button kind="plain" label="Don’t keep it" onPress={leave} testID="on16-drop" /></View>
      </>
    )}>
      <Title lead={rise ? `In ${seconds} ${seconds === 1 ? 'second' : 'seconds'}. Slide the scale or use the buttons. A rough count is fine.` : 'Change it if you put your foot down earlier.'}>{rise ? 'How many times did you stand up?' : 'You stood for this long'}</Title>
      <Ruler testID="on16-count" blank={value === null} label={rise ? 'Number of rises' : 'Seconds'} value={value ?? (rise ? 10 : 15)} min={0} max={rise ? 40 : 30} spacing={20} onChange={setValue} unit={rise ? (value === null ? 'Set your count' : value === 1 ? 'rise' : 'rises') : value === 1 ? 'second' : 'seconds'} />
      <View style={{ gap: gap.s12 }}><Txt role="strong">How did it feel? <Txt soft>Optional</Txt></Txt><Chips row single label="How it felt" testID="on16-feel" options={FEELS} selected={feel ? [feel] : []} onToggle={(f) => setFeel(feel === f ? null : f)} /></View>
      <View style={s.change} accessibilityLiveRegion="polite"><View style={[s.changeLine, { backgroundColor: tone.mark }]} /><View style={s.fill}><Txt role="smallStrong">What this changes</Txt><Txt>{reading ? readingChange(id, reading, answers) : 'Your count sets how many rises your first set asks for.'}</Txt></View></View>
    </CheckPage>
  );
}

export function CheckMemory({ id }: { id: CheckId }) {
  const { answers, update, next } = useFlow(), c = checkOf(id), only = !canTry(id, answers), old = answers.checks[id], [value, setValue] = useState<number | null>(isReading(old) && old.how === 'memory' ? old.value : null);
  const options = id === 'rise' ? RISE_MEMORY : id === 'balance' ? BALANCE_MEMORY : REACH_LEVELS.map((l, i) => ({ value: i, easier: false, title: l.title }));
  const reading = (v: number): Reading => ({ how: 'memory', value: v, easier: options.find((o) => o.value === v)?.easier ?? false, feel: null });
  return (
    <CheckPage actions={<>
      <Button label="Keep this answer" disabled={value === null} note="Choose the closest one first." testID="on16-keep" onPress={() => { if (value !== null) update(withMark(answers, id, reading(value))); next(); }} />
      {only ? <Button kind="plain" label="Skip this one" testID="on16-skip-check" onPress={() => { update(withMark(answers, id, 'skipped')); next(); }} /> : null}
    </>}>
      <Title lead={only ? `Your best guess is enough. ${checkFirst(answers) ? 'The timed version waits until you’ve talked with a clinician.' : 'The timed version is left out because of dizziness or falls.'}` : 'Your best guess is enough. You can try the check-in another day.'}>{c.memory}</Title>
      <Stops testID={`on16-memory-${id}`} label={c.memory} value={value === null ? null : String(value)} onChange={(v) => setValue(Number(v))} options={options.map((o) => ({ id: String(o.value), title: o.title, below: <Opens><Txt soft>{readingChange(id, reading(o.value), answers)}</Txt></Opens> }))} />
    </CheckPage>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, list: { borderRadius: size.round, paddingVertical: gap.s8 }, item: { flexDirection: 'row', alignItems: 'center', paddingRight: gap.s4 }, itemTall: { flexDirection: 'column', alignItems: 'flex-end' }, itemPress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: gap.s12, paddingLeft: gap.s16, paddingRight: gap.s4, paddingVertical: gap.s12, minHeight: dim.checks.itemPress.minHeight }, itemDot: { width: dim.checks.itemDot.width, height: dim.checks.itemDot.height, borderRadius: dim.checks.itemDot.borderRadius, borderWidth: dim.checks.itemDot.borderWidth },
  note: { borderRadius: size.round, padding: gap.s20, gap: gap.s4 }, head: { flexDirection: 'row', alignItems: 'center', gap: gap.s12 }, page: { paddingHorizontal: size.gutter, paddingTop: gap.s16, paddingBottom: gap.s20, gap: gap.s16, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, dock: { paddingHorizontal: size.gutter, paddingTop: gap.s8, gap: gap.s4, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, safe: { gap: gap.s8 }, safeRow: { flexDirection: 'row', gap: gap.s12, alignItems: 'flex-start' }, actions: { gap: gap.s4 }, pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  doing: { flex: 1, gap: gap.s16 }, clock: { flex: 1, justifyContent: 'center', gap: gap.s4, minHeight: dim.checks.clock.minHeight }, time: { height: dim.checks.time.height, borderRadius: dim.checks.time.borderRadius, marginHorizontal: -size.gutter }, timeRun: { height: dim.checks.timeRun.height, borderRadius: dim.checks.timeRun.borderRadius, marginTop: dim.checks.timeRun.marginTop }, timeMark: { position: 'absolute', right: dim.checks.timeMark.right, top: dim.checks.timeMark.top, width: dim.checks.timeMark.width, height: dim.checks.timeMark.height, borderRadius: dim.checks.timeMark.borderRadius },
  change: { flexDirection: 'row', gap: gap.s16 }, changeLine: { width: dim.checks.changeLine.width, borderRadius: dim.checks.changeLine.borderRadius },
  stop: { borderRadius: dim.checks.stop.borderRadius, minHeight: dim.checks.stop.minHeight, alignItems: 'center', justifyContent: 'center', padding: gap.s24, gap: gap.s4, marginTop: gap.s12 },
});
