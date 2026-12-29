// 5. Refined. One decision about your own week, every Sunday. You see what happened, say what you would do, and only then read
// what speaks for it and what against. Next Sunday begins with how it went. There is no wrong answer and no second page.
// From the way doctors are taught: a real case first, your own judgment, then the reasons.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { piece, type Piece, type PieceId, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Box, Button, Chip, Offline, Page, Sample, Source, T, Tap, Title, Undo, useLook, useRoom, Words } from './ui';

type ChoiceId = 'keep' | 'two' | 'short';
type Choice = { say: string; title: string; pro: string; con: string; watch: string; plan: string; done: string; source?: Piece['source'] };
/** The week just done: two workouts, and one that was moved twice and then left out. */
const CASE = { date: 'Sunday, May 17', title: 'Friday didn’t happen', days: [['Monday', 'done, 36 minutes'], ['Wednesday', 'done, 34 minutes'], ['Friday', 'moved twice, then left out']] } as const;
const ORDER: readonly ChoiceId[] = ['keep', 'two', 'short'];
const CHOICES: Record<ChoiceId, Choice> = {
  keep: {
    say: 'Keep three days', title: 'You’d keep three days', plan: 'Monday, Wednesday and Friday',
    pro: 'One missed Friday says little about the next one. If the week was unusual, there may be nothing wrong with the plan. Meeting each movement more often is also good practice.',
    con: 'If Friday has been the hard day for a while, it will be again. A plan you keep missing starts to feel like something you owe.',
    watch: 'If Friday moves again, pick one of the other two next Sunday.', done: 'Next week stays at three days',
  },
  two: {
    say: 'Plan two days', title: 'You’d plan two days', plan: 'Monday and Wednesday, about 45 minutes each',
    pro: 'Two workouts you do are worth more than three you plan. Two days can be enough to work your whole body, as long as every big muscle group gets its turn.',
    con: 'Both workouts get longer, because Friday’s movements have to go somewhere.',
    watch: 'Notice whether the two days feel full or rushed. The third can come back on any Sunday.', done: 'Next week has two days now',
    source: { name: 'CDC, Adult Activity: An Overview', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html', says: 'The CDC advises adults to do muscle-strengthening activities on 2 or more days a week, working all the major muscle groups.' },
  },
  short: {
    say: 'Keep Friday, but make it short', title: 'You’d make Friday short', plan: 'Monday, Wednesday, and 15 minutes on Friday',
    pro: 'At the end of a week, starting is often the hard part. Fifteen minutes with two movements keeps the day in place, and once you’re there you can stop or go on.',
    con: 'A short Friday does less for your strength than a full one. Monday and Wednesday carry most of the work.',
    watch: 'Do the two movements, then decide if you go on. Both count as done.', done: 'Friday is 15 minutes now',
  },
};
type Past = { id: PieceId; date: string; what: string; you: string; went: string };
const PAST: readonly Past[] = [
  { id: 'slow', date: 'May 10', what: 'The row felt rushed', you: 'You chose to lower it over three counts.', went: 'On Friday you did all three sets that way, at 50 lb. You wrote “harder, but better”.' },
  { id: 'rest', date: 'May 3', what: 'The workouts ran long', you: 'You chose to rest less on the small movements.', went: 'Friday took 33 minutes instead of 41, and the calf raise went as well as before.' },
];
const DAYS = ['Sunday morning', 'Saturday morning', 'Monday morning'] as const;

type View_ = 'home' | 'why' | 'when' | 'past';
type Start = { view?: View_; pick?: ChoiceId; planned?: boolean; paused?: boolean; quiet?: boolean; offline?: boolean; off?: boolean; next?: boolean; past?: number };
const STARTS: Record<string, Start> = {
  why: { view: 'why', pick: 'short' }, planned: { view: 'why', pick: 'short', planned: true }, later: { pick: 'short', paused: true }, 'next-sunday': { pick: 'short', planned: true, next: true }, 'quiet-week': { quiet: true }, offline: { offline: true }, 'no-questions': { off: true }, when: { view: 'when' }, earlier: { view: 'past' },
};

export function V05({ initial = '', onScreen }: VersionProps) {
  const start: Start = STARTS[initial] ?? {}, [view, setView] = useState<View_>(start.view ?? 'home'), [pick, setPick] = useState<ChoiceId | null>(start.pick ?? null), [planned, setPlanned] = useState<ChoiceId | null>(start.planned && start.pick ? start.pick : null), [own, setOwn] = useState<string | null>(null), [typing, setTyping] = useState(false), [day, setDay] = useState<string>(DAYS[0]), [off, setOff] = useState(!!start.off), [past, setPast] = useState(start.past ?? 0);
  useEffect(() => onScreen?.(`${view} ${view === 'why' ? pick : view === 'past' ? past : ''}`), [view, pick, past, onScreen]);
  const choose = (id: ChoiceId) => { setPick(id); setView('why'); };
  const when = <Words onPress={() => setView('when')} testID="srd-when" c="soft">{off ? 'No questions' : 'When it comes'}</Words>;

  if (view === 'when') return (
    <Page onBack={() => setView('home')} testID="srd-v5-when">
      <Title>When should it come?</Title><T as="body" c="soft" style={s.after}>One question a week, about the week you had. No reminders if you don’t open it.</T>
      <View style={s.days} accessibilityRole="radiogroup">{DAYS.map((d) => <Chip key={d} on={!off && day === d} onPress={() => { setDay(d); setOff(false); }} style={s.day}>{d}</Chip>)}<Chip on={off} onPress={() => setOff(true)} testID="srd-off" style={s.day}>Not at all</Chip></View>
      <T as="body" style={s.after}>{off ? 'Nothing will come. The earlier ones stay where they are.' : `The next one comes on ${day}.`}</T>
    </Page>
  );
  if (view === 'past') { const x = PAST[past], p = piece(x.id); return (
    <Page onBack={() => setView('home')} testID="srd-v5-past">
      <T as="body" c="soft">{`Sunday, ${x.date}`}</T><Title>{x.what}</Title>
      <View style={s.block}><T as="lead">{x.you}</T><T as="read">{x.went}</T></View>
      <View style={s.block}><T as="body" c="soft">Why it helped</T>{p.short.map((t) => <T key={t} as="read">{t}</T>)}<Source of={p} /><Sample minutes={1} /></View>
    </Page>
  ); }
  if (view === 'why' && pick) return <Why pick={pick} planned={planned} onPick={(id) => { setPick(id); setPlanned(null); }} onPlan={setPlanned} onLeave={() => setView('home')} />;

  return (
    <Page testID="srd-v5" tab="today" right={when}>
      {off ? <><T as="body" c="soft">{CASE.date}</T><Title>Nothing to decide today</Title><T as="read" style={s.after}>You asked for no questions, so there is none.</T><Button tone="quiet" onPress={() => setOff(false)} testID="srd-on" style={s.after}>Start them again</Button></>
        : start.quiet ? <><T as="body" c="soft">{CASE.date}</T><Title>A quiet week</Title><View style={s.block}><T as="read">You didn’t train this week. That happens, and there is nothing to catch up on.</T><T as="read">So there is nothing to decide or read today. Monday’s workout is there when you want it, and it also comes in a 15-minute version.</T></View></>
          : start.next && pick ? <><T as="body" c="soft">Sunday, May 24</T><Title>How it went</Title><View style={s.block}><T as="lead">Last Sunday you made Friday short.</T><T as="read">You did it, 17 minutes, and stopped after the two movements.</T><T as="read">So there is nothing to decide this week. Friday stays short until you change it.</T></View><Button tone="quiet" onPress={() => choose(pick)} testID="srd-again" style={s.block}>Read last Sunday’s reasons</Button></>
            : <>
              <T as="body" c="soft">{CASE.date}</T><Title>{CASE.title}</Title>
              <Week />
              {planned ? <View style={s.block}><T as="lead">{`You chose: ${CHOICES[planned].say.charAt(0).toLowerCase()}${CHOICES[planned].say.slice(1)}`}</T><Undo onUndo={() => { setPlanned(null); setView('why'); }} word="Change">{CHOICES[planned].done}</Undo><T as="body" c="soft">Next Sunday begins with how it went.</T></View>
                : own ? <View style={s.block}><Undo onUndo={() => setOwn(null)} word="Take back">{`Coach will look at “${own}”`}</Undo></View>
                  : <View style={s.block}>
                    <T as="lead" accessibilityRole="header">What would you do next week?</T>
                    {pick && start.paused ? <T as="body" c="accent">{`You were leaning toward this: ${CHOICES[pick].say.charAt(0).toLowerCase()}${CHOICES[pick].say.slice(1)}.`}</T> : null}
                    {ORDER.map((id) => <Tap key={id} onPress={() => choose(id)} fill={pick === id ? 'tint' : 'quiet'} style={s.choice} testID={`srd-pick-${id}`}><T as="strong">{CHOICES[id].say}</T></Tap>)}
                    {typing ? <Box onSend={(x) => { setOwn(x); setTyping(false); }} prompt="What would you do?" testID="srd-own" /> : <Words onPress={() => setTyping(true)} testID="srd-else" style={s.flush}>Something else</Words>}
                    {start.offline ? <Offline>Offline. This came last night, reasons included.</Offline> : null}
                  </View>}
            </>}
      <View style={s.earlier}><T as="body" c="soft">Earlier</T>{PAST.map((x, i) => <Tap key={x.id} onPress={() => { setPast(i); setView('past'); }} down="quiet" style={s.old} testID={`srd-old-${x.id}`}><T as="read">{x.what}</T><T as="note" c="soft">{`${x.date} · ${x.you}`}</T></Tap>)}</View>
    </Page>
  );
}
/** What happened, day by day. The facts come before anybody's opinion. */
function Week() {
  const { color } = useLook();
  return <View style={s.week}>{CASE.days.map(([day, what]) => <View key={day} style={[s.dayRow, { borderTopColor: color.line }]}><T as="strong" c="soft" style={s.label}>{day}</T><T as="read" style={s.shrink}>{what}</T></View>)}</View>;
}

type WhyProps = { pick: ChoiceId; planned: ChoiceId | null; onPick: (id: ChoiceId) => void; onPlan: (id: ChoiceId | null) => void; onLeave: () => void };
function Why({ pick, planned, onPick, onPlan, onLeave }: WhyProps) {
  const c = CHOICES[pick], room = useRoom(), others = ORDER.filter((x) => x !== pick);
  return (
    <Page onBack={onLeave} back={planned ? 'Today' : 'Decide later'} testID="srd-v5-why" foot={planned ? <Button onPress={onLeave} testID="srd-done">Until next Sunday</Button> : <Button onPress={() => onPlan(pick)} testID="srd-plan">Plan next week that way</Button>}>
      <Arrive key={pick}>
        <Title>{c.title}</Title>
        {planned ? <View style={s.after}><Undo onUndo={() => onPlan(null)}>{c.done}</Undo></View> : <T as="body" c="accent" style={s.after}>{c.plan}</T>}
        <View style={[s.sides, !room.small && s.airy]}>
          <View style={s.side}><T as="strong" c="soft">What speaks for it</T><T as="read">{c.pro}</T></View>
          <View style={s.side}><T as="strong" c="soft">What speaks against it</T><T as="read">{c.con}</T></View>
          <View style={s.side}><T as="strong" c="soft">Next week</T><T as="read">{c.watch}</T></View>
          {c.source ? <Source from={c.source} /> : null}
        </View>
      </Arrive>
      <View style={s.others}><T as="body" c="soft">You could also have said</T>{others.map((x) => <Words key={x} onPress={() => onPick(x)} testID={`srd-swap-${x}`} after="chevron-right" style={s.flush}>{CHOICES[x].say}</Words>)}</View>
      <Sample minutes={1} />
    </Page>
  );
}
const s = StyleSheet.create({
  after: { marginTop: sp[10] }, block: { marginTop: sp[24], gap: sp[10] }, flush: { marginLeft: -sp[12] }, shrink: { flexGrow: 1, flexShrink: 1, flexBasis: k.margin }, label: { minWidth: sp[96] },
  days: { gap: sp[8], marginTop: sp[20] }, day: { alignItems: 'flex-start' }, earlier: { marginTop: sp[40], gap: sp[4] }, old: { marginHorizontal: -sp[12], paddingHorizontal: sp[12], paddingVertical: sp[8] },
  week: { marginTop: sp[14] }, dayRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[16], borderTopWidth: k.hair, paddingVertical: sp[8], marginTop: sp[2] }, choice: { paddingHorizontal: sp[18], paddingVertical: sp[14] },
  sides: { marginTop: sp[18], gap: sp[18] }, airy: { marginTop: sp[24], gap: sp[24] }, side: { gap: sp[4] }, others: { marginTop: sp[28], marginBottom: sp[10] },
});
