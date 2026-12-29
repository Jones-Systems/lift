// 6. One sentence, one price. After a workout is saved, a quiet full screen says the whole thing in a single sentence. Its
// two open words can be tapped: what Form does for you, and how you pay. The sentence rewrites itself; there is no list.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EXTRAS, FIRST_CHARGE, FREE_LINE, money, PRICE, reminderDate, shortDate, yearlyTruth, type Extra } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, s as k, Standing, T, Tap, useSet } from './kit';
import { isMember, outcome } from './store';
import { LIFT, RING, ROUND, u } from './tokens';

/** What a membership does, as the middle of one sentence. */
const DOES: Record<Extra['id'], string> = { refit: 'refits your plan after every workout', coach: 'answers whenever you ask Coach', film: 'plays your own set beside the movement', small: 'finds six minutes for the small muscles' };
const ORDER: readonly Extra['id'][] = ['refit', 'coach', 'film', 'small'];

const OTHERS = [{ name: 'Floor press', did: '8 kg each, 3 sets' }, { name: 'One-arm row', did: '10 kg, 3 sets' }, { name: 'Romanian deadlift', did: '14 kg each, 2 sets' }, { name: 'Calf raise', did: '2 sets' }] as const;

export function V6() {
  const { state, send, look } = useSet(), member = isMember(state);
  const [does, setDoes] = useState(0);
  if (state.view === 'ask') return <Sentence does={does} setDoes={setDoes} />;
  return (
    <Page tabs="workout">
      <Head name="Workout" />
      <T r="title" header style={s.saved}>{member ? `Form now ${DOES[ORDER[does]]}.` : 'Saved. 35 minutes well spent.'}</T>
      <T c="soft">Full-body strength, 5 movements, 13 sets.</T>
      <View style={[s.heavy, { backgroundColor: look.surface, borderRadius: look.corner.panel }]}><T r="small" c="soft">Goblet squat</T><T r="number" size={36}>12 kg</T><T c="soft">Two more than last week, on all three sets.</T></View>
      <View style={s.rest}>{OTHERS.map((o) => <View key={o.name} style={k.between}><T size={16}>{o.name}</T><T size={16} c="soft">{o.did}</T></View>)}</View>
      {member ? <Standing style={s.gap} /> : (
        <View style={s.gap}>
          <T>{state.declined ? 'Your plan stays as it is. We will not ask after a workout again.' : 'Your workouts are always kept, whatever you pay.'}</T>
          <Link label={state.declined ? 'Read the sentence again' : 'What a membership adds'} testID="mpw-open" onPress={() => send({ type: 'open' })} />
        </View>
      )}
    </Page>
  );
}

function Sentence({ does, setDoes }: { does: number; setDoes: (n: number) => void }) {
  const { state, send, look, size, big, openInfo } = useSet(), [why, setWhy] = useState<'does' | 'price' | null>(null), monthly = state.billing === 'month', px = size.height < 700 || size.width < 380 ? 34 : 42;
  const id = ORDER[does], extra = EXTRAS.find((e) => e.id === id)!, mark = { textDecorationLine: 'underline' as const, textDecorationColor: look.accent, color: look.accent };
  const next = () => { setDoes((does + 1) % ORDER.length); setWhy('does'); };
  return (
    <Page bg={look.wash} center dock={outcome(state) ? <Answer style={{ backgroundColor: look.surface }} /> : (
      <View style={s.dock}>
        <View style={[k.pair, big && k.column]}>
          <Button plain label="Not now" testID="mpw-no" onPress={() => send({ type: 'decline' })} style={[big ? null : k.no, { backgroundColor: look.surface }]} />
          <Button label="Start free week" testID="mpw-yes" onPress={() => send({ type: 'buy' })} style={big ? null : k.yes} />
        </View>
        <Legal />
      </View>
    )}>
      <Head name="Membership" onClose={() => send({ type: 'decline' })} />
      <View style={s.middle}>
        <Appear key={`${id}:${state.billing}`} rise={u}>
          <T r="display" size={px} header testID="mpw-offer">
            {'Form '}<T r="display" size={px} style={mark}>{DOES[id]}</T>{', for '}<T r="display" size={px} style={mark}>{monthly ? `${money(PRICE.month)} a month` : `${money(PRICE.year)} a year`}</T>.
          </T>
        </Appear>
        <View style={s.dots}>{ORDER.map((x, i) => <Tap key={x} role="radio" on={i === does} label={DOES[x]} testID={`mpw-does-${x}`} onPress={() => { setDoes(i); setWhy('does'); }} style={s.dotTap}><View style={[s.dot, { backgroundColor: i === does ? look.accent : 'transparent', borderColor: look.accent }]} /></Tap>)}</View>
        <View style={[k.wrap, s.swaps]}>
          <Tap label="Say what else it does" testID="mpw-next" onPress={next} style={[s.swap, { backgroundColor: look.surface, borderRadius: look.corner.chip }]}><T r="strong" size={16}>What else</T></Tap>
          <Tap label={monthly ? 'Say it yearly' : 'Say it monthly'} testID="mpw-switch" onPress={() => { send({ type: 'bill', billing: monthly ? 'year' : 'month' }); setWhy('price'); }} style={[s.swap, { backgroundColor: look.surface, borderRadius: look.corner.chip }]}><T r="strong" size={16}>{monthly ? 'Yearly instead' : 'Monthly instead'}</T></Tap>
        </View>
      </View>
      <View style={s.fine}>
        <Appear key={why ?? 'free'} rise={0}><T live>{why === 'does' ? extra.line : why === 'price' ? yearlyTruth() : `Without it you keep: ${FREE_LINE.charAt(0).toLowerCase()}${FREE_LINE.slice(1)}`}</T></Appear>
        <T r="strong">{`Seven days free. First charge ${shortDate(FIRST_CHARGE)}, and a reminder on ${shortDate(reminderDate(state.remind))}.`}</T>
        <Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} />
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  saved: { marginTop: u * 6, marginBottom: u * 3 }, heavy: { marginTop: u * 7, padding: u * 5, gap: u, boxShadow: LIFT }, gap: { marginTop: u * 7, gap: u },
  rest: { marginTop: u * 5, gap: u * 2, paddingHorizontal: u * 4 }, dock: { gap: u * 1.5 }, middle: { gap: u * 2, marginTop: u * 4 }, dots: { flexDirection: 'row', marginLeft: -u * 4 }, dotTap: { alignItems: 'center' }, dot: { width: u * 2.5, height: u * 2.5, borderRadius: ROUND, borderWidth: RING * 0.75 },
  swaps: { columnGap: u * 2.5, rowGap: u * 2 }, swap: { paddingHorizontal: u * 4 }, fine: { gap: u * 2, marginTop: u * 5 },
});
