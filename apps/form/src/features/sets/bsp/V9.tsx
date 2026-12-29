// 9. Clinical: what the plan changed. The plan itself is the record: each movement eased or left out, why, since when, and a
// way to accept it, put it back or look again. You start from the movement that hurt, not from the body part.
// Learned from software review, where every change is proposed, explained, accepted or reverted.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { countFollow, MOVES, planCount, TODAY, type Change } from './model';
import { DaySheet, Elsewhere, Kept, OnePage, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Gap, Go, Pill, Rise, Row, Screen, Txt, Undo, useEnv, useStore, type Tab } from './ui';

type Group = 'usual' | 'eased' | 'out';
const EASE: readonly { id: string; label: string; now: string; group: Change['group'] | null }[] = [
  { id: 'less', label: 'Use less weight', now: 'Lighter, by a quarter', group: 'eased' }, { id: 'short', label: 'Stop before it hurts', now: 'A shorter range', group: 'eased' },
  { id: 'out', label: 'Leave it out for now', now: 'Left out', group: 'out' }, { id: 'none', label: 'Change nothing, just note it', now: 'As usual, noted', group: null },
];
export function V9({ start, show }: VersionProps) {
  const { skin } = useEnv();
  const store = useStore((d) => { if (start === 'empty') { d.changes = d.changes.filter((c) => c.id === 'press'); d.spots = d.spots.filter((x) => x.kind !== 'now'); } if (start === 'later') { d.changes.find((c) => c.id === 'row')!.state = 'on'; } });
  const nav = useNav(({ new: 'which', summary: 'page', story: 'log', later: 'again' } as Record<string, string>)[start] ?? 'home', show), [tab, setTab] = useState<Tab>('plan'), signs = useSigns(store, 'plan', () => nav.home('home'), start === 'warning' ? 'severe' : null);
  const [group, setGroup] = useState<Group>('eased'), [move, setMove] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null), [day, setDay] = useState(false), [later, setLater] = useState(false);
  const { changes } = store.data, on = changes.filter((c) => c.state === 'on'), n = planCount(changes), idea = changes.find((c) => c.state === 'proposed'), knee = spotOf(store, 'knee'), usual = MOVES.filter((m) => !on.some((c) => c.move === m));
  const put = (id: string, state: Change['state'], label: string) => store.act('plan', label, (d) => { d.changes.find((c) => c.id === id)!.state = state; });
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back={nav.deep ? 'Back' : 'Plan'} onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'which') return <Screen back="Plan" onBack={() => nav.home('home')} testID="v9-which"><Gap h={2} /><Txt kind="title">Which movement hurt?</Txt><Gap h={1} /><Txt tone="soft">Hurt, not hard. Hard is meant to happen.</Txt><Gap h={5} /><Row wrap>{MOVES.map((m) => <Pill key={m} label={m} onPress={() => { setMove(m); nav.go('signs'); }} testID={`v9-move-${m.replace(/\W+/g, '-')}`} />)}</Row><Gap h={4} /><Go label="It wasn’t a movement" onPress={() => { setMove(null); nav.go('signs'); }} /></Screen>;
  if (nav.at === 'signs') return <Screen back="Back" onBack={nav.back}><Gap h={2} /><SignPick onSign={signs.ask} onNone={() => { if (move) nav.go('ease'); else { nav.home('home'); setEdit('knee'); } }} /></Screen>;
  if (nav.at === 'ease' && move) return (
    <Screen back="Back" onBack={nav.back} testID="v9-ease"><Gap h={2} /><Txt kind="title">{move}</Txt><Gap h={1} /><Txt kind="lead">What should your plan do with it?</Txt><Gap h={6} />
      {EASE.map((e) => <Btn key={e.id} tone="quiet" label={e.label} testID={`v9-ease-${e.id}`} style={s.stack} onPress={() => { store.act('plan', e.group ? `${move}: ${e.now.toLowerCase()}` : `Noted. ${move} stays as usual`, (d) => { if (e.group) { d.changes = d.changes.filter((c) => c.move !== move); d.changes.push({ id: `own-${move}`, move, now: e.now, was: 'As planned', date: '29 December', why: 'You said it hurt.', spot: 'knee', state: 'on', group: e.group }); } }); if (e.group) setGroup(e.group); nav.home('home'); }} />)}
      <Gap h={3} /><Txt tone="soft">Whatever you choose, it’s your plan. Every change can be put back.</Txt></Screen>
  );
  if (nav.at === 'again') {
    const lunge = changes.find((c) => c.id === 'lunge'), st = knee ? countFollow(knee.days, 'stairs', 14, 20) : null, back = !lunge || lunge.state !== 'on' || lunge.group !== 'out';
    return (
      <Screen back="Plan" onBack={() => nav.home('home')} testID="v9-again"><Gap h={2} /><Row gap={4}><Txt kind="number">9</Txt><View style={s.fill}><Txt kind="lead">days without lunges.</Txt><Txt tone="soft">Left out since 20 December.</Txt></View></Row><Gap h={5} />
        <Txt>{knee && st ? `In your notes: stairs as usual on ${st.usual} of the last ${st.of} days, and last week the knee never got in the way.` : 'There are no notes about the knee now.'}</Txt><Gap h={3} /><Txt tone="soft">Form can’t tell you if you’re ready. If you’re unsure, ask someone who can look at it.</Txt><Undo store={store} at="plan" /><Gap h={6} />
        {back ? <Rise><Txt kind="head">Lunges are back, at one set.</Txt><Gap h={2} /><Txt>Form asks the morning after.</Txt><Gap h={4} /><Btn label="Done" onPress={() => nav.home('home')} /></Rise> : later ? <Rise><Txt kind="head">Fine. They stay out until 5 January.</Txt><Gap h={4} /><Btn label="Done" onPress={() => nav.home('home')} /></Rise>
          : <><Btn label="Try one set, no weight" testID="v9-try" onPress={() => store.act('plan', 'Lunges: one set, no weight', (d) => { const c = d.changes.find((x) => x.id === 'lunge')!; c.group = 'eased'; c.now = '1 set, no weight'; c.date = '29 December'; })} style={s.stack} /><Btn tone="quiet" label="Not yet, ask me in a week" onPress={() => setLater(true)} testID="v9-later" style={s.stack} /><Btn tone="quiet" label="Ask my physio first" onPress={() => { store.act('plan', 'Added to your questions', (d) => { d.questions[2].asked = true; }); nav.go('page'); }} /></>}
      </Screen>
    );
  }
  if (nav.at === 'log') return (
    <Screen back="Plan" onBack={() => nav.home('home')} testID="v9-log" over={day ? <DaySheet store={store} day={TODAY - 1} at="plan" onClose={() => setDay(false)} /> : null}><Gap h={2} /><Txt kind="title">Every change, newest first</Txt><Undo store={store} at="plan" /><Gap h={5} />
      {[...changes].filter((c) => c.state !== 'proposed').reverse().sort((a, b) => Number(b.date === '29 December') - Number(a.date === '29 December')).map((c) => <Row key={c.id} top style={s.entry}><View style={[s.dot, { backgroundColor: c.state === 'on' ? skin.action : skin.line }]} /><View style={s.fill}><Txt kind="small" tone="soft">{c.date}</Txt><Txt kind="strong">{c.move}: {c.state === 'on' ? c.now.toLowerCase() : 'put back'}</Txt><Txt>{c.why}</Txt></View><Btn tone="plain" label={c.state === 'on' ? 'Put back' : 'Do it again'} style={s.small} onPress={() => put(c.id, c.state === 'on' ? 'undone' : 'on', c.state === 'on' ? `${c.move} is back to: ${c.was.toLowerCase()}` : `${c.move}: ${c.now.toLowerCase()}`)} /></Row>)}
      <Row wrap gap={5}><Go label="Fix yesterday’s note" icon={null} onPress={() => setDay(true)} /><Go label="Take it to someone" onPress={() => nav.go('page')} testID="v9-page" /></Row></Screen>
  );
  if (tab !== 'plan') return <Elsewhere tab={tab} onTab={setTab} link={`${n.usual} of ${n.all} movements as usual`} onLink={() => setTab('plan')} />;
  const list = on.filter((c) => c.group === group);
  return (
    <Screen tab={tab} onTab={setTab} testID="v9-home" footer={<Btn label="Something hurt" onPress={() => nav.go('which')} testID="v9-hurt" />} over={edit ? <SpotSheet store={store} id={edit} at="plan" onClose={() => setEdit(null)} /> : null}>
      <Row gap={4}><Txt kind="number">{n.usual}</Txt><View style={s.fill}><Txt kind="lead">of {n.all} movements are as usual.</Txt><Txt tone="soft">{n.eased || 'None'} eased, {n.out || 'none'} left out.</Txt></View></Row><Kept store={store} at="plan" /><Gap h={5} />
      {idea ? <Rise><View style={[s.idea, { backgroundColor: skin.quiet }]}><Txt kind="small" tone="soft">Suggested for Thursday</Txt><Txt kind="head">{idea.was} becomes {idea.now.toLowerCase()}</Txt><Txt>{idea.why}</Txt><Gap h={3} /><Row wrap><Btn label="Use it" onPress={() => put('row', 'on', 'Bent-over row on Thursday')} testID="v9-use" style={s.small} /><Btn tone="plain" label="Keep the kneeling row" onPress={() => put('row', 'undone', 'The kneeling row stays')} testID="v9-keep" /></Row></View><Gap h={6} /></Rise> : null}
      <Row wrap>{([['usual', `As usual ${n.usual}`], ['eased', `Eased ${n.eased}`], ['out', `Left out ${n.out}`]] as const).map(([id, label]) => <Pill key={id} role="radio" selected={group === id} label={label} onPress={() => setGroup(id)} testID={`v9-group-${id}`} style={s.seg} />)}</Row><Gap h={4} />
      <Rise key={group}>{group === 'usual' ? <Txt>{usual.join(', ')}.</Txt> : list.length ? list.map((c) => { const spot = store.data.spots.find((x) => x.id === c.spot); return (
        <View key={c.id} style={s.entry}><Row><Txt kind="strong" style={s.fill}>{c.move}</Txt>{spot ? <Pill label={spot.name} onPress={() => setEdit(spot.id)} style={s.tag} /> : null}</Row><Txt>{c.now}{c.spot === 'shoulder' ? '' : <Txt tone="soft">, was {c.was.toLowerCase()}</Txt>}</Txt><Txt tone="soft">{c.why}{c.date === 'Always' ? ' Always kept in mind.' : c.date.startsWith('From') ? ` ${c.date}.` : ` Since ${c.date}.`}</Txt>
          <Row gap={5}><Go label="Put it back" icon="undo-2" onPress={() => put(c.id, 'undone', `${c.move} is back as it was`)} testID={`v9-back-${c.id}`} />{c.id === 'lunge' ? <Go label="Look again" onPress={() => nav.go('again')} testID="v9-look" /> : null}</Row></View>); }) : <Txt>Nothing here.</Txt>}</Rise>
      {on.length ? <Go label="Every change so far" onPress={() => nav.go('log')} testID="v9-all" /> : <Row><Icon name="check" size={size.icon} color={skin.action} /><Txt>Nothing changed for a sore spot.</Txt></Row>}{on.length ? null : <Private />}
    </Screen>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, stack: { marginBottom: sp(2) }, small: { minHeight: size.target, paddingHorizontal: sp(4) }, idea: { borderRadius: sp(5), padding: sp(5), marginHorizontal: -sp(2) }, seg: { paddingHorizontal: sp(3.5) }, entry: { marginBottom: sp(4) }, dot: { width: sp(2.5), height: sp(2.5), borderRadius: size.round, marginTop: sp(8) }, tag: { paddingHorizontal: sp(3.5) } });
