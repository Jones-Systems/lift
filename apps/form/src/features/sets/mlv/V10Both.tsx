// 10. One switch shows the person's own app with and without membership, as a photo editor shows before and after. They look
// before joining, and they walk through the app as it will be before leaving. Looking never changes anything.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Arrive, Btn, Changed, DayEnd, k, Page, Placeholder, Sheet, T, Tap, useKept, useScreen, useSkin, type Said, type VersionProps } from './kit';
import { date, fullDate, hasMembership, longDate, MOVES, plus, price, standing, TODAY, TRIAL_DAYS, type Life, type MoveId } from './model';
import { u } from './tokens';

type View10 = 'with' | 'without';
type Tab = 'today' | 'week' | 'history';
const TABS: Record<Tab, string> = { today: 'Today', week: 'Week', history: 'History' };
/** The same change, made for you or made by you. */
const FIT = ['Leave out calf raise', 'Two sets each, not three', 'Rest 60 seconds'];

function Screen({ life, send, opens }: VersionProps) {
  const skin = useSkin(), member = hasMembership(life), mine: View10 = member ? 'with' : 'without';
  const [view, setView] = useState<View10>(opens === 'leaving' || opens === 'reminder' ? (mine === 'with' ? 'without' : 'with') : mine), [tab, setTab] = useState<Tab>('today'), [about, setAbout] = useState(opens === 'membership' || opens === 'problem' || (opens === 'notice' && life.notice === 'problem'));
  const [fit, setFit] = useKept<string[]>(`fit-${life.day}`, []), [fitting, setFitting] = useState(opens === 'limit');
  const looking = view !== mine, w = view === 'with', differs = tab === 'today' ? 3 : tab === 'week' ? 2 : 0;
  useScreen(`${TABS[tab]}, ${view} membership`);
  const end = life.next ?? life.until;
  return (
    <View style={k.fill}>
      <Page id="v10-app" gap={u[16]} foot={(
        <View style={s.foot}>
          {looking ? (
            <Arrive style={s.looking} from="none">
              <T k="note" tone="soft" style={k.center}>{member ? 'You’re only looking. Your app is with membership.' : 'You’re only looking. Your app is without.'}</T>
              {member && life.stage !== 'ending' ? <Btn id="v10-leave" kind="soft" label={`Make this my app from ${date(end!)}`} onPress={() => send({ do: 'ask', ask: 'stop' })} />
                : !member ? <Btn id="v10-join" label={life.since ? `Make this my app, ${price(life)}` : 'Have it like this, two weeks free'} onPress={() => { send({ do: 'ask', ask: life.since ? 'buy' : 'start' }); }} />
                  : <Btn id="v10-keep" kind="soft" icon="undo-2" label="Keep membership after all" onPress={() => send({ do: 'ask', ask: 'keep' })} />}
            </Arrive>
          ) : null}
          <View style={[s.switch, { backgroundColor: skin.quiet, borderRadius: skin.radius }]} accessibilityRole="radiogroup" accessibilityLabel="Your app">
            {(['without', 'with'] as const).map((x) => <Tap key={x} id={`v10-${x}`} role="radio" on={view === x} label={`${x === 'with' ? 'With membership' : 'Without'}${x === mine ? ', yours now' : ''}`} onPress={() => setView(x)} style={[s.half, { borderRadius: skin.button }, view === x && { backgroundColor: skin.sheet }]}><T k="strong" tone={view === x ? 'ink' : 'soft'} style={k.center}>{x === 'with' ? 'With' : 'Without'}</T><T k="note" tone={x === mine ? 'action' : 'soft'} style={k.center}>{x === mine ? 'Yours now' : x === 'with' ? 'Membership' : 'Free'}</T></Tap>)}
          </View>
        </View>
      )}>
        <Tap id="v10-about" label={`${standing(life)} Details`} onPress={() => setAbout(true)} style={s.standing}>
          <T k="note" tone={life.stage === 'problem' ? 'care' : 'soft'} style={k.fill}>{life.stage === 'trial' ? `Trying it until ${date(life.firstCharge!)}` : life.stage === 'problem' ? `Payment needed by ${date(life.until!)}` : life.stage === 'ending' ? `With membership until ${date(life.until!)}` : member ? `Next payment ${date(life.next!)}` : 'Free, for as long as you like'}</T><Icon name="info" size={u[22]} color={life.stage === 'problem' ? skin.care : skin.soft} />
        </Tap>
        <View style={s.tabs} accessibilityRole="tablist">{(Object.keys(TABS) as Tab[]).map((t) => <Tap key={t} id={`v10-tab-${t}`} role="tab" on={tab === t} label={TABS[t]} onPress={() => setTab(t)} style={[s.tab, { borderColor: tab === t ? skin.action : skin.line }]}><T k={tab === t ? 'title' : 'head'} tone={tab === t ? 'ink' : 'soft'}>{TABS[t]}</T></Tap>)}</View>
        {looking || w ? <T k="strong" tone="action" id="v10-differs">{!differs ? 'The same, with or without' : w ? `${differs} things here come with membership` : `${differs} things here you would do yourself`}</T> : null}
        {life.said ? <Changed text={life.said} /> : null}
        {tab === 'today' ? <Today w={w} life={life} fit={fit} setFit={setFit} fitting={fitting} setFitting={setFitting} looking={looking} /> : tab === 'week' ? <Week w={w} looking={looking} /> : <History life={life} />}
        {tab === 'today' && !looking ? <DayEnd send={send} kind="soft" /> : null}
      </Page>
      <Sheet open={about} onClose={() => setAbout(false)} id="v10-about-sheet"><About life={life} send={send} close={() => setAbout(false)} look={() => { setView('without'); setAbout(false); }} /></Sheet>
    </View>
  );
}

/** A line that differs is tinted, in the place it differs. */
function Differs({ on, looking, children }: { on: boolean; looking: boolean; children: ReactNode }) { const skin = useSkin(); return <Arrive style={on || looking ? [s.differs, { backgroundColor: on ? skin.tint : skin.quiet }] : s.plain} from="none">{children}</Arrive>; }

function Today({ w, life, fit, setFit, fitting, setFitting, looking }: { w: boolean; life: Life; fit: string[]; setFit: (f: string[]) => void; fitting: boolean; setFitting: (v: boolean) => void; looking: boolean }) {
  const skin = useSkin(), all = fit.length === FIT.length, moves = TODAY.filter((id: MoveId) => !(fit.includes(FIT[0]) && id === 'calf-raise')), sets = fit.includes(FIT[1]) ? 2 : 3;
  return (
    <View style={s.gap}>
      {life.notice === 'back' ? <T>Welcome back. Everything is as you left it. With shows what membership would add today.</T> : null}
      <Differs key={`a${w}`} on={w} looking={looking}><T k="strong">{w ? 'Warm-up fitted to today, 4 minutes' : 'Warm-up: the standard one, 6 minutes'}</T></Differs>
      <View style={s.lifts}>{moves.map((id) => <View key={id} style={s.lift}><T k="strong" style={k.fill}>{MOVES[id].name}</T><T>{`${sets} × ${MOVES[id].reps}`}</T><T k="head">{MOVES[id].lb ? `${MOVES[id].lb} lb` : 'Body'}</T></View>)}</View>
      <Differs key={`b${w}`} on={w} looking={looking}><T k="strong">{w ? 'Squat: 95 today, 100 on Thursday' : 'Squat: last time 95. You pick today’s'}</T></Differs>
      {all ? <Changed text="Today is 25 minutes." id="v10-undo" onUndo={() => { setFit([]); setFitting(false); }} />
        : !fitting ? <Tap id="v10-fit" label="Fit today into 25 minutes" onPress={() => { if (w && !looking) setFit(FIT); else setFitting(true); }} style={[s.differs, { backgroundColor: w ? skin.tint : skin.quiet }]}><View style={k.side}><T k="strong" style={k.fill}>Only 25 minutes today</T><T k="note" tone="soft">{w ? 'One tap' : 'Three taps'}</T></View></Tap>
          : <Arrive style={[s.differs, s.gap, { backgroundColor: skin.quiet }]}>
            <T k="strong">{looking ? 'With membership these three happen in one tap' : 'These three get you to 25 minutes. Tap each to do it.'}</T>
            {FIT.map((f, i) => { const has = fit.includes(f); return <Tap key={f} id={`v10-fit-${i}`} role="checkbox" on={has} off={looking} label={f} onPress={() => setFit(has ? fit.filter((x) => x !== f) : FIT.filter((x) => fit.includes(x) || x === f))} style={s.step}><View style={[s.box, { borderColor: skin.action, backgroundColor: has ? skin.action : skin.sheet }]}>{has ? <Icon name="check" size={u[18]} color={skin.onAction} /> : null}</View><T style={k.fill}>{f}</T></Tap>; })}
            <Btn id="v10-fit-close" kind="bare" label="Leave today as it is" onPress={() => { setFit([]); setFitting(false); }} />
          </Arrive>}
    </View>
  );
}

const WEEK: [string, string][] = [['Tuesday', 'Legs and back'], ['Thursday', 'Upper body'], ['Saturday', 'Whole body, short']];
function Week({ w, looking }: { w: boolean; looking: boolean }) {
  return (
    <View style={s.gap}>
      {WEEK.map(([d, n]) => <View key={d} style={s.lift}><T k="strong" style={k.fill}>{d}</T><T>{n}</T></View>)}
      <Differs key={`c${w}`} on={w} looking={looking}><T k="strong">{w ? 'Miss a day and the week rearranges itself' : 'Miss a day and you move it: hold it and drag'}</T></Differs>
      <Differs key={`d${w}`} on={w} looking={looking}><T k="strong">{w ? 'Coach answers questions about the week' : 'Notes on any day, for yourself'}</T></Differs>
    </View>
  );
}
function History({ life }: { life: Life }) {
  const days = [plus(life.day, -2), plus(life.day, -5), plus(life.day, -7), plus(life.day, -9)];
  return (
    <View style={s.gap}>
      {days.map((d, i) => <View key={d} style={s.lift}><View style={k.fill}><T k="strong">{longDate(d)}</T><T k="note" tone="soft">{WEEK[(i + 2) % 3][1]}</T></View><T>{`${12 - (i % 3)} sets`}</T></View>)}
      <T>All of it stays, back to your first workout. So does how to do each movement and when to stop.</T>
    </View>
  );
}

function About({ life, send, close, look }: { life: Life; send: VersionProps['send']; close: () => void; look: () => void }) {
  const member = hasMembership(life), yearly = life.every === 'year', ask = (a: 'card' | 'restore' | 'stop' | 'keep' | 'start' | 'buy') => { close(); send({ do: 'ask', ask: a }); };
  useScreen('Membership');
  return (
    <>
      <View style={k.side}><T k="title" header style={k.fill}>{life.stage === 'trial' ? 'Trying it' : life.stage === 'problem' ? 'A payment is waiting' : life.stage === 'ending' ? 'Ending' : member ? 'With membership' : 'Without membership'}</T><Tap id="v10-close" label="Close" onPress={close} style={s.x}><Icon name="x" size={u[24]} /></Tap></View>
      <T k="lead">{life.stage === 'trial' ? `Free until ${longDate(life.firstCharge!)}. Then ${price(life)}. A reminder comes three days before.` : life.stage === 'member' ? `${price(life)}. Next payment ${longDate(life.next!)}. Member since ${fullDate(life.since!)}.` : life.stage === 'problem' ? `It’s often an expired card. Everything stays with you until ${longDate(life.until!)}.` : life.stage === 'ending' ? `With membership until ${longDate(life.until!)}. No more payments.` : `Nothing to pay. With membership it’s ${price(life)}${life.since ? '' : ` after two free weeks, from ${date(plus(life.day, TRIAL_DAYS))}`}.`}</T>
      {life.stage === 'problem' ? <Btn id="v10-card" label="Fix the card" onPress={() => ask('card')} /> : null}
      <View>
        {member && life.stage !== 'ending' ? <Btn id="v10-every" kind="bare" icon="calendar-days" label={yearly ? `Pay by the month, ${price(life, 'month')}` : `Pay by the year, ${price(life, 'year')}`} onPress={() => send({ do: 'every', every: yearly ? 'month' : 'year' })} /> : null}
        {member && life.stage !== 'ending' ? <Btn id="v10-look" kind="bare" icon="eye" label="See my app without it first" onPress={look} /> : null}
        <Btn id="v10-restore" kind="bare" icon="refresh-cw" label="Restore a purchase" onPress={() => ask('restore')} />
        {life.stage === 'ending' ? <Btn id="v10-keep-about" kind="bare" icon="undo-2" label="Keep membership after all" onPress={() => ask('keep')} /> : member ? <Btn id="v10-stop" kind="bare" icon="external-link" label="Stop or manage with Apple" onPress={() => ask('stop')} /> : null}
      </View>
      <Placeholder />
    </>
  );
}

const s = StyleSheet.create({
  foot: { gap: u[10] }, looking: { gap: u[8] }, switch: { flexDirection: 'row', padding: u[4], gap: u[4] }, half: { flex: 1, paddingVertical: u[6], minHeight: u[56] }, standing: { flexDirection: 'row', alignItems: 'center', gap: u[8], justifyContent: 'flex-start' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', gap: u[20] }, tab: { minHeight: u[48], justifyContent: 'flex-end' }, gap: { gap: u[12] }, differs: { borderRadius: u[16], paddingHorizontal: u[16], paddingVertical: u[14], minHeight: u[52], justifyContent: 'center' },
  plain: { minHeight: u[40], justifyContent: 'center' }, lifts: { gap: u[2] }, lift: { flexDirection: 'row', alignItems: 'center', gap: u[14], minHeight: u[40] }, step: { flexDirection: 'row', alignItems: 'center', gap: u[12], justifyContent: 'flex-start' }, box: { width: u[28], height: u[28], borderRadius: u[8], borderWidth: u[2], alignItems: 'center', justifyContent: 'center' }, x: { width: u[44], alignItems: 'center' },
});

const notice = (l: Life): Said | null => {
  switch (l.notice) {
    case 'reminder': return { title: `Yours with membership until ${date(l.firstCharge!)}`, body: `Then ${price(l)}. See your app without it before you decide.` };
    case 'paid': return { title: 'Membership is on', body: `Paid today. Next payment ${longDate(l.next!)}.` };
    case 'problem': return { title: 'A payment is waiting', body: `Nothing changes until ${date(l.until!)}.` };
    case 'ended': return { title: 'Your app, without membership', body: 'Just as you saw it. Your history is all there.' };
    case 'back': return { title: 'Your app is as you left it', body: 'You can look at it with membership any time. Looking is free.' };
    default: return null;
  }
};
export const version = { title: '10. Clinical: see it with and without', skin: 'clinical' as const, notice, Screen };
