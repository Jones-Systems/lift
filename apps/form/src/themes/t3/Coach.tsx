// The demo coach: ready-made answers in notes of paper, always labelled as a demo. The box to write in never leaves the
// screen.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, type TextInput as Input, type TextStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { COACH_HELLO, COACH_OPENERS, coachReply, doneCount, exerciseOf, isSaved, plural, sessionWorkout, todayWorkout, totalSets, type ChatEntry, type Session, type Workout } from '../t3t4-core/model';
import { RevealArea, useRevealHub } from '../t3t4-core/reveal';
import { Bloom, Bouquet, flowerOf, vaseOf } from './flowers';
import { Button, Icon, Lay, Paper, pebblePath, Press, RoundButton, Txt } from './kit';
import { useSheet } from './stage';
import { c, size, sp, type } from './tokens';
import { useBigText } from './WorkoutPaper';
import { SwapFor } from './WorkoutSheets';
import { innerName } from './WorkoutWords';

/** What the coach's answer was about, so the right next steps can sit under it. */
type Topic = 'unwell' | 'short' | 'rest' | 'swap' | 'weight' | 'other';
function topicOf(reply: string): Topic {
  if (/medical help/.test(reply)) return 'unwell';
  if (/first three/.test(reply)) return 'short';
  if (/^A rest/.test(reply)) return 'rest';
  if (/swap this one/.test(reply)) return 'swap';
  return /^Pick a weight/.test(reply) ? 'weight' : 'other';
}
/** True when shortening would still take something away. */
function canShorten(workout: Workout, session: Session | null): boolean {
  const begun = (index: number) => workout.items[index].sets.some((_, set) => session?.done[`${workout.items[index].uid}:${set}`]);
  return workout.items.some((row, i) => !begun(i) && (i > 2 || row.sets.length > 2));
}

export function Coach() {
  const { state, act, reduceMotion } = useDemo();
  const { compact } = useRoom();
  const large = useBigText();
  const hub = useRevealHub();
  const scroller = useRef<ScrollView>(null);
  const { chat, session } = state;
  const fresh = chat.length === 0;
  const live = !!session && session.phase !== 'finished';
  const hello = large ? COACH_HELLO.replace(/:.*/, '.') : COACH_HELLO;
  const asked = chat.filter((entry) => entry.who === 'you').at(-1)?.text;
  const say = (text: string) => {
    act({ type: 'ask', text });
    // Someone who feels unwell mid-workout should not have to stop the clock as well.
    if (live && topicOf(coachReply(text, live)) === 'unwell') act({ type: 'pause', now: Date.now() });
  };
  // The newest answer and what can be done about it stay in view. With very large text the two do not fit together, so a
  // new answer is brought to its first line instead and read from the top.
  const answered = useRef(-1);
  const placed = (id: number, y: number) => {
    if (!large || answered.current === id) return;
    answered.current = id;
    requestAnimationFrame(() => scroller.current?.scrollTo({ y: Math.max(0, y - sp[8]), animated: !reduceMotion }));
  };
  return (
    <View testID="t3-coach" style={s.fill}>
      <RevealArea hub={hub}>
        <ScrollView ref={scroller} style={s.fill} contentContainerStyle={[s.talk, fresh && s.spread]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={hub.notify}
          onContentSizeChange={() => { if (!fresh && !large) scroller.current?.scrollToEnd({ animated: !reduceMotion }); }}>
          <View style={s.hello}>
            {large ? null : <Portrait dim={compact ? 84 : 104} />}
            <Lay turn={1} from={sp[14]} style={s.fill}>
              <Paper color={c.paper} seed={6} r={28} wander={3} style={s.first}>
                <Txt role="noteStrong" color={c.leaf} aria-hidden>Demo coach, sample replies</Txt>
                <Txt role={compact || large || !fresh ? 'aside' : 'heading'} accessibilityRole="header" accessibilityLabel={`Demo coach: ${hello}`}>{hello}</Txt>
              </Paper>
            </Lay>
          </View>
          {fresh ? (
            <>
              {live || large ? null : <TodayCard />}
              <View style={s.stack}>
                {COACH_OPENERS.map((text, i) => (
                  <Lay key={text} order={i + 1} from={sp[14]} style={{ marginLeft: STEPS[i] * sp[14], marginRight: (2 - STEPS[i]) * sp[14] }}>
                    <Press label={text} onPress={() => say(text)}>
                      <Paper color={SLIPS[i % 2]} seed={i + 81} r={22} wander={3} style={[s.slip, compact && s.slipCompact]}><Txt role="strong" style={s.fill}>{text}</Txt><Icon name="chevron-right" size={20} color={c.soft} /></Paper>
                    </Press>
                  </Lay>
                ))}
              </View>
              {large && !live ? <TodayCard /> : null}
            </>
          ) : chat.map((entry, i) => <Note key={entry.id} entry={entry} last={i === chat.length - 1} onPlaced={placed} />)}
        </ScrollView>
      </RevealArea>
      {fresh || large || (compact && live) ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.strip} contentContainerStyle={s.stripRow} keyboardShouldPersistTaps="handled">
          {COACH_OPENERS.map((text, i) => (text === asked ? null : <Press key={text} label={text} onPress={() => say(text)}><Paper color={SLIPS[i % 2]} seed={i + 91} r={20} wander={2} lift={false} style={s.chip}><Txt role="noteStrong">{text}</Txt></Paper></Press>))}
        </ScrollView>
      )}
      <Ask onSay={say} />
    </View>
  );
}
/** The openers lie on each other like a small pile of notes, in two papers. */
const SLIPS = [c.blush, c.cream] as const;
const STEPS = [0, 2, 1, 2] as const;

/** Today's workout, one press away. It opens the workout; it never starts it. */
function TodayCard() {
  const { state, go } = useDemo();
  const { compact } = useRoom();
  const large = useBigText();
  const workout = todayWorkout(state);
  const saved = isSaved(state);
  const art = compact ? 64 : 104;
  return (
    <Lay order={1} from={sp[14]}>
      <Press label={`Today’s workout, ${workout.title}. ${saved ? 'Done' : `About ${workout.minutes} minutes`}. Opens it; nothing starts yet`} onPress={() => go('workout')}>
        <Paper color={c.butterPale} seed={77} r={30} wander={3} style={s.today}>
          {large ? null : <Bouquet items={workout.items} session={null} full={saved} width={art} height={art} vase={vaseOf(workout.title)} />}
          <View style={s.fill}>
            <Txt role="note" color={c.soft}>{saved ? 'Done today' : 'Today’s workout'}</Txt>
            <Txt role="strong">{workout.title}</Txt>
            <Txt role="note">{plural(workout.items.length, 'exercise')}, {workout.minutes} min</Txt>
          </View>
          <Icon name="chevron-right" size={22} color={c.soft} />
        </Paper>
      </Press>
    </Lay>
  );
}

/** One note, laid down flat. Yours sit on the right on coloured paper; the coach's follow on the left. */
function Note({ entry, last, onPlaced }: { entry: ChatEntry; last: boolean; onPlaced: (id: number, y: number) => void }) {
  const mine = entry.who === 'you';
  return (
    <View style={mine ? s.mine : s.theirs} onLayout={last ? (event) => onPlaced(entry.id, event.nativeEvent.layout.y) : undefined}>
      <Lay order={mine ? 0 : 3} turn={0} from={sp[24]}>
        <Paper color={mine ? c.terracotta : c.paper} seed={entry.id + 15} r={26} wander={3} style={s.note}>
          <View accessible accessibilityLabel={`${mine ? 'You' : 'Demo coach'}: ${entry.text}`} role="group">
            {mine ? null : <Txt role="noteStrong" color={c.leaf}>Demo coach</Txt>}
            <Txt color={mine ? c.onDark : c.ink}>{entry.text}</Txt>
          </View>
        </Paper>
      </Lay>
      {!mine && last ? <After topic={topicOf(entry.text)} /> : null}
    </View>
  );
}

/** What can be done about the coach's last note, most helpful first. */
function After({ topic }: { topic: Topic }) {
  const { state, act, go } = useDemo();
  const { open } = useSheet();
  const { session } = state;
  const live = !!session && session.phase !== 'finished';
  const workout = live ? sessionWorkout(state) : todayWorkout(state);
  const long = canShorten(workout, live ? session : null);
  const back = () => { act({ type: 'resume', now: Date.now() }); go('workout'); };
  const stop = () => { if (doneCount(session)) act({ type: 'finish', now: Date.now() }); else { act({ type: 'leave' }); go('today'); } };
  const shorten = () => act({ type: 'shorten', workoutId: workout.id });
  const swap = () => (live
    ? open('Something else?', <SwapFor workoutId={workout.id} index={session.item} onSwapped={back} />)
    : open('Which one feels off?', <PickOne />));
  const stopping = topic === 'unwell' || topic === 'rest';
  const done = !live && isSaved(state);
  return (
    <Lay order={5} turn={0} from={sp[14]} style={s.after}>
      {stopping && !long ? <Txt role="strong" color={c.leaf} accessibilityLiveRegion="polite" style={s.said}>Today is short now: {plural(workout.items.length, 'exercise')}, {plural(totalSets(workout), 'set')}.</Txt> : null}
      {live && stopping ? <Button style={s.whole} label="Finish here and rest" onPress={stop} /> : null}
      {stopping && long && !done ? <Button small style={s.whole} tone="leaf" label="Make today gentler" hint="Three exercises, two sets each" onPress={() => { shorten(); if (!live) go('workout'); }} /> : null}
      {topic === 'short' && !done ? <Button small style={s.whole} label={long ? 'Make it 20 minutes' : 'See the short workout'} onPress={() => { if (long) shorten(); if (live) back(); else go('workout'); }} /> : null}
      {topic === 'swap' && !done ? <Button small style={s.whole} tone="leaf" icon="repeat" label={live ? `Swap ${innerName(workout.items[session.item].exerciseId)}` : 'Swap an exercise'} onPress={swap} /> : null}
      {!live && topic === 'rest' ? <Button small style={s.whole} tone="quiet" label="See my plan" onPress={() => go('plan')} /> : null}
      {!live && topic === 'weight' ? <Button small style={s.whole} tone="quiet" label="See today’s workout" onPress={() => go('workout')} /> : null}
      {live && topic !== 'short' ? <Button small style={s.whole} tone="quiet" label="Back to my workout" onPress={back} /> : null}
    </Lay>
  );
}
function PickOne() {
  const { state } = useDemo();
  const { open } = useSheet();
  const workout = todayWorkout(state);
  return (
    <View style={s.pick}>
      {workout.items.map((row, i) => {
        const { name } = exerciseOf(row.exerciseId);
        return (
          <Press key={row.uid} label={`Swap ${name}`} onPress={() => open('Something else?', <SwapFor workoutId={workout.id} index={i} />)}>
            <Paper color={i % 2 ? c.cream : c.paper} seed={i + 101} r={26} wander={3} lift={false} style={s.pickRow}><Bloom index={flowerOf(row.exerciseId)} size={sp[48]} sets={row.sets.map(() => true)} /><Txt role="strong" style={s.fill}>{name}</Txt></Paper>
          </Press>
        );
      })}
    </View>
  );
}

const LINES = 4;
/** The writing box: it grows with what you write, up to four lines, and shows a clear painted edge while you do. */
function Ask({ onSay }: { onSay: (text: string) => void }) {
  const { fontScale } = useRoom();
  const [text, setText] = useState('');
  const [on, setOn] = useState(false);
  const input = useRef<Input>(null);
  const send = () => { if (!text.trim()) { input.current?.focus(); return; } onSay(text); setText(''); };
  const grow = Math.min(fontScale, 1.6);
  const words = { fontFamily: type.body.fontFamily, fontSize: type.body.fontSize * grow, lineHeight: type.body.lineHeight * grow };
  return (
    <View style={s.ask}>
      <Paper color={on ? c.terracotta : c.scrap} seed={19} r={28} wander={2} style={s.ring}>
        <Paper color={c.paper} seed={19} r={26} wander={2} lift={false} style={s.askPaper}>
          <View style={[s.write, { maxHeight: words.lineHeight * LINES + sp[12] }]}>
            {/* An unseen copy of the words sets the height; the box itself fills it. */}
            <Txt aria-hidden accessible={false} importantForAccessibility="no" style={[words, s.copy]}>{`${text || 'A'}\u200b`}</Txt>
            <TextInput ref={input} value={text} onChangeText={setText} multiline submitBehavior="submit" blurOnSubmit={false} onKeyPress={(event) => {
              const key = event.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean };
              if (key.key === 'Enter' && !key.shiftKey && !key.isComposing) { event.preventDefault(); send(); }
            }} onFocus={() => setOn(true)} onBlur={() => setOn(false)} returnKeyType="send" placeholder="Ask the demo coach" placeholderTextColor={c.soft} accessibilityLabel="Message the demo coach"
              allowFontScaling={false} style={[words, s.input]} testID="t3-coach-input" />
          </View>
          <RoundButton icon="send" label="Send" color={c.terracotta} ink={c.onDark} onPress={send} testID="t3-coach-send" />
        </Paper>
      </Paper>
    </View>
  );
}

/** The coach's portrait, painted small: a head and shoulders with some grey in the hair. */
function Portrait({ dim }: { dim: number }) {
  return (
    <View aria-hidden style={{ width: dim, height: dim }}>
      <Svg width={dim} height={dim} viewBox="0 0 100 100">
        <Path d={pebblePath(100, 100, 3, 0.05, 9)} fill={c.bluePale} />
        <Path d="M35 47 C31 30 38 16 52 16 C67 16 74 28 71 46 C70 54 69 60 71 66 C64 68 40 69 33 66 C36 60 36 54 35 47 Z" fill={c.hair} />
        <Path d="M14 97 C15 82 27 75 43 72 L61 72 C77 75 87 82 88 96 C70 101 32 101 14 97 Z" fill={c.leaf} />
        <Path d="M45 58 L44 73 C48 80 57 80 61 73 L60 58 Z" fill={c.skinFar} />
        <Path d="M44 72 C47 81 58 81 61 72 L66 74 C60 88 46 88 39 74 Z" fill={c.leafDeep} />
        <Path d="M40 41 C40 30 45 25 53 25 C62 25 66 31 66 41 C66 53 60 63 53 63 C46 63 40 53 40 41 Z" fill={c.skin} />
        <Path d="M38 44 C36 28 44 19 54 20 C64 20 70 29 68 45 C66 38 64 33 59 30 C52 35 44 34 41 37 C39 39 39 41 38 44 Z" fill={c.hair} />
        <Path d="M56 21.5 C48 22.5 40.5 27 38.5 37 M58 21.5 C65 23 69 31 69 41 M37 40 C36 48 37 57 36 64 M69.5 46 C69 54 68.5 59 69 65" stroke={c.edge} strokeWidth={2} strokeLinecap="round" fill="none" />
        <Path d="M54 23.5 C48 25 43.5 28 41 33 M62 25 C65.5 29 66.6 34 67 39 M39.4 50 C39 55 39 60 38.4 65" stroke={c.scrap} strokeWidth={0.8} strokeLinecap="round" fill="none" />
        <Path d="M43.5 41.5 C45 40.4 47.5 40.4 49 41.4 M56 41.4 C57.5 40.4 60 40.4 61.5 41.5" stroke={c.hair} strokeWidth={1.2} strokeLinecap="round" fill="none" />
        <Path d="M44.6 45 C46 44.2 47.4 44.2 48.6 45 M56.6 45 C58 44.2 59.4 44.2 60.6 45" stroke={c.ink} strokeWidth={1.5} strokeLinecap="round" fill="none" />
        <Path d="M53 44 C52.4 48 51.6 50.4 53.8 51" stroke={c.skinFar} strokeWidth={1.4} strokeLinecap="round" fill="none" />
        <Path d="M48.4 55.4 C51 57.4 55.4 57.4 58 55.2" stroke={c.terracottaDeep} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  talk: { paddingHorizontal: size.gutter, paddingTop: sp[8], paddingBottom: sp[16], gap: sp[14], flexGrow: 1 },
  spread: { justifyContent: 'space-between' },
  hello: { flexDirection: 'row', alignItems: 'center', gap: sp[6] },
  first: { paddingHorizontal: sp[18], paddingVertical: sp[14] },
  today: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[16], paddingVertical: sp[8], minHeight: sp[72] },
  stack: { gap: sp[2] },
  slip: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingHorizontal: sp[18], paddingVertical: sp[12], minHeight: size.touch + sp[4] },
  slipCompact: { paddingVertical: sp[10], minHeight: size.touch },
  mine: { alignItems: 'flex-end', paddingLeft: sp[48] },
  theirs: { alignItems: 'flex-start', paddingRight: sp[20] },
  note: { paddingHorizontal: sp[20], paddingVertical: sp[14] },
  after: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[12], marginRight: -sp[20] },
  whole: { maxWidth: '100%' },
  said: { width: '100%' },
  pick: { gap: sp[8] },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[14], paddingVertical: sp[6] },
  strip: { flexGrow: 0, flexShrink: 0 },
  stripRow: { gap: sp[8], paddingHorizontal: size.gutter, paddingVertical: sp[4] },
  chip: { minHeight: size.touch, paddingHorizontal: sp[16], justifyContent: 'center' },
  ask: { paddingHorizontal: size.gutter - sp[6], paddingTop: sp[6], paddingBottom: sp[8] },
  ring: { padding: sp[2] + 1 },
  askPaper: { flexDirection: 'row', alignItems: 'flex-end', gap: sp[8], paddingLeft: sp[18], paddingRight: sp[6], paddingVertical: sp[2] },
  write: { flex: 1, minWidth: 0, minHeight: size.touch, overflow: 'hidden' },
  copy: { opacity: 0, paddingVertical: sp[12] },
  input: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, color: c.ink, paddingVertical: sp[12], paddingHorizontal: 0, outlineStyle: 'none', textAlignVertical: 'top' } as unknown as TextStyle,
});
