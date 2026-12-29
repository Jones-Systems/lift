// 7. Refined: beside the last bad days. When the knee has a bad day, the first thing to open is how the earlier ones went, lined
// up from their first day. It shows how long they lasted, keeps a line for next time, and says so when this one outlasts them all.
// Learned from on-call engineering, where the first thing you open is what happened the last time.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { badSpells, dateOf, EVENTS, NOT_A_CAUSE, signsIn, TODAY, WORKOUTS, type BadSpell, type Level } from './model';
import { DaySheet, Elsewhere, Kept, OnePage, Private, SignPick, SpotSheet, spotOf, useNav, useSigns, type VersionProps } from './parts';
import { size, sp } from './tokens';
import { Btn, Gap, Go, Pill, Rise, Row, Say, Screen, Sheet, Txt, Undo, useEnv, useStore, type Tab } from './ui';

const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], word = (n: number) => WORD[n] ?? String(n), Cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1), times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${word(n)} times`);
const SAID: Record<Level, string> = { 0: 'quiet', 1: 'noticed', 2: 'in the way' };
/** How many days are lined up beside each other. */
const ACROSS = 4;
const THURSDAY = [['as-is', 'Keep it as it is'], ['upper', 'Upper body instead'], ['later', 'Decide on the day']] as const;

/** One bad day and the days after it. The first circles stand under each other, so lengths can be compared at a glance. */
function Spell({ spell, now, onDay }: { spell: BadSpell; now?: boolean; onDay: (day: number) => void }) {
  const { skin } = useEnv(), days = Array.from({ length: ACROSS }, (_, i) => spell.after[i] ?? null);
  return (
    <View style={s.spell}>
      <View style={s.when}><Txt kind={now ? 'strong' : 'body'}>{now ? 'This one' : dateOf(spell.start).short}</Txt></View>
      {days.map((l, i) => l === null ? <View key={i} style={s.cell}><View style={[s.none, { backgroundColor: skin.line }]} /></View> : <Pressable key={i} testID={`v7-day-${spell.start + i}`} accessibilityRole="button" accessibilityLabel={`${dateOf(spell.start + i).long}, day ${i + 1}: ${SAID[l]}`} onPress={() => onDay(spell.start + i)} style={({ pressed }) => [s.cell, s.target, pressed && s.pressed]}><View style={[s.dot, l === 2 ? { backgroundColor: skin.mark } : l === 1 ? { backgroundColor: skin.markSoft, opacity: size.pale } : { borderWidth: size.rule, borderColor: skin.markSoft }]} /></Pressable>)}
    </View>
  );
}
export function V7({ start, show }: VersionProps) {
  const { roomy } = useEnv();
  const store = useStore((d) => {
    if (start === 'empty') d.spots = d.spots.filter((x) => x.kind === 'always');
    // Coming back on the third morning of a bad spell: it was in the way on Sunday and Monday too.
    if (start === 'later') { d.spots[0].days[19] = { level: 2, follow: { stairs: 'avoided' }, words: 'Bad again after moving boxes.' }; d.spots[0].days[20] = { level: 2, follow: { stairs: 'avoided' } }; }
  });
  const nav = useNav(({ new: 'signs', story: 'all', summary: 'page' } as Record<string, string>)[start] ?? 'home', show), [tab, setTab] = useState<Tab>('today'), signs = useSigns(store, 'bad', () => nav.home('home'), start === 'warning' ? 'spreading' : null);
  const [day, setDay] = useState<number | null>(null), [edit, setEdit] = useState<string | null>(null), [others, setOthers] = useState(false), [around, setAround] = useState(false), [thursday, setThursday] = useState<string | null>(null);
  const knee = spotOf(store, 'knee'), days = knee?.days ?? [], today = days[TODAY]?.level ?? null, spells = badSpells(days);
  // A spell is still going when today is bad, or yesterday was and today has no answer yet.
  const last = spells[spells.length - 1], going = last && last.start + last.lasted - 1 >= (today === 2 ? TODAY : TODAY - 1) ? last : null, past = going ? spells.slice(0, -1) : spells, longest = Math.max(0, ...past.map((x) => x.lasted)), dayOf = going ? TODAY - going.start + 1 : 0;
  const lastPast = past[past.length - 1], note = lastPast ? days[lastPast.start].words : undefined;
  const mark = (level: Level, label: string) => store.act('bad', label, (d) => { d.spots.find((x) => x.id === 'knee')!.days[TODAY].level = level; });
  const write = (text: string) => { const f = signsIn(text); if (f.length) { signs.ask(f[0]); return; } store.act('note', 'Kept for next time', (d) => { d.spots.find((x) => x.id === 'knee')!.days[TODAY].words = text; }); };
  if (signs.screen) return signs.screen;
  if (nav.at === 'page') return <OnePage store={store} back={nav.deep ? 'Back' : 'Today'} onBack={() => (nav.deep ? nav.back() : nav.home('home'))} />;
  if (nav.at === 'signs') return <Screen back="Not now" onBack={() => nav.home('home')}><Gap h={2} /><SignPick onSign={signs.ask} onNone={() => { mark(2, 'Bad day written down'); nav.home('home'); }} /></Screen>;
  const over = day !== null ? <DaySheet store={store} day={day} at="spells" onClose={() => setDay(null)} /> : edit ? <SpotSheet store={store} id={edit} at="bad" onClose={() => setEdit(null)} />
    : others ? <Sheet title="Other spots" onClose={() => setOthers(false)}>{store.data.spots.filter((x) => x.id !== 'knee').map((x) => <Go key={x.id} label={`${x.name}: ${x.kind === 'settled' ? `quiet since ${x.quietSince}` : x.kind === 'always' ? 'operation in 2014' : `since ${x.since}`}`} onPress={() => { setOthers(false); setEdit(x.id); }} testID={`v7-other-${x.id}`} />)}</Sheet> : null;
  const Lined = () => (
    <View accessibilityLabel="Bad days, lined up by their first day">
      <Row gap={0}><View style={s.when} />{Array.from({ length: ACROSS }, (_, i) => <View key={i} style={s.cell}><Txt kind="small" tone="soft" center>{i || roomy ? i + 1 : 'Day 1'}</Txt></View>)}</Row>
      {going ? <Spell spell={going} now onDay={setDay} /> : null}{[...past].reverse().map((x) => <Spell key={x.start} spell={x} onDay={setDay} />)}
      <Gap h={1} /><Txt kind="small" tone="soft">Dark: in the way. Pale: noticed. Ring: quiet. Tap a day to see or change it.</Txt><Undo store={store} at="spells" />
    </View>
  );
  const after = new Set(EVENTS.lunges.days.map((d) => d + 1)), shared = past.filter((x) => after.has(x.start)).length;
  const Around = () => <><Go label="What was going on around them" icon={around ? 'chevron-up' : 'chevron-down'} onPress={() => setAround(!around)} testID="v7-around" />{around ? <Rise><Txt>{past.length < 3 ? 'Too few to say anything.' : `${shared === past.length ? `All ${word(shared)}` : `${Cap(word(shared))} of the ${word(past.length)}`} started the day after lunges.`}</Txt><Txt tone="soft">{NOT_A_CAUSE}</Txt></Rise> : null}</>;
  if (nav.at === 'all' && knee) return (
    <Screen back="Today" onBack={() => nav.home('home')} testID="v7-all" over={over} right={<Btn tone="plain" label="Edit" onPress={() => setEdit('knee')} style={s.edit} testID="v7-edit" />}>
      <Gap h={2} /><Txt tone="soft">Left knee</Txt><Txt kind="hero">{past.length ? `${Cap(word(past.length))} bad ${past.length === 1 ? 'spell' : 'spells'} in three weeks` : 'No bad days'}</Txt><Gap h={2} /><Txt kind="lead">{past.length ? `None got in the way for longer than ${longest === 1 ? 'a day' : `${word(longest)} days`}. The last began on ${dateOf(lastPast.start).long}.` : 'Nothing in your notes got in the way.'}</Txt><Gap h={5} />
      {past.length || going ? <Lined /> : null}<Gap h={3} /><Around /><Go label="One page for an appointment" onPress={() => nav.go('page')} testID="v7-page" />
    </Screen>
  );
  if (tab !== 'today') return <Elsewhere tab={tab} onTab={setTab} link={going ? `Left knee: day ${word(dayOf)}` : 'Left knee, bad days'} onLink={() => setTab('today')} />;
  if (!knee || knee.kind !== 'now') return (
    <Screen tab={tab} onTab={setTab} testID="v7-home" over={over}><Txt tone="soft">{dateOf(TODAY).long}</Txt><Gap h={4} /><Txt kind="hero">No bad days to look back on.</Txt><Gap h={3} /><Txt kind="lead">If something has a bad day, tell Form. It keeps how the days after went, so the next one has something to stand beside.</Txt><Kept store={store} at="bad" /><Gap h={6} /><Btn tone="quiet" label="Something is having a bad day" onPress={() => nav.go('signs')} testID="v7-bad" /><Gap h={2} /><Go label="Other spots" onPress={() => setOthers(true)} testID="v7-others" /><Private /></Screen>
  );
  const tooLong = !!going && today === 2 && dayOf > longest;
  return (
    <Screen tab={tab} onTab={setTab} testID="v7-home" over={over}>
      <Txt tone="soft">{dateOf(TODAY).long}</Txt><Gap h={2} />
      {tooLong ? <Rise key="long"><Txt kind="hero">This one has gone on longer.</Txt><Gap h={2} /><Txt kind="lead">Day {word(dayOf)}, and none of the others got in the way past day {word(longest)}. That’s a reason to see someone.</Txt><Kept store={store} at="bad" /><Gap h={3} /><Btn label="Get my page ready" onPress={() => nav.go('page')} testID="v7-ready" /><Go label="When it can’t wait" onPress={() => signs.ask('spreading')} testID="v7-wait" /><Gap h={3} /><Lined /></Rise>
        : going && today === null ? <Rise key="next"><Txt kind="hero">Day {word(dayOf)}. How is the knee?</Txt><Gap h={2} /><Txt kind="lead">By day {word(dayOf)}, {past.every((x) => x.lasted < dayOf) ? `all ${word(past.length)} before it were out of your way.` : 'some before it were still in your way.'}</Txt><Gap h={4} />
          {([[0, 'Quiet'], [1, 'I notice it'], [2, 'Still in the way']] as const).map(([l, text]) => <Btn key={l} tone="quiet" label={text} style={s.stack} onPress={() => mark(l, l === 2 ? 'Still in the way today' : l === 1 ? 'Noticed today' : 'Quiet today')} testID={`v7-today-${l}`} />)}<Gap h={3} /><Lined /></Rise>
        : going ? <Rise key="bad"><Txt kind="hero">It has done this {times(past.length)} before.</Txt><Gap h={2} /><Txt kind="lead">Each time it was out of your way within {longest === 1 ? 'a day' : `${word(longest)} days`}. That’s what happened then, not a promise about now.</Txt><Kept store={store} at="bad" /><Gap h={3} /><Lined /><Gap h={5} />
          <Txt kind="head">Legs on Thursday?</Txt><Gap h={2} /><Row wrap>{THURSDAY.map(([id, text]) => <Pill key={id} role="radio" selected={thursday === id} label={text} onPress={() => setThursday(id)} testID={`v7-thu-${id}`} />)}</Row>{thursday ? <Rise key={thursday}><Gap h={2} /><Txt>{thursday === 'as-is' ? 'Legs stay, still without lunges.' : thursday === 'upper' ? 'Thursday is upper body now. Legs wait until you say.' : 'Form asks on Thursday morning, before anything starts.'}</Txt></Rise> : null}<Gap h={5} />
          <Txt kind="head">A line for next time</Txt><Gap h={1} />{note ? <Txt tone="soft">Last time you wrote: “{note}”</Txt> : null}<Gap h={2} />{days[TODAY].words ? <Txt kind="lead">“{days[TODAY].words}”</Txt> : <Say placeholder="What would you want to know?" onSend={write} testID="v7-line" button="check" />}<Undo store={store} at="note" /><Gap h={2} /><Around /></Rise>
        : <Rise key="calm"><Txt kind="hero">How is your left knee today?</Txt><Gap h={5} />
          {today === null ? <><Btn tone="quiet" label="Much as it has been" onPress={() => mark(days[TODAY - 1]?.level === 1 ? 1 : 0, 'Written down')} style={s.stack} testID="v7-same" /><Btn tone="quiet" label="It’s having a bad day" onPress={() => nav.go('signs')} testID="v7-bad" /></> : <><Txt kind="lead">{today === 0 ? 'Quiet today.' : 'Noticed today, and not in the way.'}</Txt><Btn tone="plain" label="Change my answer" onPress={() => setDay(TODAY)} style={s.left} testID="v7-change" /></>}<Kept store={store} at="bad" />
          {lastPast ? <><Gap h={8} /><Txt kind="head">The last bad day</Txt><Gap h={1} /><Txt kind="lead">{dateOf(lastPast.start).long}{WORKOUTS[lastPast.start - 1]?.includes('with lunges') ? ', the day after lunges' : ''}. {lastPast.after.indexOf(0) > 0 ? `By ${dateOf(lastPast.start + lastPast.after.indexOf(0)).weekday} it was quiet.` : 'It hasn’t been fully quiet since.'}</Txt><Go label={`See all ${word(past.length)} side by side`} onPress={() => nav.go('all')} testID="v7-see" /></> : null}</Rise>}
      <View style={s.grow} /><Row wrap gap={6}><Go label="Other spots" onPress={() => setOthers(true)} testID="v7-others" />{going ? null : <Go label="For an appointment" onPress={() => nav.go('page')} testID="v7-page" />}</Row>
    </Screen>
  );
}
const s = StyleSheet.create({
  grow: { flexGrow: 1 }, pressed: { opacity: size.pressed }, stack: { marginBottom: sp(2) }, left: { alignSelf: 'flex-start', paddingHorizontal: 0 }, edit: { paddingHorizontal: sp(2), minHeight: size.target },
  spell: { flexDirection: 'row', alignItems: 'center', minHeight: size.target }, when: { flex: 1.5 }, target: { minHeight: size.target }, cell: { flex: 1, alignItems: 'center', justifyContent: 'center' }, dot: { width: sp(7), height: sp(7), borderRadius: size.round }, none: { width: sp(1.5), height: sp(1.5), borderRadius: size.round },
});
