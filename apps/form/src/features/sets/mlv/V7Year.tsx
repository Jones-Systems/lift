// 7. A year at a time that never renews by itself. A month before it ends Form gives an honest account: what was used, what
// wasn't, and whether it would pay again. The page reads like an annual report, in sentences.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Back, Btn, Changed, DayEnd, Go, k, Page, Placeholder, T, Tap, useKept, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { date, fullDate, hasMembership, longDate, money, plus, TRIAL_DAYS, type Life } from './model';
import { u } from './tokens';

type Where = 'today' | 'account' | 'trip';
type Trip = { days: number; kit: 'none' | 'bands' | 'gym' };

function Screen({ life, send, opens }: VersionProps) {
  const [where, go] = useState<Where>(opens === 'limit' ? 'trip' : opens === 'home' || opens === 'back' ? 'today' : 'account'), [trips, setTrips] = useKept<Trip[]>('trips', opens === 'limit' ? [{ days: 7, kit: 'none' }, { days: 10, kit: 'none' }] : []);
  if (where === 'trip') return <TripPage life={life} send={send} trips={trips} setTrips={setTrips} onBack={() => go('today')} already={opens === 'limit'} />;
  if (where === 'account') return <Account life={life} send={send} onBack={() => go('today')} />;
  return <Today life={life} send={send} trips={trips} onTrip={() => go('trip')} onYear={() => go('account')} />;
}

function yearLine(l: Life): string {
  switch (l.stage) {
    case 'trial': return `Trying membership until ${date(l.firstCharge!)}`;
    case 'member': return `Member until ${fullDate(l.until!)}`;
    case 'problem': return `Your year has begun, payment by ${date(l.until!)}`;
    case 'ending': return `Your last year, until ${fullDate(l.until!)}`;
    default: return 'Your year with Form, free';
  }
}

function Today({ life, send, trips, onTrip, onYear }: { life: Life; send: VersionProps['send']; trips: readonly Trip[]; onTrip: () => void; onYear: () => void }) {
  const skin = useSkin(), last = trips.at(-1);
  useScreen('Today');
  return (
    <Page id="v7-today" gap={u[28]} foot={<DayEnd send={send} />}>
      <View style={k.tight}><T tone="soft">{longDate(life.day)}</T><T k="title" header>Legs and back</T><T k="lead">Back squat at 95 pounds, then Romanian deadlift, bent-over row and calf raise. About forty minutes.</T></View>
      {life.notice === 'back' ? <T k="lead">Welcome back. Your plan starts where you stopped, a little lighter for the first week. Your years here are kept.</T> : null}
      <Tap id="v7-trip" label="Plan around a trip" onPress={onTrip} style={s.row}><Icon name="calendar-days" size={u[24]} color={skin.action} /><View style={k.fill}><T k="strong">{last ? `Away for ${last.days} days` : 'Away soon?'}</T><T tone="soft">{last ? 'Your plan for the trip is in the week.' : 'Plan the days around a trip.'}</T></View><Go /></Tap>
      <Tap id="v7-year" label={yearLine(life)} onPress={onYear} style={s.row}><Icon name="chart-no-axes-combined" size={u[24]} color={life.stage === 'problem' ? skin.care : skin.action} /><View style={k.fill}><T k="strong" tone={life.stage === 'problem' ? 'care' : 'ink'}>{yearLine(life)}</T><T tone="soft">{hasMembership(life) ? 'See what it has been good for.' : 'What you did, and what you didn’t need.'}</T></View><Go /></Tap>
    </Page>
  );
}

const KIT = { none: 'No equipment', bands: 'Bands', gym: 'A hotel gym' } as const;
/** One trip a year is free. A second one is still planned to the end, for its first week. */
function TripPage({ life, send, trips, setTrips, onBack, already }: { already: boolean; life: Life; send: VersionProps['send']; trips: Trip[]; setTrips: (t: Trip[]) => void; onBack: () => void }) {
  const skin = useSkin(), member = hasMembership(life), [days, setDays] = useState(10), [kit, setKit] = useState<Trip['kit']>('none'), [made, setMade] = useState(already), second = !member && trips.length > (made ? 1 : 0);
  useScreen('A trip');
  return (
    <Page id="v7-trip-page" gap={u[24]} top={<Back label="Today" onPress={onBack} id="v7-back" />} foot={made ? <Btn id="v7-trip-done" label="Back to today" onPress={() => { send({ do: 'heard' }); onBack(); }} /> : <Btn id="v7-make" label="Make the plan" onPress={() => { setTrips([...trips, { days, kit }]); setMade(true); }} />}>
      <T k="title" header>{made ? `${days} days, planned` : 'How long are you away?'}</T>
      {!made ? (
        <>
          <View style={s.stepper}><Tap id="v7-days-less" label="Fewer days" onPress={() => setDays(Math.max(2, days - 1))} style={[s.round, { backgroundColor: skin.quiet }]}><Icon name="minus" size={u[24]} color={skin.ink} /></Tap><View style={s.number}><T k="huge">{String(days)}</T><T tone="soft">days</T></View><Tap id="v7-days-more" label="More days" onPress={() => setDays(Math.min(28, days + 1))} style={[s.round, { backgroundColor: skin.quiet }]}><Icon name="plus" size={u[24]} color={skin.ink} /></Tap></View>
          <View style={s.gap} accessibilityRole="radiogroup"><T k="strong">With</T>{(Object.keys(KIT) as Trip['kit'][]).map((x) => <Tap key={x} id={`v7-kit-${x}`} role="radio" on={kit === x} label={KIT[x]} onPress={() => setKit(x)} style={[s.kit, { backgroundColor: kit === x ? skin.tint : skin.quiet, borderRadius: skin.button }]}><T k="strong" style={k.fill}>{KIT[x]}</T>{kit === x ? <Icon name="check" size={u[22]} color={skin.action} /> : null}</Tap>)}</View>
        </>
      ) : (
        <Arrive style={s.gap}>
          <Changed text={`${KIT[kit]}. ${Math.ceil(days / 3)} short sessions, twenty minutes each.`} id="v7-trip-undo" onUndo={() => { setTrips(trips.slice(0, -1)); setMade(false); }} />
          <T k="lead">{second ? 'This is your second trip this year. One a year is free, and this one is made anyway: it’s yours.' : member ? 'It’s in your week. Your usual plan waits and goes on when you’re home.' : 'It’s in your week, and it’s your free trip for this year. Your usual plan waits and goes on when you’re home.'}</T>
          {second ? <View style={s.gap}><T>{life.since ? `From the next trip on, planning belongs to a year of membership, ${money(life.cents.year)}, paid once.` : `From the next one on, planning belongs to a year of membership. You can try it until ${date(plus(life.day, TRIAL_DAYS))}. No card, and it ends by itself.`}</T><Btn id="v7-try" kind="soft" label={life.since ? 'Have another year' : 'Try it for two weeks'} onPress={() => { if (life.since) send({ do: 'ask', ask: 'buy' }); else send({ do: 'try' }); }} /></View> : null}
          {member && trips.length > 1 ? <T>{`You’re trying membership until ${date(life.firstCharge ?? life.until!)}.`}</T> : null}
        </Arrive>
      )}
    </Page>
  );
}

/** The year, accounted for. Counts come from the sample; the advice is allowed to be "don't". */
function Account({ life, send, onBack }: { life: Life; send: VersionProps['send']; onBack: () => void }) {
  const skin = useSkin(), member = hasMembership(life), close = life.notice === 'account' && (life.stage === 'member' || life.stage === 'ending'), left = life.stage === 'left', trialEnd = life.stage === 'trial' && life.notice === 'reminder', [quiet, setQuiet] = useKept('year-quiet', false), [much, setMuch] = useState(!close);
  useScreen('Your year');
  const number = close || (left && life.since) ? '118' : life.stage === 'trial' ? (trialEnd ? '5' : '1') : life.stage === 'member' || life.stage === 'problem' ? '5' : '34';
  const what = close || (left && life.since) ? 'workouts this year' : life.stage === 'free' || left ? 'workouts since October, all free' : 'workouts with membership so far';
  return (
    <Page id="v7-account" gap={u[24]} top={<Back label="Today" onPress={onBack} id="v7-back" />} foot={close ? (
      <View style={s.gapSmall}>
        {quiet ? <Changed text="Fine. It ends by itself and Form won’t bring it up." id="v7-quiet-undo" onUndo={() => setQuiet(false)} /> : <Btn id="v7-let" label="Let it end" onPress={() => setQuiet(true)} />}
        <Btn id="v7-again" kind="soft" label={`Another year, ${money(life.cents.year)}`} onPress={() => send({ do: 'ask', ask: 'buy' })} />
      </View>
    ) : null}>
      <View><T k="huge" header>{number}</T><T k="lead">{number === '1' ? 'workout with membership so far' : what}</T></View>
      {life.stage === 'problem' ? (
        <View style={[s.box, { backgroundColor: skin.careTint, borderRadius: skin.radius }]}><T k="strong" tone="care">Apple couldn’t take the payment</T><T>{`Your year has begun anyway. There’s time until ${longDate(life.until!)} to put it right. Nothing is switched off before then.`}</T><Btn id="v7-card" label="Put the card right" onPress={() => send({ do: 'ask', ask: 'card' })} /></View>
      ) : null}
      {life.said ? <Changed text={life.said} /> : null}
      {close ? (
        <>
          <View style={[s.box, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T k="head" header>Would Form pay again?</T><T k="lead">On this year, no. The free app does what you’ve been using. With trips coming up, yes.</T><T>{`It ends by itself on ${longDate(life.until!)}.`}</T></View>
          <View style={s.gap}><T k="head" header>What membership did</T><T k="lead">Coach changed your week 9 times, mostly in spring. You planned 2 trips. Since August you’ve used neither.</T></View>
          <View style={s.gap}><T k="head" header>What you did yourself</T><T k="lead">Everything else: 118 workouts, 1,240 logged sets and a squat that went from 95 to 120 pounds.</T></View>
        </>
      ) : life.stage === 'trial' ? (
        <>
          <T k="lead">{trialEnd ? `Your two weeks end on ${longDate(life.firstCharge!)}. Nothing is charged, then or later, unless you choose a year yourself.` : `You’re trying membership until ${longDate(life.firstCharge!)}. There’s no card on file. It ends by itself.`}</T>
          <View style={s.gap}><T k="head" header>{trialEnd ? 'What you used' : 'What there is to try'}</T><T k="lead">{trialEnd ? 'Coach changed your week twice. You planned one trip. You didn’t open the program shelf.' : 'Coach changes your week when life does. Any trip gets a plan. All programs are open.'}</T></View>
          <View style={s.gapSmall}><Btn id="v7-buy" kind={trialEnd ? 'main' : 'soft'} label={`Have a year, ${money(life.cents.year)} once`} onPress={() => send({ do: 'ask', ask: 'buy' })} />{trialEnd ? (quiet ? <Changed text="Fine. It ends by itself on Tuesday." id="v7-quiet-undo" onUndo={() => setQuiet(false)} /> : <Btn id="v7-let" kind="soft" label="Let it end" onPress={() => setQuiet(true)} />) : null}</View>
        </>
      ) : member && life.stage !== 'problem' ? (
        <>
          <T k="lead">{`Your year runs until ${fullDate(life.until!)}. It was ${money(life.payments.filter((p) => p.ok).at(-1)?.cents ?? life.cents.year)}, paid once. It doesn’t renew, so there’s nothing to cancel.`}</T>
          <T k="lead">A month before it ends you get an honest account of what it did for you. Then you decide.</T>
          <T>Changed your mind already? Apple decides on refunds, and this takes you to the right page.</T>
          <Btn id="v7-refund" kind="bare" icon="external-link" label="Ask Apple about a refund" onPress={() => send({ do: 'ask', ask: 'refund' })} />
        </>
      ) : !member ? (
        <>
          <T k="lead">{left && life.since ? `Your year ended on ${date(life.notice === 'back' ? plus(life.day, -96) : life.day)}, as planned. Nothing was charged. Your plan, all your workouts and this account stay.` : left ? 'Your two weeks ended by themselves. Nothing was charged, and the week Coach made is still yours.' : 'You haven’t gone looking for anything that membership has. The free app is a complete one.'}</T>
          <Btn id="v7-much" kind="bare" icon={much ? 'chevron-up' : 'chevron-down'} label="What a year of membership is" onPress={() => setMuch(!much)} />
          {much ? <Arrive style={s.gap}><T k="lead">{`Coach changes your week when life does, every trip gets a plan, and all programs are open. ${money(life.cents.year)} for a year, paid once. It never renews by itself.`}</T>{life.since || left ? <Btn id="v7-again" kind="soft" label={`Have a year, ${money(life.cents.year)}`} onPress={() => send({ do: 'ask', ask: 'buy' })} /> : <Btn id="v7-try" kind="soft" label="Try it for two weeks, no card" onPress={() => send({ do: 'try' })} />}</Arrive> : null}
        </>
      ) : null}
      <View><Btn id="v7-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => send({ do: 'ask', ask: 'restore' })} /></View>
      <T k="note" tone="soft">History, logging, how to do each movement and when to stop are free, member or not. The counts are sample data.</T><Placeholder />
    </Page>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: u[16], justifyContent: 'flex-start', minHeight: u[64] }, gap: { gap: u[10] }, gapSmall: { gap: u[8] }, box: { padding: u[20], gap: u[10] },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, round: { width: u[64], height: u[64], borderRadius: u[32], alignItems: 'center' }, number: { alignItems: 'center' }, kit: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: u[18], minHeight: u[56], justifyContent: 'flex-start' },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `Your two weeks end on ${date(l.firstCharge!)}`, body: 'Nothing is charged. Here is what you used.' };
    case 'account': return { title: 'Your year, accounted for', body: `It ends on ${date(l.until!)} by itself. See whether it was worth it.` };
    case 'ended': return { title: l.since ? 'Your year has ended' : 'Your two weeks have ended', body: 'Nothing was charged. Everything you logged is here.' };
    case 'back': return { title: 'Your plan is where you left it', body: 'The first week starts a little lighter.' };
    default: return null;
  }
};
export const version = { title: '7. Refined: a year, honestly accounted for', skin: 'refined' as const, deal: { once: true, ownTrial: true, every: 'year' as const }, notice, Screen };
