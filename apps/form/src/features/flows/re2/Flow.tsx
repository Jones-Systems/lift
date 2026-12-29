// Between sets, version RE2. One screen in two parts. Above: the movement while you lift, then one question while you rest.
// Below: the log, always in the same place, where an answer changes the next set in front of you with the reason and Undo.
import { useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { Covers, Ended, Paused } from './Covers';
import { blockOf, cueOf, INFO, lastDone, nextBlock, open, reduce, rowOf, screenOf, targetText, weightText, yours, type Action, type Felt, type Pain, type SetRow, type State } from './model';
import { Person } from './person/Person';
import { useRoom } from './room';
import { c, ms, s } from './tokens';
import { Button, Stepper, T, Tap } from './ui';

type Go = (a: Action) => void;
const clock = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

export function Flow({ initial }: { initial?: string }) {
  const [state, go] = useReducer(reduce, initial, open), name = screenOf(state);
  useEffect(() => { const id = setInterval(() => go({ type: 'tick' }), 1000); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    // A moment later, so it follows the gallery's own name for the page.
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*'), 0);
    return () => clearTimeout(id);
  }, [name]);
  return (
    <View style={s.fill} testID={`re2-screen-${name}`}>
      {state.phase === 'paused' ? <Paused s={state} go={go} /> : state.phase === 'finish' || state.phase === 'saved' ? <Ended s={state} go={go} /> : <Workout s={state} go={go} />}
      {state.cover ? <Covers s={state} go={go} /> : null}
    </View>
  );
}

function Workout({ s: st, go }: { s: State; go: Go }) {
  const room = useRoom(), still = useReduceMotion(), asking = st.phase === 'rest', light = useRef(new Animated.Value(asking ? 1 : 0)).current;
  useEffect(() => { Animated.timing(light, { toValue: asking ? 1 : 0, duration: still ? 0 : ms.tone, useNativeDriver: false }).start(); }, [asking, light, still]);
  // With large text the log starts below the edge of the screen, so an answer brings the change it made into view.
  const page = useRef<ScrollView | null>(null), said = asking ? st.change?.text : undefined;
  useEffect(() => { if (said && room.large) page.current?.scrollToEnd({ animated: !still }); }, [said, room.large, still]);
  const [on, down] = asking ? [c.ink, c.quietDown] : [c.onDeep, c.onDeepDown];
  return (
    <Animated.View style={[s.fill, { backgroundColor: light.interpolate({ inputRange: [0, 1], outputRange: [c.deep, c.quiet] }) }]}>
      <ScrollView ref={page} contentContainerStyle={s.above} bounces={false}>
        <View style={[s.above, { paddingTop: room.top }]}>
          <Head s={st} go={go} on={on} />
          {asking ? <Question s={st} go={go} across={!room.tall && !room.large} /> : <Movement s={st} large={room.large} />}
          <View style={[s.ways, room.large && s.waysLarge]}>
            <Tap onPress={() => go({ type: 'open', cover: 'hurts' })} testID="re2-hurts-open" style={s.way} down={down}><T as="strong" color={on}>Something hurts</T></Tap>
            <Tap onPress={() => go({ type: 'open', cover: 'stop' })} testID="re2-stop-open" style={s.way} down={down}><T as="strong" color={on}>I need to stop</T></Tap>
          </View>
        </View>
        <Log s={st} go={go} bottom={room.bottom} large={room.large} />
      </ScrollView>
    </Animated.View>
  );
}

function Head({ s: st, go, on }: { s: State; go: Go; on: string }) {
  const at = lastDone(st), asking = st.phase === 'rest', move = asking && at ? st.blocks[at.block].move : blockOf(st).move, instead = blockOf(st).insteadOf, next = nextBlock(st);
  return (
    <View style={s.head}>
      <View style={s.headWords}>
        <T as="head" color={on} accessibilityRole="header">{INFO[move].name}</T>
        <T as="note" color={asking ? c.soft : c.onDeepSoft}>{st.lastSet ? 'Last set today' : asking ? 'Resting' : instead ? `Instead of ${INFO[instead].plain}` : next ? `Then ${INFO[next.move].plain}` : 'Last movement today'}</T>
      </View>
      {st.phase !== 'set' && st.rest > 0 ? <Tap onPress={() => go({ type: 'more-rest' })} testID="re2-more-rest" label="Rest 30 seconds longer" style={s.more} down={asking ? c.quietDown : c.onDeepDown}><T as="strong" color={on}>+30 s</T></Tap> : null}
      {st.phase !== 'set' ? <View style={s.clock} accessible accessibilityRole="timer" accessibilityLabel={st.rest > 0 ? `${st.rest} seconds of rest left` : 'Rest is over'}>
        {st.rest > 0 ? <T as="clock" color={on} style={s.tabular}>{clock(st.rest)}</T> : <T as="strong" color={on}>Rest is over</T>}</View> : null}
    </View>
  );
}

type Answer = { id: Felt | Pain; word: string; means: string };
const FELT: readonly Answer[] = [{ id: 'easy', word: 'Easy', means: 'Plenty left' }, { id: 'right', word: 'Right', means: '1 or 2 left' }, { id: 'hard', word: 'Hard', means: 'Nothing left' }];
const PAIN: readonly Answer[] = [{ id: 'fine', word: 'No', means: 'It’s fine' }, { id: 'same', word: 'Same', means: 'As before' }, { id: 'worse', word: 'Worse', means: 'Hurts more' }];
/** How a finished set is named among the others. */
const wordOf = (r: SetRow): string => FELT.find((a) => a.id === r.felt)?.word ?? (r.pain ? (r.pain === 'fine' ? 'Fine' : 'Hurt') : 'Done');

function Question({ s: st, go, across }: { s: State; go: Go; across: boolean }) {
  const at = lastDone(st); if (!at) return null;
  const did = st.blocks[at.block].rows[at.row], { move } = st.blocks[at.block], pain = st.checking, chosen = pain ? did.pain : did.felt, title = pain ? 'Does it still hurt?' : 'How did that feel?';
  const where = pain && st.hurt?.place && st.hurt.place !== 'other' ? `${yours(st.hurt.place).replace('y', 'Y')}, after set` : 'Set';
  const other = pain ? undefined : st.change?.other, felt = did.felt, up = felt === 'easy';
  return (
    <View style={s.ask}>
      <View style={s.askWords}>
        <T as="title" accessibilityRole="header">{title}</T>
        <T color={c.soft}>{`${where} ${at.row + 1}: ${targetText(did, move)}`}</T>
      </View>
      <View style={across ? s.answersAcross : s.answers} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {(pain ? PAIN : FELT).map((a) => {
          const on = chosen === a.id, middle = across ? s.middle : null;
          return (
            <Tap key={a.id} role="radio" on={on} testID={`re2-${a.id}`} label={`${a.word}. ${a.means}`} fill={on ? c.green : c.paper} down={on ? c.greenDown : c.quietDown} style={across ? s.answerAcross : s.answer}
              onPress={() => go(pain ? { type: 'pain', pain: a.id as Pain } : { type: 'felt', felt: a.id as Felt })}>
              <T as="answer" color={on ? c.paper : c.ink} style={middle}>{a.word}</T><T as="note" color={on ? c.quiet : c.soft} style={middle}>{a.means}</T>
            </Tap>
          );
        })}
      </View>
      <View style={s.other}>
        {other && felt ? <Tap onPress={() => go({ type: 'felt', felt, by: other })} testID="re2-other" style={s.otherTap} fill={c.quietDown} down={c.changed}><T as="strong">{other === 'reps' ? `2 ${up ? 'more' : 'fewer'} reps instead` : `${INFO[move].step} lb ${up ? 'more' : 'less'} instead`}</T></Tap> : null}
      </View>
    </View>
  );
}

function Movement({ s: st, large }: { s: State; large: boolean }) {
  const still = useReduceMotion(), { move } = blockOf(st), [show, setShow] = useState({ move, times: still ? 0 : 1, playing: !still });
  // A new movement is shown twice and then stands still. With reduced motion it waits to be asked.
  useEffect(() => { setShow((was) => (was.move === move ? was : { move, times: still ? 0 : was.times + 1, playing: !still })); }, [move, still]);
  return (
    <>
      <Person move={move} label={`A person doing a ${INFO[move].plain}`} showing={show.times} still={still} style={large ? s.stageLarge : s.stage} onStopped={() => setShow((was) => ({ ...was, playing: false }))} />
      <View style={[s.cue, large && s.cueLarge]}>
        <T as="strong" color={c.onDeep} style={large ? s.cueWordsLarge : s.cueWords}>{cueOf(move, st.row)}</T>
        {/* Its place is kept while the movement plays, so the cue never re-wraps. */}
        <Tap disabled={show.playing} onPress={() => setShow((was) => ({ move, times: was.times + 1, playing: true }))} testID="re2-show" style={[s.again, show.playing && s.gone]} fill={c.onDeepQuiet} down={c.onDeepDown}><T as="strong" color={c.onDeep}>Show me</T></Tap>
      </View>
    </>
  );
}

function Log({ s: st, go, bottom, large }: { s: State; go: Go; bottom: number; large: boolean }) {
  const block = blockOf(st), { move } = block, fixing = st.fixing !== null, at = st.fixing ?? st.row, row = block.rows[at], was = fixing ? undefined : st.change?.was, fresh = st.phase !== 'set' && st.row === 0;
  const prev = block.rows[st.row - 1], more = prev ? (row.weight ?? 0) - (prev.weight ?? 0) : 0;
  const plan = st.phase === 'set' ? (more ? `${Math.abs(more)} lb ${more > 0 ? 'more' : 'less'} than set ${st.row}` : `Set ${at + 1} of ${block.rows.length}`) : fresh ? `Next: ${INFO[move].plain}` : `Set ${at + 1} of ${block.rows.length} is next`;
  return (
    <View style={[s.panel, { paddingBottom: bottom }]} testID="re2-log">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
        {block.rows.map((r, i) => {
          const on = i === at, state = r.done ? wordOf(r) : i === st.row ? (st.phase === 'set' ? 'Now' : 'Next') : r.weight === null ? `${r.reps} reps` : `${r.weight} lb`;
          return (
            <Tap key={i} disabled={!r.done && !(fixing && i === st.row)} onPress={() => go({ type: 'fix', row: r.done && i !== st.fixing ? i : null })} testID={`re2-set-${i + 1}`} style={[s.set, large && s.setLarge]} fill={on ? c.quiet : c.clear} on={on}
              label={`Set ${i + 1}, ${r.done ? `${targetText(r, move)}, ${state}` : state}`} hint={r.done ? 'Correct this set' : undefined}>
              <T as="note" color={on || r.done ? c.ink : c.soft}>{`Set ${i + 1}`}</T><T as="note" color={c.soft} numberOfLines={1}>{state}</T>
            </Tap>
          );
        })}
      </ScrollView>
      <View style={s.slot} accessibilityLiveRegion="polite">
        <T as={st.change && !fixing ? 'strong' : 'body'} style={s.slotWords} testID="re2-reason">{fixing ? `Correct what you did in set ${at + 1}` : st.change?.text ?? plan}</T>
        {st.change?.undo && !fixing ? <Tap onPress={() => go({ type: 'undo' })} testID="re2-undo" style={s.undo} fill={c.changed}><T as="strong" color={c.green}>Undo</T></Tap> : null}
      </View>
      <View style={[s.steppers, large && s.steppersLarge]}>
        <Stepper testID="re2-reps" name="reps" value={row.reps} unit={row.reps === 1 ? 'rep' : 'reps'} was={was && was.reps !== row.reps ? `was ${was.reps}` : undefined} onStep={(by) => go({ type: 'step', field: 'reps', by })} />
        <Stepper testID="re2-weight" name="weight" value={row.weight} word={row.weight === null ? 'Bodyweight' : undefined} unit={INFO[move].each ? 'lb each' : 'lb'} was={was && was.weight !== row.weight ? `was ${was.weight ?? weightText(null)}` : undefined} onStep={(by) => go({ type: 'step', field: 'weight', by })} />
      </View>
      {fixing ? <Button testID="re2-fixed" onPress={() => go({ type: 'fix', row: null })}>{`Save set ${at + 1}`}</Button>
        : st.phase === 'set' ? <Button testID="re2-done" onPress={() => go({ type: 'done' })}>{`Done, ${rowOf(st).reps} ${rowOf(st).reps === 1 ? 'rep' : 'reps'}`}</Button>
          : <Button testID="re2-start" onPress={() => go({ type: 'start' })}>{fresh ? `Start ${INFO[move].plain}` : `Start set ${st.row + 1}`}</Button>}
    </View>
  );
}
