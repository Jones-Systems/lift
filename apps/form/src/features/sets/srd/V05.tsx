// 5. Refined. One decision about your own week, every Sunday. You see what happened, say what you would do, and only then read
// what speaks for it and what against. Next Sunday begins with how it went. There is no wrong answer and no second page.
// From the way doctors are taught: a real case first, your own judgment, then the reasons.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { piece, type PieceId, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Box, Button, Chip, Offline, Page, Sample, Source, T, Tap, Title, Undo, useLook, useRoom, Words } from './ui';

type ChoiceId = 'keep' | 'less' | 'rest';
type Choice = { say: string; title: string; pro: string; con: string; watch: string; plan: string; done: string };
/** Last Wednesday's squat: the same weight three times, and a last set that only just went up. */
const CASE = { date: 'Sunday, May 17', move: 'Back squat', day: 'Wednesday', sets: ['three more in you', 'two more in you', 'none left, and the last two were slow'] } as const;
const ORDER: readonly ChoiceId[] = ['keep', 'less', 'rest'];
const CHOICES: Record<ChoiceId, Choice> = {
  keep: {
    say: 'Keep 85 lb', title: 'You’d keep 85 lb',
    pro: 'Two of the three sets ended where you wanted them, and one hard set at the end is common. Getting used to a weight is a good reason to stay with it for another week.',
    con: 'If the last set ends with none left again, the weight decides when you stop, and not you.',
    watch: 'Say a number after set two. If it is one or none, take 80 lb for the last set.', plan: '3 × 8 at 85 lb', done: 'Wednesday stays at 85 lb',
  },
  less: {
    say: 'Go down to 80 lb', title: 'You’d go down to 80 lb',
    pro: 'When a last rep only just goes up, your form is often what gives way first. Five pounds less leaves you room to do all three sets the same way.',
    con: 'The first set may feel too easy. That is fine. It is there to practice the movement, not to tire you.',
    watch: 'If all three sets end with three or more left, go back up to 85 lb.', plan: '3 × 8 at 80 lb', done: 'Wednesday is at 80 lb now',
  },
  rest: {
    say: 'Rest longer before the last set', title: 'You’d rest longer',
    pro: 'The weight was the same every time. What changed was how rested you were. Movements that use your legs and back usually need longer than small ones.',
    con: 'The workout gets a little longer. If time is short, a lighter last set does much the same job.',
    watch: 'See whether the last set now ends like the second one. If it doesn’t, it was the weight after all.', plan: '3 × 8 at 85 lb, 2½ minutes before the last set', done: 'Wednesday has a longer rest before set three',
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
  why: { view: 'why', pick: 'less' }, planned: { view: 'why', pick: 'less', planned: true }, later: { pick: 'less', paused: true }, 'next-sunday': { pick: 'less', planned: true, next: true }, 'quiet-week': { quiet: true }, offline: { offline: true }, 'no-questions': { off: true }, when: { view: 'when' }, earlier: { view: 'past' },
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
          : start.next && pick ? <><T as="body" c="soft">Sunday, May 24</T><Title>How it went</Title><View style={s.block}><T as="lead">Last Sunday you chose 80 lb for the squat.</T><T as="read">On Wednesday all three sets went up well, and you said two left after the last one.</T><T as="read">So this week there is nothing to decide. It stays at 80 lb.</T></View><Button tone="quiet" onPress={() => choose(pick)} testID="srd-again" style={s.block}>Read last Sunday’s reasons</Button></>
            : <>
              <T as="body" c="soft">{CASE.date}</T><Title>Your squat got hard at the end</Title>
              <Sets />
              {planned ? <View style={s.block}><T as="lead">{`You chose: ${CHOICES[planned].say.charAt(0).toLowerCase()}${CHOICES[planned].say.slice(1)}`}</T><Undo onUndo={() => { setPlanned(null); setView('why'); }} word="Change">{CHOICES[planned].done}</Undo><T as="body" c="soft">Next Sunday starts with how it went.</T></View>
                : own ? <View style={s.block}><Undo onUndo={() => setOwn(null)} word="Take back">{`Coach will look at “${own}”`}</Undo></View>
                  : <View style={s.block}>
                    <T as="lead" accessibilityRole="header">What would you do next Wednesday?</T>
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
/** What happened, set by set. The facts come before anybody's opinion. */
function Sets() {
  const { color } = useLook();
  return (
    <View style={s.sets}>
      <T as="body" c="soft">{`${CASE.day}, 8 reps at 85 lb`}</T>
      {CASE.sets.map((x, i) => <View key={x} style={[s.set, { borderTopColor: color.line }]}><T as="strong" c="soft" style={s.label}>{`Set ${i + 1}`}</T><T as="read" style={s.shrink}>{x}</T></View>)}
    </View>
  );
}

type WhyProps = { pick: ChoiceId; planned: ChoiceId | null; onPick: (id: ChoiceId) => void; onPlan: (id: ChoiceId | null) => void; onLeave: () => void };
function Why({ pick, planned, onPick, onPlan, onLeave }: WhyProps) {
  const c = CHOICES[pick], room = useRoom(), others = ORDER.filter((x) => x !== pick);
  return (
    <Page onBack={onLeave} back={planned ? 'Today' : 'Decide later'} testID="srd-v5-why" foot={planned ? <Button onPress={onLeave} testID="srd-done">Until next Sunday</Button> : <Button onPress={() => onPlan(pick)} testID="srd-plan">Do that on Wednesday</Button>}>
      <Arrive key={pick}>
        <Title>{c.title}</Title>
        {planned ? <View style={s.after}><Undo onUndo={() => onPlan(null)}>{c.done}</Undo></View> : <T as="body" c="accent" style={s.after}>{c.plan}</T>}
        <View style={[s.sides, !room.small && s.airy]}>
          <View style={s.side}><T as="strong" c="soft">What speaks for it</T><T as="read">{c.pro}</T></View>
          <View style={s.side}><T as="strong" c="soft">What speaks against it</T><T as="read">{c.con}</T></View>
          <View style={s.side}><T as="strong" c="soft">On Wednesday</T><T as="read">{c.watch}</T></View>
        </View>
      </Arrive>
      <View style={s.others}><T as="body" c="soft">You could also have said</T>{others.map((x) => <Words key={x} onPress={() => onPick(x)} testID={`srd-swap-${x}`} after="chevron-right" style={s.flush}>{CHOICES[x].say}</Words>)}</View>
      <Sample minutes={1} />
    </Page>
  );
}
const s = StyleSheet.create({
  after: { marginTop: sp[10] }, block: { marginTop: sp[24], gap: sp[10] }, flush: { marginLeft: -sp[12] }, shrink: { flex: 1 }, label: { flexShrink: 0 },
  days: { gap: sp[8], marginTop: sp[20] }, day: { alignItems: 'flex-start' }, earlier: { marginTop: sp[40], gap: sp[4] }, old: { marginHorizontal: -sp[12], paddingHorizontal: sp[12], paddingVertical: sp[8] },
  sets: { marginTop: sp[14] }, set: { flexDirection: 'row', alignItems: 'baseline', gap: sp[16], borderTopWidth: k.hair, paddingVertical: sp[8], marginTop: sp[2] }, choice: { paddingHorizontal: sp[18], paddingVertical: sp[14] },
  sides: { marginTop: sp[18], gap: sp[18] }, airy: { marginTop: sp[24], gap: sp[24] }, side: { gap: sp[4] }, others: { marginTop: sp[28], marginBottom: sp[10] },
});
