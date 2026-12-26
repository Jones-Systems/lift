// The way into the first workout. Nothing here starts by itself: try one move, open the whole workout behind a clear
// question, or keep it for the first training day. Each is a full page of its own, with a way back.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DAY_NAMES } from '../../shared/controls/model';
import { Thing, type ThingName } from '../art/Thing';
import { BigFigure } from '../figure/BigFigure';
import { Say, useLook } from '../look';
import { buildPlan, INITIAL, type Answers } from '../model';
import { BigButton, Glyph, RoundButton, Settle, Tile } from '../parts';
import { Big, setsWords, Show, TextButton, useSpot } from '../plan/bits';
import { Celebrate } from '../plan/Celebrate';
import { plan as P, ready as R } from '../plan/plantokens';
import { TRY_COUNT, TryMove } from '../plan/TryMove';
import { tryables } from '../plan/tryable';
import { measure as M } from '../tokens';
import type { StepProps } from '../types';
import { URGENT } from '../urgent';

type View_ = 'try' | 'done' | 'start' | 'save';
const COUNT_WORDS = ['none', 'one', 'two', 'three'] as const;

export function ReadyStep({ a, set, ask, go, view, top, open }: StepProps) {
  const look = useLook();
  const { c } = look;
  const plan = buildPlan(a);
  const moves = tryables(plan);
  const [at, setAt] = useState<View_ | null>(() => (['try', 'done', 'start', 'save'] as const).find((id) => open === `ready-${id}`) ?? null);
  const [pick, setPick] = useState(0);
  const move = moves[pick % moves.length];
  const day = DAY_NAMES[a.days[0] ?? 'mon'];
  const show = (next: View_ | null) => { setAt(next); view(next ? `ready-${next}` : null); top?.(); };

  if (at === 'try') {
    const other = moves.length > 1 ? moves[(pick + 1) % moves.length].name : null;
    return <TryMove key={move.name} move={move} other={other} onDone={() => show('done')} onStop={() => show(null)} onOther={() => setPick(pick + 1)} onUrgent={() => ask(URGENT)} />;
  }
  if (at === 'done') {
    return (
      <View style={s.page}>
        <Celebrate clip={move.clip} />
        <Big k={1.1} header align="center">{`You did ${COUNT_WORDS[TRY_COUNT]}!`}</Big>
        <Say role="lead" align="center">{`${move.name}, ${TRY_COUNT} times, on day one. That’s you started.`}</Say>
        <BigButton label={`Save the rest for ${day}`} onPress={() => show('save')} testID="ets-done-save" />
        <BigButton label="Start the whole workout" quiet onPress={() => show('start')} testID="ets-done-start" />
      </View>
    );
  }
  if (at === 'start') return <StartPage a={a} plan={plan} onNo={() => show(null)} />;
  if (at === 'save') return <SavePage a={a} set={set} day={day} onBack={() => show(null)} onOver={() => { set(INITIAL); go('hello'); }} />;

  const hero = Math.min(R.heroMax, look.width * R.hero, look.height * (look.small || look.roomy ? R.heroShort : R.heroTall));
  return (
    <View style={s.page}>
      <Big k={1} header>Ready when you are.</Big>
      <View style={[s.hero, { marginBottom: hero * -R.heroSink - M.gap }]}><Show clip={move.clip} bare={move.bare} tone="peach" size={hero} both={false} /></View>
      <Pressable testID="ets-ready-try" accessibilityRole="button" accessibilityLabel={`Try one move now. ${move.name}, about a minute`} onPress={() => show('try')}
        style={({ pressed }) => [s.tryIt, { backgroundColor: c.action, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <View style={s.fill}>
          <Big color={c.onAction}>Try one move now</Big>
          <Say role="body" color={c.onAction}>{`${move.name}, about a minute`}</Say>
        </View>
        <Glyph name="next" size={M.help} color={c.onAction} weight={3} />
      </Pressable>
      <BigButton label="Start the whole workout" quiet onPress={() => show('start')} testID="ets-ready-start" />
      <Pressable testID="ets-ready-save" accessibilityRole="button" accessibilityLabel={`Save it for ${day}, with a reminder if you like`} onPress={() => show('save')}
        style={({ pressed }) => [s.later, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <Thing name="bell" size={R.bell} />
        <View style={s.shrink}>
          <Say role="strong" style={s.line}>{`Save it for ${day}`}</Say>
          <Say role="small">With a reminder, if you like</Say>
        </View>
      </Pressable>
    </View>
  );
}

/** The question before anything starts: what it is, how long it takes and every move in it. */
function StartPage({ a, plan, onNo }: { a: Answers; plan: ReturnType<typeof buildPlan>; onNo: () => void }) {
  const look = useLook();
  const spot = useSpot();
  const { c, light } = look;
  const [asked, setAsked] = useState(false);
  return (
    <View style={s.page} testID="ets-start">
      <Big header>{`Start ${plan.title.charAt(0).toLowerCase()}${plan.title.slice(1)}?`}</Big>
      <Say role="lead">{`${plan.minutes} minutes, ${plan.moves.length} ${plan.moves.length === 1 ? 'move' : 'moves'}. Rest whenever you like.`}</Say>
      {asked ? (
        <Settle from={1.06}><View style={[s.said, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth }]} accessibilityLiveRegion="polite" testID="ets-start-said">
          <Say role="strong" color={c.tileInk}>This is a preview, so nothing has started.</Say>
          <Say role="body" color={c.tileInk}>{`In the app, ${plan.moves[0].name.toLowerCase()} would open now and wait for you.`}</Say>
        </View></Settle>
      ) : null}
      <View style={s.list}>
        {plan.moves.map((move, i) => (
          <View key={move.slot} style={s.item}>
            <View style={s.itemArt}>
              <View style={[s.itemSpot, { backgroundColor: light === 'sunny' ? c.page.cream : spot('sun') }]} />
              <BigFigure clip={move.clip} bare={move.tool === 'none'} size={R.listFigure} paused decorative />
            </View>
            <View style={s.fill}>
              <Say role="strong">{`${i + 1}. ${move.name}`}</Say>
              <Say role="small">{setsWords(move, a.unit)}</Say>
            </View>
          </View>
        ))}
      </View>
      <BigButton label="Start now" onPress={() => setAsked(true)} testID="ets-start-now" />
      <BigButton label="Not yet" quiet glyph={null} onPress={onNo} testID="ets-start-no" />
    </View>
  );
}

const REMIND: readonly { id: 'morning' | 'evening' | 'none'; title: string; detail: string; thing: ThingName }[] = [
  { id: 'morning', title: 'Morning', detail: '7:30', thing: 'sun' },
  { id: 'evening', title: 'Evening', detail: '5:30', thing: 'moon' },
  { id: 'none', title: 'No nudge', detail: 'Fine too', thing: 'cushion' },
];

function SavePage({ a, set, day, onBack, onOver }: { a: Answers; set: StepProps['set']; day: string; onBack: () => void; onOver: () => void }) {
  const { c, roomy } = useLook();
  const [said, setSaid] = useState<string | null>(null);
  const note = a.reminder === 'none' ? 'No reminder. Your plan will be here whenever you open form.'
    : a.reminder ? `${day} at ${a.reminder === 'morning' ? '7:30 in the morning' : '5:30 in the evening'}. Your phone asks you first before any reminder.` : 'Your phone asks you first before any reminder.';
  return (
    <View style={s.page} testID="ets-save">
      <View style={s.saveHead}>
        <View style={s.fill}><Big header>{`Save it for ${day}`}</Big></View>
        <RoundButton glyph="close" label="Back to Ready when you are" onPress={onBack} testID="ets-save-close" />
      </View>
      <Say role="lead">Would a nudge help?</Say>
      <View style={roomy ? s.column : s.row}>
        {REMIND.map((item) => (
          <Cell key={item.id} wide={roomy}>
            <Tile title={item.title} detail={item.detail} on={a.reminder === item.id} across={roomy} style={roomy ? null : s.fill} onPress={() => set({ reminder: item.id })} testID={`ets-remind-${item.id}`}
              art={<Thing name={item.thing} size={R.choice} />} />
          </Cell>
        ))}
      </View>
      <Settle key={a.reminder ?? 'unset'} from={1.05}><Say role="body" accessibilityLiveRegion="polite">{note}</Say></Settle>
      <Big k={P.name} header>Keep your plan</Big>
      <Say role="body">Saving creates your account so your plan and history follow you. Until then, your answers stay on this phone.</Say>
      {said ? <Settle key={said} from={1.06}><View style={[s.said, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth }]} testID="ets-save-said"><Say role="strong" color={c.tileInk} accessibilityLiveRegion="polite">{said}</Say></View></Settle> : null}
      <BigButton label="Continue with Apple" glyph={null} onPress={() => setSaid('This is a preview, so no account was made. In the app, Apple’s sign-in would open now.')} testID="ets-save-apple" />
      <BigButton label="Continue with email" glyph={null} quiet onPress={() => setSaid('This is a preview, so no account was made. In the app, you would type your email now.')} testID="ets-save-email" />
      <TextButton label="Not now" onPress={() => setSaid('That’s fine. No account was made, and your answers stay on this phone.')} testID="ets-save-later" />
      <TextButton label="Start over from the first page" onPress={onOver} testID="ets-start-over" />
    </View>
  );
}

function Cell({ wide, children }: { wide: boolean; children: ReactNode }) {
  return <View style={wide ? null : s.fill}>{children}</View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { gap: M.gap },
  shrink: { flexShrink: 1 },
  line: { textDecorationLine: 'underline' },
  hero: { alignItems: 'center' },
  later: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: M.gap, minHeight: M.target },
  tryIt: { flexDirection: 'row', alignItems: 'center', gap: M.tight, borderRadius: R.tryRadius, minHeight: R.tryMin, paddingHorizontal: M.wide, paddingVertical: R.tryPad },
  said: { borderRadius: P.noteRadius, padding: M.gutter, gap: M.tight },
  list: { gap: M.tight },
  item: { flexDirection: 'row', alignItems: 'center', gap: M.gap },
  itemArt: { width: R.listFigure, height: R.listFigure, alignItems: 'center', justifyContent: 'center' },
  itemSpot: { position: 'absolute', width: R.listSpot, height: R.listSpot, borderRadius: R.listSpot },
  saveHead: { flexDirection: 'row', alignItems: 'flex-start', gap: M.tight },
  row: { flexDirection: 'row', gap: M.tight },
  column: { gap: M.gap },
});
