// The pages round the workout: who, when and what, the answers, getting ready, stopping, and the finish.
import { useState, type Dispatch, type ReactNode } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { allBy, doing, doneBy, finishedTogether, LATER_TIME, list, MOVES, movesOf, nameOf, PRIYA_NOTES, setsAll, setsDone, TIMES, weightWords, when, WORKOUTS, type Action, type Kept, type Person, type PersonId, type State, type TimeId, type WorkoutId } from './model';
import { color, styles as s, type as roles } from './tokens';
import { Button, Chip, IconButton, Marks, Option, Plain, Stepper, T, Title } from './ui';

export type PageProps = { state: State; send: Dispatch<Action>; inset: { top: number; bottom: number } };

function Page({ inset, back, foot, children }: { inset: PageProps['inset']; back?: () => void; foot?: ReactNode; children: ReactNode }) {
  return (
    <View style={[s.page, { paddingTop: inset.top, paddingBottom: inset.bottom }]}>
      <View style={s.bar}>{back ? <IconButton name="chevron-left" label="Back" onPress={back} testID="cm3-page-back" /> : null}</View>
      <ScrollView style={s.flex} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {foot ? <View style={s.foot}>{foot}</View> : null}
    </View>
  );
}
const Section = ({ name, children }: { name: string; children: ReactNode }) => <View style={s.section}><T role="head" accessibilityRole="header">{name}</T>{children}</View>;
/** A time in the middle of a sentence. */
const inline = (words: string) => words[0].toLowerCase() + words.slice(1);
const contents = (id: WorkoutId) => list(WORKOUTS[id].moves.map((m) => MOVES[m].name.toLowerCase()));
const names = (people: readonly Person[]) => list(people.map((p) => p.name));

/** A few ready words and a box for your own. What you said stays in its place, with Undo. */
function Say({ to, ready, state, send }: { to: string; ready: readonly string[]; state: State; send: Dispatch<Action> }) {
  const [words, setWords] = useState(''), { fontScale } = useTextScale();
  if (state.said) return <View><T>You said to {to}: “{state.said}”</T><Plain start label="Undo" icon="undo-2" onPress={() => send({ type: 'say', words: null })} testID="cm3-unsay" /></View>;
  const say = () => { if (words.trim()) send({ type: 'say', words: words.trim() }); };
  return (
    <View style={s.section}>
      <View style={s.wrap}>{ready.map((w) => <Chip key={w} label={w} on={false} onPress={() => send({ type: 'say', words: w })} />)}</View>
      <View style={s.row}>
        <TextInput testID="cm3-say" value={words} onChangeText={setWords} onSubmitEditing={say} placeholder={`Write to ${to}`} placeholderTextColor={color.soft} accessibilityLabel={`Write to ${to}`} allowFontScaling={false} style={[s.input, { fontSize: roles.body.size * Math.min(fontScale, roles.number.most) }]} />
        <IconButton name="send" label="Send" quiet onPress={say} testID="cm3-say-send" />
      </View>
    </View>
  );
}

function PlanCard({ kept, onOpen, testID }: { kept: Pick<Kept, 'plan' | 'you'>; onOpen: () => void; testID: string }) {
  const { plan, you } = kept, done = you.logs.reduce((n, l) => n + l.length, 0);
  return (
    <View style={s.invite}>
      <View style={s.tight}>
        <T role="head">{done ? `${done} of ${you.sets * you.logs.length} sets done` : when(plan)}</T>
        <T>{WORKOUTS[plan.workout].name}{plan.people.length ? ` with ${names(plan.people)}` : ''}{done ? `. Finish any time before ${plan.from === 'priya' ? 'Friday' : 'Sunday'}.` : ''}</T>
      </View>
      <Button label="Open" onPress={onOpen} testID={testID} />
    </View>
  );
}

export function Home({ state, send, inset }: PageProps) {
  const { plan, aside, invitation, calledOff, lately } = state, own = plan?.from === 'you' || aside?.plan.from === 'you';
  return (
    <Page inset={inset} foot={own ? null : <Button testID="cm3-invite" kind={plan ? 'outline' : 'fill'} label="Ask someone to join you" onPress={() => send({ type: 'go', screen: 'invite' })} />}>
      <View style={s.tight}><Title>Train together</Title><T>The same workout, each at your own weight. At the same time, or whenever it suits you both.</T></View>
      {calledOff ? <View><T>Called off {WORKOUTS[calledOff.plan.workout].name.toLowerCase()}, {inline(when(calledOff.plan))}.</T><Plain start label="Undo" icon="undo-2" onPress={() => send({ type: 'restore' })} testID="cm3-restore" /></View> : null}
      {plan ? <PlanCard kept={{ plan, you: state.you }} onOpen={() => send({ type: 'go', screen: 'plan' })} testID="cm3-open-plan" /> : null}
      {aside ? <PlanCard kept={aside} onOpen={() => send({ type: 'swap' })} testID="cm3-open-aside" /> : null}
      {invitation === 'open' ? (
        <View style={s.invite}>
          <View style={s.tight}><T role="head">Priya asked you to join</T><T>Full body, about 35 minutes. Priya did it yesterday. You can do it any time before Friday.</T></View>
          <Button kind="outline" label="See what it is" onPress={() => send({ type: 'go', screen: 'invited' })} testID="cm3-see-invitation" />
        </View>
      ) : invitation === 'declined' ? <T tone="soft">You told Priya not this time.</T> : null}
      {lately ? <Section name="Done today"><T>{WORKOUTS[lately.workout].name}{lately.with.length ? ` with ${list(lately.with)}` : ''}, {lately.sets} {lately.sets === 1 ? 'set' : 'sets'}.{lately.again ? ` You asked ${lately.with.length > 1 ? 'them' : lately.with[0] ?? 'them'} for the same again next week.` : ''}</T></Section> : null}
    </Page>
  );
}

export function Invite({ state, send, inset }: PageProps) {
  const { draft } = state, who = draft.people.map(nameOf), any = who.length > 0 || draft.link;
  return (
    <Page inset={inset} back={() => send({ type: 'go', screen: state.plan?.from === 'you' ? 'plan' : 'home' })}
      foot={<Button testID="cm3-ask" disabled={!any} label={!any ? 'Choose who to ask' : who.length ? `${state.plan?.from === 'you' ? 'Ask again: ' : 'Ask '}${list(who)}` : 'Keep the plan'} onPress={() => send({ type: 'ask' })} />}>
      <Title>Ask someone</Title>
      <Section name="Who">
        <View style={s.wrap}>
          {(['ruth', 'daniel', 'priya'] as PersonId[]).map((id) => <Chip key={id} many label={nameOf(id)} on={draft.people.includes(id)} onPress={() => send({ type: 'person', id })} testID={`cm3-who-${id}`} />)}
          <Chip many label="Someone new" on={draft.link} onPress={() => send({ type: 'link' })} testID="cm3-who-link" />
        </View>
        {draft.link ? <T role="small" tone="soft">You get a link to send. It opens this one workout and nothing else of yours.</T> : null}
      </Section>
      <Section name="Workout">
        <View style={s.wrap} accessibilityRole="radiogroup">{(Object.keys(WORKOUTS) as WorkoutId[]).map((id) => <Chip key={id} label={WORKOUTS[id].name} on={draft.workout === id} onPress={() => send({ type: 'workout', id })} testID={`cm3-workout-${id}`} />)}</View>
        <T role="small" tone="soft">About {WORKOUTS[draft.workout].minutes} minutes: {contents(draft.workout)}.</T>
      </Section>
      <Section name="When">
        <View style={s.wrap} accessibilityRole="radiogroup">
          <Chip label="Same time" on={draft.way === 'live'} onPress={() => send({ type: 'way', way: 'live' })} testID="cm3-way-live" />
          <Chip label="Our own time" on={draft.way === 'own'} onPress={() => send({ type: 'way', way: 'own' })} testID="cm3-way-own" />
        </View>
        {draft.way === 'live'
          ? <View style={s.wrap} accessibilityRole="radiogroup">{(Object.keys(TIMES) as TimeId[]).map((t) => <Chip key={t} label={TIMES[t]} on={draft.time === t} onPress={() => send({ type: 'time', time: t })} testID={`cm3-time-${t}`} />)}</View>
          : <T role="small" tone="soft">Everyone has until Sunday. You see each other’s sets as they get done.</T>}
      </Section>
    </Page>
  );
}

export function PlanPage({ state, send, inset }: PageProps) {
  const plan = state.plan!, started = state.you.ended === 'later', done = setsDone(state), counter = plan.people.find((p) => p.status === 'counter'), soon = plan.way === 'own' || plan.time !== 'tomorrow';
  return (
    <Page inset={inset} back={() => send({ type: 'go', screen: 'home' })} foot={(
      <>
        <Button testID="cm3-get-ready" label={started ? 'Carry on' : 'Get ready'} onPress={() => send({ type: started ? 'start' : 'ready' })} />
        {soon || started ? null : <T role="small" tone="soft" style={s.centre}>In this preview you can go there now.</T>}
      </>
    )}>
      <View style={s.tight}>
        <Title>{started ? 'The rest can wait' : when(plan)}</Title>
        <T>{started ? `You did ${done} of ${setsAll(state)} sets. ${names(plan.people)} can see that. Finish any time before ${plan.from === 'priya' ? 'Friday' : 'Sunday'}.` : `${WORKOUTS[plan.workout].name}, about ${WORKOUTS[plan.workout].minutes} minutes: ${contents(plan.workout)}.`}</T>
        {started ? <Marks done={state.you.logs.map((l) => l.length)} sets={state.you.sets} label={`${done} of ${setsAll(state)} sets done`} /> : null}
      </View>
      <Section name="Who’s in">
        {plan.people.map((p) => (
          <View key={p.id} style={s.person}>
            <T role="strong">{p.name}</T>
            <T color={p.status === 'counter' ? color.ask : undefined} tone="soft" accessibilityLiveRegion="polite">{doing(state, p)}</T>
            {p === counter ? (
              <View style={[s.wrap, s.marks]}>
                <Chip label={`Move to ${LATER_TIME[plan.time].split(', ').pop()!.replace(/ [AP]M$/, '')}`} on={false} onPress={() => send({ type: 'answer', with: 'moved' })} testID="cm3-move-time" />
                <Chip label={`${p.name} does it later`} on={false} onPress={() => send({ type: 'answer', with: 'own' })} testID="cm3-own-time" />
              </View>
            ) : p.id === 'daniel' && state.answered && !started ? (
              <View>
                <T role="small">{state.answered === 'moved' ? `Moved to ${inline(when(plan))}. Everyone knows.` : `${p.name} does the same workout before Sunday, and you see each other’s sets.`}</T>
                <Plain start label="Undo" icon="undo-2" onPress={() => send({ type: 'unanswer' })} testID="cm3-unanswer" />
              </View>
            ) : null}
          </View>
        ))}
        {state.draft.link && plan.from === 'you' ? <View style={s.person}><T role="strong">Someone new</T><T tone="soft">Your link is ready to send. It hasn’t been opened yet.</T></View> : null}
      </Section>
      {started ? <Plain start label="End it here instead" onPress={() => send({ type: 'stop', how: 'early' })} testID="cm3-end-instead" /> : plan.from === 'you' ? (
        <View style={s.row}>
          <Plain start label="Change" onPress={() => send({ type: 'change' })} testID="cm3-change" /><Plain label="Call it off" onPress={() => send({ type: 'call-off' })} testID="cm3-call-off" />
        </View>
      ) : null}
    </Page>
  );
}

export function Invited({ state, send, inset }: PageProps) {
  if (state.screen === 'declined') return (
    <Page inset={inset} foot={<Button label="Done" onPress={() => send({ type: 'go', screen: 'home' })} testID="cm3-declined-done" />}>
      <View style={s.tight}><Title>Not this time</Title><T>Priya knows you can’t join. Nothing else changes.</T><Plain start label="Undo" icon="undo-2" onPress={() => send({ type: 'undecline' })} testID="cm3-undecline" /></View>
      <Section name="Say why, if you like"><Say to="Priya" ready={['Busy week for me', 'Ask me again soon']} state={state} send={send} /></Section>
    </Page>
  );
  return (
    <Page inset={inset} back={() => send({ type: 'go', screen: 'home' })} foot={(
      <>
        <Button label="Do it now" onPress={() => send({ type: 'accept', when: 'now' })} testID="cm3-accept-now" />
        <Button kind="outline" label="Yes, but later" onPress={() => send({ type: 'accept', when: 'later' })} testID="cm3-accept-later" />
        <View style={[s.between, { justifyContent: 'center' }]}><Plain label="Not this time" onPress={() => send({ type: 'decline' })} testID="cm3-decline" /></View>
      </>
    )}>
      <View style={s.tight}><Title>Priya asked you to join</Title><T>Priya did this workout yesterday, all 9 sets. You have until Friday, at your own weight.</T></View>
      <Section name="Full body, about 35 minutes">
        {WORKOUTS.full.moves.map((m) => <View key={m} style={s.person}><T role="strong">{MOVES[m].name}</T><T tone="soft">Priya wrote: “{PRIYA_NOTES[m]}”</T></View>)}
      </Section>
    </Page>
  );
}

export function Ready({ state, send, inset }: PageProps) {
  const plan = state.plan!, { you } = state, live = plan.people.filter((p) => p.way === 'live'), here = live.filter((p) => p.status === 'here'), busy = live.filter((p) => p.status !== 'here');
  return (
    <Page inset={inset} back={() => send({ type: 'go', screen: 'plan' })} foot={(
      <Button testID="cm3-start" label={here.length ? `Start with ${names(here)}` : live.length ? 'Start now' : 'Start'} onPress={() => send({ type: 'start' })} />
    )}>
      <View style={s.tight}>
        <Title>Get ready</Title>
        {live.length === 0 ? <T>{!plan.people.length ? 'Nobody has opened your link yet. You can start on your own.' : plan.from === 'priya' ? 'You’re doing this one after Priya.' : 'You’re each doing this when it suits.'}</T>
          : <T accessibilityLiveRegion="polite">{here.length ? `${names(here)} ${here.length > 1 ? 'are' : 'is'} here. ` : ''}{busy.length ? `${names(busy)} ${busy.length > 1 ? 'are' : 'is'} setting up and can join after you start.` : ''}</T>}
      </View>
      <Section name="Your weights">
        {movesOf(state).map((m, i) => (
          <View key={m} style={[s.between, s.wrap]}>
            <T role="strong" style={s.grow}>{MOVES[m].name}</T>
            <Stepper small testID={`cm3-ready-${m}`} name={`weight for ${MOVES[m].name.toLowerCase()}`} value={weightWords(you.targets[i].weight)} onStep={(by) => send({ type: 'weight', by, move: i })} />
          </View>
        ))}
      </Section>
      <Section name="Your sets of each">
        <View style={s.wrap} accessibilityRole="radiogroup">{[2, 3].map((n) => <Chip key={n} label={`${n} sets`} on={you.sets === n} onPress={() => send({ type: 'sets', sets: n })} testID={`cm3-sets-${n}`} />)}</View>
        {live.some((p) => p.sets !== you.sets) ? <T role="small" tone="soft">{names(live.filter((p) => p.sets !== you.sets))} chose {live.find((p) => p.sets !== you.sets)!.sets}. You meet again after each movement.</T> : null}
      </Section>
      <Section name="Others see">
        <View style={s.wrap} accessibilityRole="radiogroup">
          <Chip label="Only my sets" on={!you.showWeights} onPress={() => send({ type: 'show-weights', on: false })} testID="cm3-show-sets" />
          <Chip label="My weights too" on={you.showWeights} onPress={() => send({ type: 'show-weights', on: true })} testID="cm3-show-weights" />
        </View>
      </Section>
    </Page>
  );
}

export function Leave({ state, send, inset }: PageProps) {
  const live = state.plan!.people.filter((p) => p.way === 'live' && p.status !== 'stopped' && p.status !== 'finished'), done = setsDone(state);
  return (
    <Page inset={inset} foot={<Button label="Keep going" onPress={() => send({ type: 'go', screen: 'workout' })} testID="cm3-keep-going" />}>
      <View style={s.tight}><Title>Need to stop?</Title><T>{done ? `Your ${done} ${done === 1 ? 'set is' : 'sets are'} saved.` : 'Nothing is logged yet.'}{live.length ? ` ${names(live)} can carry on without you.` : ''}</T></View>
      <View style={s.block}>
        <Option label="Step away for a bit" about={`Come back to where you are.${live.length ? ` ${names(live)} will see you’re away.` : ''}`} onPress={() => send({ type: 'go', screen: 'away' })} testID="cm3-step-away" />
        <Option label="Do the rest another time" about={`What’s left stays open until ${state.plan!.from === 'priya' ? 'Friday' : 'Sunday'}.`} onPress={() => send({ type: 'stop', how: 'later' })} testID="cm3-later" />
        <Option label="End here" about={done ? 'What you did counts as your workout.' : 'Nothing is logged for today.'} onPress={() => send({ type: 'stop', how: 'early' })} testID="cm3-end" />
      </View>
    </Page>
  );
}

export function Finish({ state, send, inset }: PageProps) {
  const plan = state.plan!, { you } = state, mine = setsDone(state), all = setsAll(state), early = you.ended === 'early', together = !early && finishedTogether(state), busy = plan.people.filter((p) => p.way === 'live' && !['stopped', 'finished'].includes(p.status));
  const to = names(plan.people) || 'the others', priya = plan.from === 'priya';
  return (
    <Page inset={inset} foot={<Button label="Done" onPress={() => send({ type: 'done' })} testID="cm3-done" />}>
      <View style={s.tight}>
        <Title>{early ? (mine ? 'That counts' : 'Stopped for today') : together ? 'Finished together' : 'You’re finished'}</Title>
        <T accessibilityLiveRegion="polite">{early ? `You did ${mine} of ${all} sets.${busy.length ? ` ${names(busy)} can carry on.` : ''}` : busy.length ? `${names(busy)} ${busy.length > 1 ? 'are' : 'is'} still going. You can stay here or leave.` : priya ? 'Priya can see that you did it.' : `${WORKOUTS[plan.workout].name}, done today.`}</T>
        {early ? <Plain start label="Go back to the workout" icon="undo-2" onPress={() => send({ type: 'start' })} testID="cm3-unstop" /> : null}
      </View>
      <View style={s.block}>
        <View style={s.person}><View style={s.between}><T role="strong">You</T><T tone="soft">{mine} of {all} sets</T></View><Marks done={you.logs.map((l) => l.length)} sets={you.sets} label={`You did ${mine} of ${all} sets`} /></View>
        {plan.people.map((p) => (
          <View key={p.id} style={s.person}>
            <View style={s.between}><T role="strong">{p.name}</T><T tone="soft">{p.status === 'later' ? 'Before Sunday' : `${doneBy(p)} of ${allBy(p)} sets${p.status === 'earlier' ? ', yesterday' : ''}`}</T></View>
            <Marks done={p.done} sets={p.sets} label={`${p.name} did ${doneBy(p)} of ${allBy(p)} sets`} />
            {p.status === 'stopped' ? <View style={[s.between, s.wrap]}><T role="small" tone="soft">{p.open ? 'The rest stays open until Sunday.' : `${p.name} had to stop.`}</T><Plain label={p.open ? 'Undo' : 'Keep the rest open'} onPress={() => send({ type: 'open-rest', id: p.id, on: !p.open })} testID="cm3-finish-open" /></View> : null}
          </View>
        ))}
        <T role="small" tone="soft">{you.showWeights ? 'They see your sets and your weights.' : 'They see your sets, not your weights.'}</T>
      </View>
      <Section name={`Say something to ${to}`}><Say to={to} ready={priya ? ['Thanks for asking me', 'The rows were hard'] : ['Good to train with you', 'See you next time']} state={state} send={send} /></Section>
      <Section name="Same again next week?">
        {state.again ? <View><T>Asked {to}. You’ll see here when they answer.</T><Plain start label="Undo" icon="undo-2" onPress={() => send({ type: 'again', on: false })} testID="cm3-unagain" /></View>
          : <Plain start label={`Ask ${to}`} onPress={() => send({ type: 'again', on: true })} testID="cm3-again" />}
      </Section>
    </Page>
  );
}
