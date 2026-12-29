// Everything around the week: being asked in, choosing what is seen, going quiet, the crew itself, leaving, and starting one.
import { useState, type Dispatch, type ReactNode } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import {
  activeIds, audience, CREW_LIMIT, DAYS, LEVELS, levelOf, names, PEOPLE, QUIET_BACK, seen, TODAY, yourEntries,
  type Action, type Entry, type PersonId, type ShareKey, type State,
} from './model';
import { Appear, Button, Chip, Head, Link, Said, T, Toggle, useLook } from './ui';
import { c } from './tokens';

type Props = { state: State; send: Dispatch<Action> };
const CONTACTS: readonly PersonId[] = ['grace', 'tom', 'nadia'];
const COUNT = ['Nobody', 'One person', 'Two people', 'Three people', 'Four people', 'Five people', 'Six people'];

function Page({ head, hold, foot, children }: { head: ReactNode; hold?: ReactNode; foot?: ReactNode; children: ReactNode }) {
  const { s, big } = useLook();
  return (
    <View style={s.fill}>
      {head}
      {big ? null : hold}
      <ScrollView style={s.scroll} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">{big ? hold : null}{children}</ScrollView>
      {foot ? <View style={s.pageFoot}>{foot}</View> : null}
    </View>
  );
}

export function Invite({ state, send }: Props) {
  const { s } = useLook();
  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.invite}>
      <View style={s.inviteWords}>
        <View style={s.groupWide}>
          <T style={[s.lead, s.onDeepSoft]}>Ruth is asking you in</T>
          <T accessibilityRole="header" style={[s.display, s.inviteTitle, s.onDeep]}>Join Morning crew?</T>
          <T style={[s.lead, s.onDeep]}>Ruth, Imani, Walter and Elena</T>
        </View>
        <View style={s.points}>
          <T style={[s.body, s.onDeep]}>You share one week: what you’ve done and what you’re planning. It starts fresh every Monday.</T>
          <T style={[s.body, s.onDeep]}>One tap cheers someone on, or says hello when they have nothing planned.</T>
          <T style={[s.body, s.onDeep]}>Nobody is ranked. A plan you don’t get to just goes, and nobody is told.</T>
        </View>
      </View>
      {state.declined ? (
        <Appear style={s.groupWide}>
          <T accessibilityLiveRegion="polite" style={[s.lead, s.onDeep]}>You said not now. Ruth isn’t told, and the invitation stays open until Sunday.</T>
          <Button testID="cm1-reconsider" tone="paper" label="Look again" onPress={() => send({ type: 'reconsider' })} />
          <Button testID="cm1-start-own" tone="plain-deep" label="Start a crew of my own" onPress={() => send({ type: 'go', route: 'start' })} />
        </Appear>
      ) : (
        <View style={s.group}>
          <Button testID="cm1-invite-next" tone="paper" label="Choose what they’ll see" onPress={() => send({ type: 'go', route: 'choose' })} />
          <Button testID="cm1-decline" tone="plain-deep" label="Not now" onPress={() => send({ type: 'decline' })} />
        </View>
      )}
    </ScrollView>
  );
}

const SAMPLE: Entry = {
  id: 'sample', who: 'you', day: 0, kind: 'done', what: 'Lower body', minutes: 34, time: '5:45 PM', at: 1,
  moves: ['Back squat, 95 lb', 'Romanian deadlift, 75 lb', 'Calf raise, bodyweight'],
};
const SAMPLE_PLAN: Entry = { id: 'sample-plan', who: 'you', day: TODAY, kind: 'plan', what: 'Upper body', time: '6 PM', at: 1 };

/** Your own days, word for word as the crew reads them. Built from the same rule the week uses. */
function Glimpse({ state }: { state: State }) {
  const { s, quiet } = useLook();
  const all = DAYS.flatMap((_, day) => yourEntries(state, day)).filter((x) => !x.onlyMe);
  const examples = [all.find((x) => x.kind === 'plan') ?? SAMPLE_PLAN, all.find((x) => x.kind === 'done' && x.moves) ?? SAMPLE];
  const others = state.starting ? state.picked : audience(state);
  return (
    <View style={[s.glimpse, s.glimpseHold, quiet && s.glimpseOnQuiet]} testID="cm1-glimpse" accessibilityLiveRegion="polite">
      <T style={s.smallSemi}>{state.quiet ? 'They see “Quiet” for now. After that:' : others.length ? `What ${names(others)} read${others.length === 1 ? 's' : ''}` : 'Nobody sees your week'}</T>
      {examples.map((entry) => {
        const view = others.length ? seen(entry, state.share) : null;
        return (
          <View key={entry.id} style={[s.glimpseRow, entry.kind === 'done' && s.glimpseLast]}>
            <View style={s.nameLine}><T style={s.name}>You</T><T style={s.small}>{`${entry.day === TODAY ? 'Today' : DAYS[entry.day].name}${view?.time ? `, ${view.time}` : ''}`}</T></View>
            <Appear key={view ? view.line + view.moves.length : 'none'}>
              <T style={[s.body, !view && s.soft]}>{view ? view.line : 'Nothing shared'}</T>
              {view?.moves.length ? <T style={s.small}>{view.moves.join('. ')}</T> : null}
            </Appear>
          </View>
        );
      })}
    </View>
  );
}

const SWITCHES: readonly { key: ShareKey; label: string }[] = [
  { key: 'what', label: 'What I did' }, { key: 'long', label: 'How long it took' }, { key: 'time', label: 'The time of day' },
  { key: 'moves', label: 'Exercises and weights' }, { key: 'plans', label: 'What I’m planning' },
];

/** The same choices before joining and any day after. The words at the top are the result. */
export function See({ state, send, joining }: Props & { joining: boolean }) {
  const { s } = useLook();
  const level = levelOf(state.share);
  const back = () => send({ type: 'go', route: !joining ? 'week' : state.starting ? 'start' : 'invite' });
  return (
    <Page
      head={<><Head onBack={back} /><Head title={joining ? 'What will they see?' : 'What they see'} /></>}
      hold={<Glimpse state={state} />}
      foot={joining ? <Button testID="cm1-join" label={state.starting ? 'Send the invitations' : 'Join Morning crew'} onPress={() => send({ type: 'join' })} /> : null}>
      <View style={s.chips} accessibilityRole="radiogroup">
        {LEVELS.map((l) => <Chip key={l.id} role="radio" testID={`cm1-level-${l.id}`} label={l.label} on={level === l.id} onPress={() => send({ type: 'level', id: l.id })} />)}
      </View>
      <View>
        {SWITCHES.map((x) => <Toggle key={x.key} testID={`cm1-share-${x.key}`} label={x.label} on={state.share[x.key]} onPress={() => send({ type: 'share', key: x.key })} />)}
      </View>
      {state.starting ? null : (
        <View style={s.group}>
          <T accessibilityRole="header" style={s.lead}>Who sees it</T>
          <View style={s.chips}>
            {state.members.map((m) => <Chip key={m.id} role="checkbox" testID={`cm1-who-${m.id}`} label={PEOPLE[m.id]} on={!state.hiddenFrom.includes(m.id)} onPress={() => send({ type: 'hide', who: m.id })} />)}
          </View>
          {state.hiddenFrom.length ? <T accessibilityLiveRegion="polite" style={s.small}>{`${names(state.hiddenFrom)} will see “Nothing shared for today”, and won’t be told why.`}</T> : null}
        </View>
      )}
      <T style={s.small}>Never shown: your body weight, health notes, what you say to Coach, or a plan you didn’t get to.</T>
      <T style={s.small}>{joining ? 'Nothing is shared until you join. You can change all of this any day.' : 'Changes count at once, for the whole week.'}</T>
    </Page>
  );
}

export function GoQuiet({ state, send }: Props) {
  const { s } = useLook();
  const [span, setSpan] = useState<'week' | 'two'>('week');
  const back = QUIET_BACK[span], others = audience(state);
  return (
    <Page
      head={<><Head onBack={() => send({ type: 'go', route: 'week' })} /><Head title="Go quiet for a while" /></>}
      foot={<Button testID="cm1-quiet-start" label={`Go quiet until ${back}`} onPress={() => send({ type: 'go-quiet', span })} />}>
      <View style={s.group}>
        <View style={s.chips} accessibilityRole="radiogroup">
          <Chip role="radio" testID="cm1-quiet-week" label="The rest of this week" on={span === 'week'} onPress={() => setSpan('week')} />
          <Chip role="radio" testID="cm1-quiet-two" label="Next week too" on={span === 'two'} onPress={() => setSpan('two')} />
        </View>
        <T style={s.small}>You can come back sooner, whenever you like.</T>
      </View>
      <View style={[s.glimpse, s.glimpseOnQuiet]}>
        <T style={s.smallSemi}>{others.length ? `What ${names(others)} read${others.length === 1 ? 's' : ''}` : 'Nobody sees your week'}</T>
        <View><T style={s.name}>You</T><T style={s.body}>{`Quiet, back ${back}`}</T></View>
      </View>
      <View style={s.points}>
        <T style={s.body}>Nobody can nudge you while you’re quiet.</T>
        <T style={s.body}>Your own workouts and plan carry on. What you do in this time stays with you, even after you’re back.</T>
        <T style={s.body}>You can still look in and cheer.</T>
      </View>
    </Page>
  );
}

export function Crew({ state, send }: Props) {
  const { s } = useLook();
  const total = state.members.length + 1, left = CREW_LIMIT - total;
  const free = CONTACTS.filter((id) => !state.members.some((m) => m.id === id));
  return (
    <Page head={<><Head onBack={() => send({ type: 'go', route: 'week' })} /><Head title={state.crewName} /></>}>
      <View style={s.group}>
        <T style={s.small}>{left ? `${COUNT[total]}, ${left === 1 ? 'one place' : `${left} places`} left` : `${COUNT[total]}. That’s a full crew.`}</T>
        <View>
        <View style={s.member}><T style={s.name}>You</T>{state.quiet ? <T style={s.small}>{`Quiet, back ${QUIET_BACK[state.quiet]}`}</T> : null}</View>
        {state.members.map((m) => (
          <View key={m.id} style={s.member} testID={`cm1-member-${m.id}`}>
            <T style={s.name}>{PEOPLE[m.id]}</T>
            {m.status === 'asked' ? (
              <View style={s.undoLine}>
                <Said>Asked</Said>
                <Link testID={`cm1-crew-unask-${m.id}`} label="Undo" hint={`Take back the invitation to ${PEOPLE[m.id]}`} style={s.actUndoText} onPress={() => send({ type: 'unask', who: m.id })} />
              </View>
            ) : <T style={s.small}>{m.status === 'quiet' ? 'Quiet, back Monday' : state.hiddenFrom.includes(m.id) ? 'Doesn’t see your week' : state.quiet ? '' : 'Sees your week'}</T>}
          </View>
        ))}
        </View>
      </View>
      {left > 0 && free.length ? (
        <View style={s.group}>
          <T accessibilityRole="header" style={s.lead}>Ask someone in</T>
          <View style={s.chips}>{free.map((id) => <Chip key={id} testID={`cm1-ask-in-${id}`} label={PEOPLE[id]} hint={`Ask ${PEOPLE[id]} to join`} onPress={() => send({ type: 'ask-in', who: id })} />)}</View>
          <T style={s.small}>Everyone sees who you asked. They choose what to show before they join.</T>
        </View>
      ) : null}
      <View style={s.grow} />
      <Button testID="cm1-leave" tone="quiet" label="Leave the crew" onPress={() => send({ type: 'go', route: 'leave' })} />
    </Page>
  );
}

export function Leave({ state, send }: Props) {
  const { s } = useLook();
  return (
    <Page
      head={<><Head onBack={() => send({ type: 'go', route: 'crew' })} /><Head title={`Leave ${state.crewName}?`} /></>}
      foot={(
        <>
          <Button testID="cm1-leave-yes" label="Leave the crew" onPress={() => send({ type: 'leave' })} />
          <Button testID="cm1-stay" tone="plain" label="Stay" onPress={() => send({ type: 'go', route: 'week' })} />
        </>
      )}>
      <View style={s.points}>
        <T style={s.body}>{`${names(activeIds(state)) || 'They'} will see that you left. Nobody is given a reason.`}</T>
        <T style={s.body}>Your days disappear from their week straight away, and so do your cheers and nudges.</T>
        <T style={s.body}>Your own workouts and plan stay exactly as they are.</T>
      </View>
      {state.quiet ? null : (
        <View style={[s.glimpse, s.glimpseOnQuiet]}>
          <T style={s.lead}>Only need a break?</T>
          <T style={s.body}>Go quiet instead. They see that you’re away and when you’re back, and your place is kept.</T>
          <Link testID="cm1-leave-quiet" label="Go quiet for a while" onPress={() => send({ type: 'go', route: 'quiet' })} />
        </View>
      )}
    </Page>
  );
}

export function Left({ state, send }: Props) {
  const { s } = useLook();
  return (
    <ScrollView style={s.scroll} contentContainerStyle={s.invite}>
      <View style={s.inviteWords}>
        <T accessibilityRole="header" style={s.display}>You’re not in a crew</T>
        {state.before ? (
          <View style={s.group}>
            <Said>{`You left ${state.before.crewName}`}</Said>
            <T style={s.body}>Until midnight you can go back and find it as it was. After that, someone in the crew can ask you in again.</T>
            <Link testID="cm1-rejoin" label="Undo, go back" style={s.actUndoText} onPress={() => send({ type: 'rejoin' })} />
          </View>
        ) : null}
        <T style={s.body}>A crew is three to six people who know each other, sharing one week. The rest of the app works the same without one.</T>
      </View>
      <View style={s.group}>
        <Button testID="cm1-start" label="Start a crew" onPress={() => send({ type: 'go', route: 'start' })} />
        <Button testID="cm1-have-invite" tone="plain" label="See Ruth’s invitation" onPress={() => send({ type: 'go', route: 'invite' })} />
      </View>
    </ScrollView>
  );
}

export function Start({ state, send }: Props) {
  const { s } = useLook();
  const count = state.picked.length, enough = count >= 2;
  return (
    <Page
      head={<><Head onBack={() => send({ type: 'go', route: 'gone' })} /><Head title="Start a crew" /></>}
      foot={<Button testID="cm1-start-next" label="Choose what they’ll see" disabled={!enough} onPress={() => send({ type: 'go', route: 'choose' })} />}>
      <View style={s.group}>
        <T style={s.lead}>Who’s in it?</T>
        <View style={s.chips}>
          {(['ruth', 'walter', 'imani', ...CONTACTS] as const).map((id) => <Chip key={id} role="checkbox" testID={`cm1-pick-${id}`} label={PEOPLE[id]} on={state.picked.includes(id)} onPress={() => send({ type: 'pick', who: id })} />)}
        </View>
        <T style={s.small} accessibilityLiveRegion="polite">
          {enough ? `You, ${names(state.picked)}.${count >= CREW_LIMIT - 1 ? ' That’s a full crew.' : ''}` : `Choose ${count ? 'one more person' : 'at least two people'}. Five at most, so it stays small.`}
        </T>
      </View>
      <View style={s.group}>
        <T style={s.lead}>What’s it called?</T>
        <TextInput testID="cm1-name" accessibilityLabel="Crew name" placeholder="Our crew" placeholderTextColor={c.soft} allowFontScaling={false} maxLength={28}
          value={state.starting ? state.crewName : ''} onChangeText={(name) => send({ type: 'name', name })} style={[s.input, s.inputAlone]} />
      </View>
    </Page>
  );
}
