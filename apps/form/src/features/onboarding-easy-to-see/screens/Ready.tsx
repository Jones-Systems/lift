// The way into the first workout. Nothing here starts by itself: try one move, open the whole workout behind a clear
// question, or keep it for the first training day. Each is a full page of its own, with a way back.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { DAY_NAMES } from '../../shared/controls/model';
import { Thing, type ThingName } from '../art/Thing';
import { Say, useLook } from '../look';
import { buildPlan, INITIAL, soreWords, type Answers } from '../model';
import { BigButton, Glyph, Settle, Tile } from '../parts';
import { Big, many, Show, TextButton } from '../plan/bits';
import { Calendar } from '../plan/Calendar';
import { Celebrate } from '../plan/Celebrate';
import { plan as P, ready as R } from '../plan/plantokens';
import { Standing, Table } from '../plan/Table';
import { Trail } from '../plan/Trail';
import { TRY_COUNT, TryMove } from '../plan/TryMove';
import { tryables } from '../plan/tryable';
import { Waiting } from '../plan/Waiting';
import { focus, measure as M } from '../tokens';
import type { StepProps } from '../types';
import { URGENT } from '../urgent';

type Part = 'try' | 'done' | 'start' | 'save' | 'bye';
const PARTS: readonly Part[] = ['try', 'done', 'start', 'save', 'bye'];
const COUNT_WORDS = ['none', 'one', 'two', 'three'] as const;

export function ReadyStep({ a, set, ask, go, view, top, open }: StepProps) {
  const look = useLook();
  const { c } = look;
  const plan = buildPlan(a);
  const moves = tryables(a);
  const [at, setAt] = useState<Part | null>(() => PARTS.find((id) => open === `ready-${id}`) ?? null);
  const [pick, setPick] = useState(0);
  const [account, setAccount] = useState<string | null>(null);
  const day = a.days[0] ? DAY_NAMES[a.days[0]] : null;
  const show = (next: Part | null) => { setAt(next); view(next ? `ready-${next}` : null); top?.(); };
  const save = day ? `Save it for ${day}` : 'Save it for later';

  if (at === 'save') return <SavePage a={a} set={set} day={day} empty={!moves.length} onBye={(said) => { setAccount(said); show('bye'); }} />;
  if (at === 'bye') return <Goodbye a={a} day={day} empty={!moves.length} said={account} onOver={() => { set(INITIAL); go('hello'); }} />;
  // With every move resting there is nothing to try or start, whichever page was asked for.
  if (!moves.length) return <Waiting sore={soreWords(a.areas) || 'sore area'} ask={ask} onChange={() => go('care')} onSave={() => show('save')} />;

  const move = moves[pick % moves.length];
  if (at === 'try') {
    const other = moves.length > 1 ? moves[(pick + 1) % moves.length].name : null;
    return <TryMove key={move.name} move={move} other={other} onDone={() => show('done')} onStop={() => show(null)} onOther={() => setPick(pick + 1)} onUrgent={() => ask(URGENT)} />;
  }
  if (at === 'done') {
    return (
      <View style={s.page}>
        <Celebrate clip={move.clip} />
        <Big k={1.1} header align="center">{`That’s your first ${COUNT_WORDS[TRY_COUNT]}.`}</Big>
        <Say role="lead" align="center">{`${move.name}, ${TRY_COUNT} times. A solid start.`}</Say>
        <BigButton label={day ? `Save the rest for ${day}` : 'Save the rest for later'} onPress={() => show('save')} testID="ets-done-save" />
        <BigButton label="Start the whole workout" quiet onPress={() => show('start')} testID="ets-done-start" />
      </View>
    );
  }
  if (at === 'start') return <StartPage a={a} plan={plan} onNo={() => show(null)} />;

  const hero = Math.min(R.heroMax, look.width * R.hero, look.height * (look.small || look.zoom > 1.5 ? R.heroShort : look.roomy ? R.heroMid : R.heroTall));
  return (
    <View style={s.page}>
      <Big k={look.small && !look.roomy ? P.big : 1} header>Ready when you are.</Big>
      <View style={s.hero}><Show clip={move.clip} tool={move.tool} tone="peach" size={hero} reps={3} both={false} /></View>
      <Pressable testID="ets-ready-try" accessibilityRole="button" accessibilityLabel={`Try one move now. ${move.name}, about a minute`} onPress={() => show('try')}
        style={({ pressed }) => [s.tryIt, { backgroundColor: c.action, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <View style={s.fill}>
          <Big k={look.small ? P.name : P.big} color={c.onAction}>Try one move now</Big>
          <Say role="body" color={c.onAction}>{`${move.name}, about a minute`}</Say>
        </View>
        <Glyph name="next" size={M.help} color={c.onAction} weight={3} />
      </Pressable>
      <BigButton label="Start the whole workout" quiet onPress={() => show('start')} testID="ets-ready-start" />
      <Pressable testID="ets-ready-save" accessibilityRole="button" accessibilityLabel={day ? `${save}, with a reminder if you like` : save} onPress={() => show('save')}
        style={({ pressed }) => [s.later, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <Thing name="bell" size={R.bell} />
        <View style={s.shrink}>
          <Say role="strong" style={s.line}>{save}</Say>
          <Say role="small">{day ? 'With a reminder, if you like' : 'It keeps as long as you like'}</Say>
        </View>
      </Pressable>
    </View>
  );
}

/** The question before anything starts: what it is, how long it takes, and a path through every move in it. */
function StartPage({ a, plan, onNo }: { a: Answers; plan: ReturnType<typeof buildPlan>; onNo: () => void }) {
  const { c } = useLook();
  const [asked, setAsked] = useState(false);
  return (
    <View style={s.page} testID="ets-start">
      <View>
        <Big header>{`Start ${plan.title.charAt(0).toLowerCase()}${plan.title.slice(1)}?`}</Big>
        <Say role="lead">{`${plan.minutes} minutes, ${many(plan.moves.length, 'moves')}. Rest whenever you like.`}</Say>
      </View>
      {asked ? (
        <Settle from={1.06}><View style={[s.said, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth }]} accessibilityLiveRegion="polite" testID="ets-start-said">
          <Say role="strong" color={c.tileInk}>This is a preview, so nothing has started.</Say>
          <Say role="body" color={c.tileInk}>{`In the app, ${plan.moves[0].name.toLowerCase()} would open now and wait for you.`}</Say>
        </View></Settle>
      ) : null}
      <Trail moves={plan.moves} unit={a.unit} />
      <BigButton label="Start now" onPress={() => setAsked(true)} testID="ets-start-now" />
      <BigButton label="Not yet" quiet glyph={null} onPress={onNo} testID="ets-start-no" />
    </View>
  );
}

const REMIND: readonly { id: 'morning' | 'evening' | 'none'; title: string; detail: string; thing: ThingName }[] = [
  { id: 'morning', title: 'Morning', detail: '7:30', thing: 'sun' },
  { id: 'evening', title: 'Evening', detail: '5:30', thing: 'moon' },
  { id: 'none', title: 'No thanks', detail: 'Just the plan', thing: 'cushion' },
];
const PREVIEW = 'This is a preview, so no account was made.';

/** A big calendar page with the day on it, a reminder if they like, and where the plan is kept. */
function SavePage({ a, set, day, empty, onBye }: { a: Answers; set: StepProps['set']; day: string | null; empty: boolean; onBye: (said: string) => void }) {
  const { roomy, small } = useLook();
  // Three narrow tiles only while a whole word fits in each; otherwise they lie across the page, one under another.
  const across = roomy || small;
  const nudge = a.reminder === 'morning' ? '7:30 in the morning' : a.reminder === 'evening' ? '5:30 in the evening' : a.reminder === 'none' ? 'No reminder' : 'Your first workout';
  return (
    <View style={s.page} testID="ets-save">
      <Calendar band={empty ? 'Save my answers for' : 'Save it for'} day={day && !empty ? day : 'later'} line={day && !empty ? nudge : 'Whenever suits you'} bell={!!day && !empty && a.reminder !== 'none'} ring={a.reminder} />
      {day && !empty ? <>
        <Big k={P.name} header>Would a reminder help?</Big>
        <View style={across ? s.column : s.row}>
          {REMIND.map((item) => (
            <View key={item.id} style={across ? null : s.fill}>
              <Tile title={item.title} detail={item.detail} on={a.reminder === item.id} across={across} style={across ? null : s.fill} onPress={() => set({ reminder: item.id })} testID={`ets-remind-${item.id}`}
                art={<Thing name={item.thing} size={across ? R.choiceSmall : R.choice} />} />
            </View>
          ))}
        </View>
      </> : null}
      <Big k={P.name} header>{empty ? 'Keep your answers' : 'Keep your plan'}</Big>
      <Say role="body">Saving creates your account so your plan and history follow you. Until then, your answers stay on this phone.</Say>
      <BigButton label="Continue with Apple" glyph={null} onPress={() => onBye(`${PREVIEW} In the app, Apple’s sign-in would open first.`)} testID="ets-save-apple" />
      <BigButton label="Continue with email" glyph={null} quiet onPress={() => onBye(`${PREVIEW} In the app, you would type your email first.`)} testID="ets-save-email" />
      <TextButton label="Not now" onPress={() => onBye('No account was made. Your answers stay on this phone.')} testID="ets-save-later" />
    </View>
  );
}

/** The last page: the sun or the moon coming up behind the table, with everything standing ready. */
function Goodbye({ a, day, empty, said, onOver }: { a: Answers; day: string | null; empty: boolean; said: string | null; onOver: () => void }) {
  const look = useLook();
  const { c } = look;
  const [sure, setSure] = useState(false);
  const time = a.reminder === 'morning' ? ' at 7:30' : a.reminder === 'evening' ? ' at 5:30' : '';
  const size = Math.min(look.width * R.sky, look.height * (look.small || look.roomy ? R.sky * R.skyShort : R.skyShort));
  const thing = look.small ? R.thingSmall : R.thing;
  return (
    <View style={s.bye} testID="ets-bye">
      <Big k={1.1} header align="center">{empty ? 'See you when you’ve been checked.' : day ? `See you ${day}${time}.` : 'See you soon.'}</Big>
      <Say role="lead" align="center">{empty ? 'Your answers will be waiting.' : time ? 'Your phone asks you first before any reminder.' : 'Your plan is ready when you are.'}</Say>
      <View style={[s.sky, { marginBottom: size * R.skySink }]}><Risen><Thing name={a.reminder === 'evening' ? 'moon' : 'sun'} size={size} /></Risen></View>
      <Table low things={(['shoes', 'bottle', 'towel'] as const).map((name) => <Standing key={name} name={name} size={thing} />)}>
        <View style={s.last}>
          {said ? <Say role="body" align="center" testID="ets-save-said">{said}</Say> : null}
          {sure ? (
            <Settle from={1.05}><View style={[s.said, { backgroundColor: c.page.cream, borderColor: c.edge, borderWidth: c.edgeWidth }]} testID="ets-over-ask">
              <Say role="strong" align="center" accessibilityLiveRegion="polite">Start over? This clears your answers.</Say>
              <BigButton label="Keep my answers" glyph={null} onPress={() => setSure(false)} testID="ets-over-no" />
              <TextButton label="Yes, start over" onPress={onOver} testID="ets-over-yes" />
            </View></Settle>
          ) : <TextButton label="Start over" onPress={() => setSure(true)} testID="ets-start-over" />}
        </View>
      </Table>
    </View>
  );
}

function Risen({ children }: { children: ReactNode }) {
  const { still } = useLook();
  const low = useSharedValue(still ? 0 : 1);
  useEffect(() => { low.value = still ? 0 : withSpring(0, focus.spring); }, [low, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: R.rise * low.value }] }));
  return <Reanimated.View style={motion}>{children}</Reanimated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { gap: M.gap },
  shrink: { flexShrink: 1 },
  line: { textDecorationLine: 'underline' },
  hero: { alignItems: 'center' },
  later: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: M.gap, minHeight: M.target },
  tryIt: { flexDirection: 'row', alignItems: 'center', gap: M.tight, borderRadius: R.tryRadius, minHeight: R.tryMin, paddingHorizontal: M.wide - 4, paddingVertical: R.tryPad },
  said: { borderRadius: P.noteRadius, padding: M.gutter, gap: M.tight },
  row: { flexDirection: 'row', gap: M.tight },
  column: { gap: M.tight },
  bye: { flexGrow: 1, gap: M.tight },
  sky: { flexGrow: 1, alignItems: 'center', justifyContent: 'flex-end' },
  last: { gap: M.gap, paddingTop: M.gap },
});
