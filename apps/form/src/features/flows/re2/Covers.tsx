// What to do when something hurts, when you need to stop and when it may be serious, and how a workout is paused or ended.
// Every choice says what will happen before it is tapped, and can be undone after.
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { blockOf, canGoOn, doneSets, INFO, lastDone, leftOut, lighter, nextBlock, PLACES, rowOf, setsLeft, swapFor, targetText, yours, type Action, type State } from './model';
import { Still } from './person/Still';
import { useRoom } from './room';
import { c, s } from './tokens';
import { Button, T, Tap } from './ui';

type Props = { s: State; go: (a: Action) => void };
const sets = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
const kept = (n: number) => (n ? `Your ${sets(n)} ${n === 1 ? 'is' : 'are'} kept` : 'Nothing is counted against you');

export function Covers(props: Props) { return props.s.cover === 'help' ? <Help {...props} /> : props.s.cover === 'stop' ? <Stop {...props} /> : <Hurts {...props} />; }

function Page({ children, over, deep }: { children: ReactNode; /** Lies over the workout. */ over?: boolean; deep?: boolean }) {
  const room = useRoom();
  return <ScrollView style={[over ? s.cover : s.fill, deep ? s.onDeep : s.onPaper]} contentContainerStyle={[s.coverIn, { paddingTop: room.top, paddingBottom: room.bottom }]} accessibilityViewIsModal={over}>{children}</ScrollView>;
}
const Back = ({ go, to, children }: { go: Props['go']; to: Action; children: string }) => <Tap onPress={() => go(to)} testID="re2-back" style={s.back}><T as="strong" color={c.green}>{children}</T></Tap>;
const Serious = ({ go }: { go: Props['go'] }) => <Tap onPress={() => go({ type: 'open', cover: 'help' })} testID="re2-help-open" style={s.helpLine}><T as="strong" color={c.alert}>Chest pain, faint or can’t get your breath?</T></Tap>;

function Choice({ title, text, onPress, testID, first, children }: { title: string; text: string; onPress: () => void; testID: string; /** The one most people want here. */ first?: boolean; children?: ReactNode }) {
  return (
    <Tap onPress={onPress} testID={testID} label={`${title}. ${text}`} fill={first ? c.quiet : c.clear} style={[s.choice, first && s.first]}>
      <View style={s.choiceWords}><T as="head">{title}</T><T as="note" color={c.soft}>{text}</T></View>{children}
    </Tap>
  );
}

function Hurts({ s: st, go }: Props) {
  const room = useRoom(), { move } = blockOf(st), place = st.hurt?.place ?? null, swap = swapFor(move, place), row = rowOf(st), next = nextBlock(st), at = lastDone(st), pain = at ? st.blocks[at.block].rows[at.row].pain : undefined;
  // It was made lighter or swapped, and it still hurts: lifting less again is no longer offered.
  const again = st.checking && (pain === 'same' || pain === 'worse');
  const swapIt = <Choice key="swap" first={!again} testID="re2-swap" title={`Swap to ${INFO[swap.move].plain}`} text={swap.why} onPress={() => go({ type: 'swap' })}><Still move={swap.move} style={[s.picture, room.tall && !room.large && !again && s.pictureTall]} /></Choice>;
  const lighten = <Choice key="lighten" testID="re2-lighten" title="Make it lighter" text={`${targetText(lighter(move, row), move)}. It was ${targetText(row, move).replace(' reps', '')}`} onPress={() => go({ type: 'lighten' })} />;
  const skip = next ? <Choice key="skip" first={again && pain === 'same'} testID="re2-skip" title={`Skip ${INFO[move].plain}`} text={`Go on to ${INFO[next.move].plain}`} onPress={() => go({ type: 'skip' })} /> : null;
  const finish = <Choice key="finish" first={again && (pain === 'worse' || !next)} testID="re2-finish" title="Finish here" text={kept(doneSets(st))} onPress={() => go({ type: 'finish' })} />;
  return (
    <Page over>
      <Back go={go} to={{ type: 'close' }}>Back to my set</Back>
      <View style={s.coverWords}>
        <T as="title" accessibilityRole="header">{again ? 'Let’s leave this one' : 'Stop there for now'}</T>
        <T color={c.soft}>{again ? 'It hasn’t eased, so don’t push through it.' : 'Where does it hurt? You can skip this.'}</T>
      </View>
      {again ? null : <View style={s.places}>{PLACES.map((p) => { const on = place === p.id; return <Tap key={p.id} testID={`re2-place-${p.id}`} on={on} style={s.place} fill={on ? c.green : c.quiet} down={on ? c.greenDown : c.quietDown} onPress={() => go({ type: 'place', place: p.id })}><T as="strong" color={on ? c.paper : c.ink}>{p.label}</T></Tap>; })}</View>}
      <View style={s.choices}>{!again ? [swapIt, lighten, skip, finish] : pain === 'worse' ? [finish, skip, swapIt] : [skip, swapIt, finish]}</View>
      <View style={s.grow} />
      <Serious go={go} />
    </Page>
  );
}

function Stop({ s: st, go }: Props) {
  const { move } = blockOf(st), next = nextBlock(st);
  return (
    <Page over>
      <Back go={go} to={{ type: 'close' }}>Back to my set</Back>
      <View style={s.coverWords}><T as="title" accessibilityRole="header">That’s fine</T><T color={c.soft}>What suits you now?</T></View>
      <View style={s.choices}>
        <Choice first testID="re2-pause" title="Pause" text={`Everything waits at set ${st.row + 1} of ${INFO[move].plain}`} onPress={() => go({ type: 'pause' })} />
        {st.lastSet ? <Choice testID="re2-whole" title="Do the whole workout after all" text="The other sets come back" onPress={() => go({ type: 'last-set', on: false })} /> : <Choice testID="re2-last" title={st.phase === 'set' ? 'Finish after this set' : 'One more set, then finish'} text={`${INFO[move].name}, ${targetText(rowOf(st), move)}`} onPress={() => go({ type: 'last-set' })} />}
        {next ? <Choice testID="re2-skip" title={`Skip ${INFO[move].plain}`} text={`${sets(setsLeft(st))} left. Go on to ${INFO[next.move].plain}`} onPress={() => go({ type: 'skip' })} /> : null}
        <Choice testID="re2-finish" title="Finish here" text={kept(doneSets(st))} onPress={() => go({ type: 'finish' })} />
      </View>
      <View style={s.grow} />
      <Serious go={go} />
    </Page>
  );
}

function Help({ go }: Props) {
  const [called, setCalled] = useState(false);
  return (
    <Page over>
      <View style={s.center}>
        <T as="title" accessibilityRole="header">Stop and sit down</T>
        <T as="head">Chest pain, feeling faint or not getting your breath needs help now. Call, and tell someone near you.</T>
        <T color={c.soft} accessibilityLiveRegion="polite">{called ? 'In the app this opens your phone’s call screen. This sample doesn’t call anyone.' : 'Your workout is held where it is.'}</T>
      </View>
      <View style={s.foot}>
        <Button tone="alert" testID="re2-call" onPress={() => setCalled(true)}>Call emergency services</Button>
        <Button tone="quiet" testID="re2-help-finish" onPress={() => go({ type: 'finish' })}>Finish the workout</Button>
        <Button tone="quiet" testID="re2-help-back" onPress={() => go({ type: 'close' })}>I’m all right, go back</Button>
      </View>
    </Page>
  );
}

export function Paused({ s: st, go }: Props) {
  const { move } = blockOf(st);
  return (
    <Page deep>
      <View style={s.center}>
        <T as="title" color={c.onDeep} accessibilityRole="header">Paused</T>
        <T as="head" color={c.onDeep}>{`Set ${st.row + 1} of ${INFO[move].plain} is waiting: ${targetText(rowOf(st), move)}.`}</T>
        <T color={c.onDeepSoft}>Take as long as you need.</T>
      </View>
      <View style={s.foot}>
        <Button tone="light" testID="re2-resume" onPress={() => go({ type: 'resume' })}>Carry on</Button>
        <Tap onPress={() => go({ type: 'finish' })} testID="re2-finish" style={s.button} down={c.onDeepDown}><T as="head" color={c.onDeep}>Finish here</T></Tap>
      </View>
    </Page>
  );
}

/** One movement in words: what was lifted, and how it felt if every set was answered. */
function told(b: State['blocks'][number], hurt: State['hurt']): string {
  const rows = b.rows.filter((r) => r.done), felt = rows.flatMap((r) => (r.felt ? [r.felt] : [])), same = rows.every((r) => r.reps === rows[0].reps && r.weight === rows[0].weight);
  const sore = hurt?.move === b.move && b.rows.some((r) => r.pain) ? (hurt.place && hurt.place !== 'other' ? ` ${yours(hurt.place).replace('y', 'Y')} hurt.` : ' Something hurt.') : '';
  const feel = felt.length < rows.length ? sore : felt.every((f) => f === felt[0]) ? ` Felt ${felt[0]}.` : ` Felt ${felt.slice(0, -1).join(', ')}, then ${felt[felt.length - 1]}.`;
  return `${sets(rows.length)}${same ? ` of ${targetText(rows[0], b.move)}` : `: ${rows.map((r) => targetText(r, b.move)).join(', ')}`}.${feel}`;
}

export function Ended({ s: st, go }: Props) {
  const left = leftOut(st), did = st.blocks.filter((b) => b.rows.some((r) => r.done)), hurt = st.hurt;
  if (st.phase === 'saved') return (
    <Page>
      <View style={s.center}>
        <T as="title" accessibilityRole="header">Saved</T>
        <T as="head">{`${sets(doneSets(st))} today.${left.length && st.leftover === 'thursday' ? ' The rest is in Thursday’s workout.' : ''}`}</T>
        {hurt && st.remember ? <T color={c.soft}>{`Before ${INFO[hurt.move].plain} next time, Form asks how ${yours(hurt.place)} is.`}</T> : null}
      </View>
      <Button tone="quiet" testID="re2-again" onPress={() => go({ type: 'again' })}>Try the sample again</Button>
    </Page>
  );
  return (
    <Page>
      {canGoOn(st) ? <Back go={go} to={{ type: 'back' }}>Back to the workout</Back> : null}
      <View style={s.coverWords}><T as="title" accessibilityRole="header">{left.length ? 'Finished for today' : 'All done'}</T></View>
      <View style={s.did}>{did.map((b, i) => <View key={i} style={s.line}><T as="head">{INFO[b.move].name}</T><T color={c.soft}>{told(b, hurt)}</T></View>)}</View>
      {left.length ? (
        <View>
          <T as="head">Not done today</T><T color={c.soft}>{left.map((x) => `${sets(x.sets)} of ${INFO[x.move].plain}`).join(', ')}</T>
          <View style={s.twoWays} accessibilityRole="radiogroup" accessibilityLabel="Not done today">
            {([['thursday', 'Add to Thursday'], ['leave', 'Leave them out']] as const).map(([id, label]) => { const on = (st.leftover ?? 'leave') === id; return <Tap key={id} role="radio" on={on} testID={`re2-left-${id}`} style={s.half} fill={on ? c.green : c.quiet} down={on ? c.greenDown : c.quietDown} onPress={() => go({ type: 'leftover', to: id })}><T as="strong" color={on ? c.paper : c.ink}>{label}</T></Tap>; })}
          </View>
        </View>
      ) : null}
      {hurt ? <Tap role="checkbox" on={st.remember} onPress={() => go({ type: 'remember', on: !st.remember })} testID="re2-remember" style={s.note}><View style={[s.noteBox, st.remember && s.noteOn]}>{st.remember ? <View style={s.tick} /> : null}</View><T style={s.choiceWords}>{`Ask how ${yours(hurt.place)} is before ${INFO[hurt.move].plain} next time`}</T></Tap> : null}
      <View style={s.grow} />
      <Button testID="re2-save" onPress={() => go({ type: 'save' })}>Save and close</Button>
    </Page>
  );
}
