// 5. Refined: it starts with the appointment. The page for the physio is the feature: written from your notes, with the gaps
// left for you, handed over on the phone with the rest of Form out of sight, and answered with what they said.
// Learned from shared meeting notes, where the agenda, the talk and what was agreed live on one page.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { newSpot, placeOf, signsIn, summary, TODAY } from './model';
import { DaySheet, Elsewhere, feelOptions, Kept, PlaceWords, Private, SignPick, SpotSheet, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Choices, Gap, Go, IconBtn, Pill, Rise, Row, Say, Screen, Sheet, Txt, useEnv, useStore, type Tab } from './ui';

const VISIT = 'Tuesday 5 January, 10:20', MOST = 3;
const HOPES = ['Kneel in the garden', 'Take the stairs without thinking', 'Do lunges again', 'Walk all day on holiday'];
const SAID = ['Leave lunges out until 19 January', 'Carry on as I am', 'Come back in three weeks'];

export function V5({ start, show }: VersionProps) {
  const { skin, roomy } = useEnv();
  const store = useStore((d) => { if (start === 'empty') { d.spots = d.spots.filter((x) => x.kind !== 'now'); d.questions.forEach((q) => { q.asked = false; }); } });
  const nav = useNav(({ new: 'signs', summary: 'hand', story: 'page', later: 'after' } as Record<string, string>)[start] ?? 'home', show);
  const [tab, setTab] = useState<Tab>('plan'), signs = useSigns(store, 'page', () => nav.home('page'), start === 'warning' ? 'swelling' : null);
  const [hope, setHope] = useState<string | null>(start === 'summary' ? HOPES[0] : null), [sheet, setSheet] = useState<'hope' | 'ask' | 'spot' | 'day' | 'cancel' | null>(null), [place, setPlace] = useState<string | null>(null);
  const [visit, setVisit] = useState(start !== 'empty'), [told, setTold] = useState<string | null>(null), [kept, setKept] = useState<'plan' | 'note' | null>(null);
  const parts = summary(store.data).filter((p) => !store.data.leftOut.includes(p.id)), asked = store.data.questions.filter((q) => q.asked), gaps = (hope ? 0 : 1) + (asked.length ? 0 : 1);
  const flip = (id: string, on: boolean) => { if (!on && asked.length >= MOST) return; store.act('ask', on ? 'Question removed' : 'Question added', (d) => { d.questions.find((y) => y.id === id)!.asked = !on; }); };
  const own = (text: string) => { const f = signsIn(text); if (f.length) { setSheet(null); signs.ask(f[0]); return; } store.act('ask', 'Question added', (d) => { const on = d.questions.filter((q) => q.asked); if (on.length >= MOST) on[MOST - 1].asked = false; d.questions.push({ id: `own${d.questions.length}`, text, asked: true }); }); };
  if (signs.screen) return signs.screen;
  if (nav.at === 'signs') return <Screen back="Your page" onBack={() => nav.home('page')}><Gap h={2} /><SignPick onSign={signs.ask} onNone={() => nav.go('add')} title="Some things shouldn’t wait for a visit. Is any of this happening?" /></Screen>;
  if (nav.at === 'add') return (
    <Screen back="Back" onBack={() => (place ? setPlace(null) : nav.back())}><Gap h={2} /><Txt kind="title">{place ? `Your ${placeOf(place).name.toLowerCase()}…` : 'What else would you like to mention?'}</Txt><Gap h={6} />
      {place ? <Rise><Choices options={feelOptions} onPick={(feel) => { store.act('page', `${placeOf(place).name} added to the page`, (d) => { d.spots.push(newSpot(`new-${place}`, place, feel, 'nothing much')); }); setPlace(null); nav.home('page'); }} /></Rise> : <PlaceWords onPick={setPlace} />}
    </Screen>
  );
  if (nav.at === 'hand') return (
    <Screen bg={skin.raised} testID="v5-hand" footer={<Row><Icon name="lock" size={size.iconSmall} color={skin.soft} /><Txt kind="small" tone="soft" style={s.fill}>Only this page shows. Unlocking goes back to Form.</Txt><Btn tone="quiet" label="Unlock" onPress={() => nav.home('page')} testID="v5-hand-done" /></Row>}>
      <Txt kind="title">Left knee, three weeks</Txt><Gap h={5} />
      {asked.length ? <><Txt kind="strong" tone="action">I’d like to ask</Txt><Gap h={1} />{asked.map((q) => <Txt key={q.id} kind="lead" style={s.q}>{q.text}</Txt>)}<Gap h={4} /></> : null}
      {hope ? <><Txt kind="strong" tone="action">I’d like to be able to</Txt><Txt kind="lead">{hope}</Txt><Gap h={5} /></> : null}
      {parts.map((p) => <View key={p.id} style={s.part}><Txt kind="strong" tone="action">{p.title}</Txt><Txt kind="lead">{p.text}</Txt></View>)}
    </Screen>
  );
  if (nav.at === 'after') return (
    <Screen back="Plan" onBack={() => nav.home('home')} testID="v5-after">
      <Gap h={2} /><Txt tone="soft">Physio, Tuesday 5 January</Txt><Txt kind="hero">What did they say?</Txt><Gap h={3} />
      {told ? <Rise><Txt kind="lead">“{told}”</Txt><Gap h={6} />
        {kept ? <><Row top><Icon name="check" size={size.icon} color={skin.action} /><Txt style={s.fill}>{kept === 'plan' ? 'In your plan, in their words. Form follows it and won’t suggest anything that goes against it.' : 'Kept with this visit. Your plan stays as it was.'}</Txt></Row><Go label="Undo" icon="undo-2" onPress={() => setKept(null)} testID="v5-undo" /></>
          : <><Txt kind="head">Shall your plan follow this?</Txt><Gap h={3} /><Btn label="Put it in my plan" onPress={() => setKept('plan')} testID="v5-plan" /><Gap h={2} /><Btn tone="quiet" label="Just keep the note" onPress={() => setKept('note')} /><Btn tone="plain" label="Write it again" onPress={() => setTold(null)} /></>}</Rise>
        : <><Txt>In their words, as well as you remember. Form follows it and adds nothing of its own.</Txt><Gap h={5} /><Say placeholder="They said…" onSend={setTold} testID="v5-told" button="check" /><Gap h={4} /><Row wrap>{SAID.map((x) => <Pill key={x} label={x} onPress={() => setTold(x)} testID={`v5-said-${x.split(' ')[0]}`} />)}</Row></>}
      <Gap h={8} /><Go label="The page you took with you" onPress={() => nav.go('page')} /><Private />
    </Screen>
  );
  if (nav.at === 'page') return (
    <Screen back="Plan" onBack={() => nav.home('home')} testID="v5-page" footer={<Btn label="Hand over this page" onPress={() => nav.go('hand')} testID="v5-show" />}
      over={sheet === 'hope' ? <Sheet title="I’d like to be able to…" onClose={() => setSheet(null)}><Row wrap>{HOPES.map((h) => <Pill key={h} label={h} selected={hope === h} testID={`v5-hope-${h.split(' ')[0]}`} onPress={() => { setHope(h); setSheet(null); }} />)}</Row><Gap h={4} /><Say placeholder="In your own words" onSend={(x) => { setHope(x); setSheet(null); }} testID="v5-hope" button="check" /></Sheet>
        : sheet === 'ask' ? <Sheet title="Questions to ask" onClose={() => setSheet(null)}><Txt tone="soft">{asked.length >= MOST ? 'That’s three. Take one off to add another.' : 'Pick up to three. Visits are short.'}</Txt><Gap h={3} />
          {store.data.questions.map((q) => <Pressable key={q.id} testID={`v5-${q.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: q.asked }} onPress={() => flip(q.id, q.asked)} style={[s.check, !q.asked && asked.length >= MOST && s.off]}><Icon name={q.asked ? 'circle-check' : 'circle-plus'} size={size.icon} color={skin.action} /><Txt style={s.fill}>{q.text}</Txt></Pressable>)}
          <Gap h={2} /><Say placeholder="Your own question" onSend={own} button="plus" /></Sheet>
          : sheet === 'spot' ? <SpotSheet store={store} id="knee" at="page" onClose={() => setSheet(null)} /> : sheet === 'day' ? <DaySheet store={store} day={TODAY - 1} at="page" onClose={() => setSheet(null)} /> : null}>
      <Gap h={1} /><Txt kind="title">For the physio</Txt><Txt tone="soft">{visit ? VISIT : 'No visit booked yet'}</Txt><Kept store={store} at="page" /><Gap h={4} />
      <Pressable testID="v5-gap" accessibilityRole="button" onPress={() => setSheet('hope')} style={({ pressed }) => [s.gap, hope ? s.filled : { backgroundColor: skin.markFaint }, pressed && s.pressed]}><Row><Txt kind="strong" tone="action" style={s.fill}>I’d like to be able to</Txt><Icon name="pencil" size={size.iconSmall} color={skin.action} /></Row><Txt kind={hope ? 'body' : 'lead'}>{hope ?? 'What would you like back? Only you know this.'}</Txt></Pressable><Gap h={3} />
      <Pressable testID="v5-ask" accessibilityRole="button" onPress={() => setSheet('ask')} style={({ pressed }) => [s.gap, asked.length ? s.filled : { backgroundColor: skin.markFaint }, pressed && s.pressed]}><Row><Txt kind="strong" tone="action" style={s.fill}>I’d like to ask</Txt><Icon name="pencil" size={size.iconSmall} color={skin.action} /></Row>{asked.length ? asked.map((q) => <Txt key={q.id}>{q.text}</Txt>) : <Txt kind="lead">Pick up to three questions.</Txt>}</Pressable><Gap h={3} />
      {parts.map((p) => <View key={p.id} style={s.part}><Row><Txt kind="strong" tone="action" style={s.fill}>{p.title}</Txt><IconBtn icon="eye-off" label={`Leave out: ${p.title}`} onPress={() => store.act('page', `“${p.title}” left out`, (d) => { d.leftOut.push(p.id); })} testID={`v5-out-${p.id}`} style={s.eye} /></Row><Txt>{p.text}</Txt></View>)}
      {store.data.leftOut.length ? <Go label={`Bring back ${store.data.leftOut.length} left out`} icon="undo-2" onPress={() => store.act('page', 'Everything is on the page', (d) => { d.leftOut = []; })} testID="v5-back-in" /> : null}
      {store.data.advice ? <Txt>{store.data.advice}</Txt> : null}
      <Row wrap gap={5}><Go label="Add something" icon="plus" onPress={() => nav.go('signs')} testID="v5-add" /><Go label="Fix a day" icon={null} onPress={() => setSheet('day')} /><Go label="Edit the knee" icon={null} onPress={() => setSheet('spot')} testID="v5-edit" /></Row>
      <Private text="Nothing is sent. They see it on your phone, or on paper if you print it." />
    </Screen>
  );
  if (tab !== 'plan') return <Elsewhere tab={tab} onTab={setTab} link={visit ? 'Your page for 5 January' : 'Get ready for a visit'} onLink={() => setTab('plan')} />;
  return (
    <Screen tab={tab} onTab={setTab} testID="v5-home">
      <Txt kind="hero">This week</Txt><Gap h={5} />
      {[['Today', 'Rest'], ['Thursday', 'Legs, without lunges'], ['Saturday', 'Upper body']].map(([d, w]) => <Row key={d} style={s.day}><Txt tone="soft" style={roomy ? s.whenRoomy : s.when}>{d}</Txt><Txt style={s.fill}>{w}</Txt></Row>)}<Gap h={5} />
      {visit ? <Pressable testID="v5-visit" accessibilityRole="button" onPress={() => nav.go('page')} style={({ pressed }) => [s.visit, { backgroundColor: skin.quiet }, pressed && s.pressed]}>
        <Txt tone="soft">{VISIT}</Txt><Gap h={1} /><Txt kind="title" accessibilityRole="text">Physio, about your left knee</Txt><Gap h={3} /><Txt>{gaps ? `Your page is written, except for ${gaps === 1 ? 'one line' : 'two lines'} only you can fill in.` : 'Your page is ready.'}</Txt><Gap h={3} /><Row gap={1}><Txt kind="strong" tone="action">Open the page</Txt><Icon name="chevron-right" size={size.iconSmall} color={skin.action} /></Row></Pressable>
        : <Rise><Txt kind="title">Seeing someone soon?</Txt><Gap h={2} /><Txt>Add the date, and Form gets one page ready from your notes.</Txt><Gap h={5} /><Btn tone="quiet" label="Add an appointment" onPress={() => { setVisit(true); }} testID="v5-book" /></Rise>}
      <Gap h={3} />
      {visit ? <><Row wrap gap={6}><Go label="How did it go?" onPress={() => nav.go('after')} testID="v5-after-link" /><Go label="I’m not going" icon={null} onPress={() => setSheet('cancel')} testID="v5-cancel" /></Row>
        {sheet === 'cancel' ? <Rise><Txt>Take the visit off your week? The page stays in your notes.</Txt><Gap h={3} /><Row><Btn tone="quiet" label="Take it off" onPress={() => { setVisit(false); setSheet(null); }} testID="v5-off" /><Btn tone="plain" label="Keep it" onPress={() => setSheet(null)} /></Row></Rise> : null}</> : null}
    </Screen>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, pressed: { opacity: size.pressed }, off: { opacity: size.faded }, q: { marginBottom: sp(2) }, check: { flexDirection: 'row', gap: sp(3), alignItems: 'center', minHeight: size.target, paddingVertical: sp(1.5) },
  gap: { borderRadius: sp(4), padding: sp(4), gap: sp(1) }, filled: { paddingHorizontal: 0, paddingVertical: sp(1) }, part: { marginBottom: sp(4) }, eye: { marginRight: -sp(3), marginVertical: -sp(2) }, day: { minHeight: sp(11) }, when: { width: sp(25) }, whenRoomy: { width: sp(42) }, visit: { marginHorizontal: -sp(2), borderRadius: sp(5), padding: sp(5) },
});
