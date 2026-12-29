import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../../../features/shared/icons';
import { formatRest } from '../../../../features/training/workoutView';
import { Still } from '../Turnable';
import type { Entry, Move, Profile, Session } from '../../../contract';
import { areaOf, closeSwaps, countOf, loadText } from '../model';
import { Rise, Tap } from '../motion';
import { Button, Row, Section, Sheet, Txt, useGround, useGutter, useLarge } from '../ui';
import { grounds } from '../tokens';
import { canSkip, fewer, lighter, retarget, skipMove, swapMove } from './change';
import { StepList } from './Cues';
import { d, w } from './tokens';

export type Help = 'unwell' | 'not-working';

/** One way to get help. Each stands on its own panel, so the three are easy to hit with a tired hand. */
function HelpRow({ icon, label, detail, index, onPress }: { icon: IconName; label: string; detail: string; index: number; onPress(): void }) {
  const ground = useGround();
  const large = useLarge();
  return (
    <Rise index={index}>
      <Tap accessibilityLabel={label} accessibilityHint={detail} onPress={onPress} style={[s.help, { backgroundColor: ground.panel }]}>
        {!large && <Icon name={icon} size={d.icon.button} color={ground.accent} />}
        <View style={s.words}>
          <Txt role="strong">{label}</Txt>
          <Txt role="small" tone="muted">{detail}</Txt>
        </View>
        <Icon name="chevron-right" size={d.icon.row} color={ground.muted} />
      </Tap>
    </Rise>
  );
}

/** A pause with help within reach. Nothing here is lost by waiting. */
export function Pause({ session, seconds, short, resume, leave, help, coach }: {
  session: Session; seconds: number; short: boolean; resume(): void; leave(): void; help(kind: Help): void; coach(): void;
}) {
  const gutter = useGutter();
  const large = useLarge();
  const done = session.entries.length;
  const next = session.plan.moves.find(move => session.entries.filter(entry => entry.moveId === move.id).length < move.sets);
  const later = <Button label="Leave for now" hint="Your workout is kept for later" kind="plain" onPress={leave} />;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-break" contentContainerStyle={[s.content, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <View style={[s.top, (short || large) && s.topShort]}>
          <Txt role={large ? 'title' : short ? 'big' : 'huge'} header>Take your time.</Txt>
          <Txt role={short || large ? 'body' : 'lead'} tone="muted">
            {done ? `${done === 1 ? 'Your set is' : `Your ${done} sets are`} kept, ${formatRest(seconds * 1000)} in.${next ? ` ${next.name} is next when you are ready.` : ''}` : `Nothing is lost. ${next ? `${next.name} is` : 'Your workout is'} here when you are ready.`}
          </Txt>
        </View>
        <View style={s.helps}>
          <HelpRow index={0} icon="heart" label="I’m not feeling well" detail="Gentle steps, and when to get help" onPress={() => help('unwell')} />
          <HelpRow index={1} icon="repeat" label="This isn’t working for me" detail="Swap it, make it lighter or skip it" onPress={() => help('not-working')} />
          <HelpRow index={2} icon="message-circle" label="Ask the coach" detail="About this exercise or anything else" onPress={coach} />
          {large && later}
        </View>
      </ScrollView>
      <View testID="workout-actions" style={[s.dock, { paddingHorizontal: gutter }]}>
        <Button label="Resume workout" onPress={resume} />
        {!large && later}
      </View>
    </View>
  );
}

const gentle = ['Stop where you are. You don’t have to finish.', 'Sit down somewhere steady and loosen anything tight.', 'Sip some water and let your breath slow down.'];

/** The warning signs come first at every size, in plain sight. Then calm steps, and what to do with the workout. */
export function Unwell({ sets, close, stop, coach }: { sets: number; close(): void; stop(): void; coach(): void }) {
  const ground = grounds.leaf;
  return (
    <Sheet title="Let’s stop for now" close={close} testID="help-unwell" footer={(
      <View style={s.ends}>
        <Button label={sets ? 'Save and stop' : 'End workout'} onPress={stop} />
        <Button label="Ask the coach" icon="message-circle" kind="soft" onPress={coach} />
      </View>
    )}>
      <View style={[s.alert, { backgroundColor: ground.panel }]} accessibilityRole="alert">
        <View style={s.words}>
          <Txt role="strong" tone="accent">When to get medical help now</Txt>
          <Txt>If you have chest pain, trouble breathing, or feel faint, call your local emergency number.</Txt>
        </View>
      </View>
      <StepList steps={gentle} />
    </Sheet>
  );
}

/** Exercises that could stand in. One tap swaps, and it can be changed back. */
export function Swaps({ move, session, profile, choose }: { move: Move; session: Session; profile: Profile; choose(session: Session, text: string): void }) {
  const ground = useGround();
  const gutter = useGutter();
  const large = useLarge();
  const options = closeSwaps(move, session.plan, profile);
  if (!options.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter }} contentContainerStyle={[s.swaps, { paddingHorizontal: gutter }]}>
      {options.map(option => (
        <Tap key={option.id} accessibilityLabel={`Swap to ${option.name}`} accessibilityHint={option.cue}
          onPress={() => choose(swapMove(session, move.id, option), `${move.name} is now ${option.name}.`)}
          style={[s.swap, { backgroundColor: ground.panel }, large && s.swapLarge]}>
          <View pointerEvents="none" style={s.swapArt}>
            <Still move={option} size={w.help.still} />
          </View>
          <Txt role="small" tone="accent">{areaOf(option)}</Txt>
          <Txt role="strong">{option.name}</Txt>
          <Txt role="small" tone="muted">{option.weighted ? loadText(option.kg, profile.unit) : 'bodyweight'}</Txt>
        </Tap>
      ))}
    </ScrollView>
  );
}

/** Ways to make the exercise fit today. Each one says what will change before it is chosen. */
export function NotWorking({ move, number, draft, session, profile, unit, close, coach, choose }: {
  move: Move; number: number; draft: Entry; session: Session; profile: Profile; unit: Profile['unit']; close(): void; coach(): void;
  choose(session: Session, text: string): void;
}) {
  const ground = grounds.leaf;
  const left = move.sets - number + 1;
  const eased = lighter(draft, unit);
  const shorter = fewer(draft);
  const after = session.plan.moves[session.plan.moves.findIndex(item => item.id === move.id) + 1];
  const rest = left === 1 ? 'the last set' : `the next ${left} sets`;
  return (
    <Sheet title="Let’s make it fit" detail={`${move.name} · ${countOf(left, 'set')} to go`} close={close} testID="help-not-working"
      footer={<Button label="Ask the coach" icon="message-circle" kind="soft" onPress={coach} />}>
      <Section title="Swap it for another" />
      <Swaps move={move} session={session} profile={profile} choose={choose} />
      <View>
        {move.weighted && draft.kg > 0 && (
          <Row before={<Icon name="chevrons-down" size={d.icon.button} color={ground.action} />} after={null} title="Make it lighter" detail={`${loadText(eased.kg, unit)} for ${rest}`}
            onPress={() => choose(retarget(session, move.id, draft, set => lighter(set, unit)), `Changed to ${loadText(eased.kg, unit)}.`)} />
        )}
        {draft.reps > 1 && (
          <Row before={<Icon name="minus" size={d.icon.button} color={ground.action} />} after={null} title="Fewer reps" detail={`${countOf(shorter.reps, 'rep')} for ${rest}`}
            onPress={() => choose(retarget(session, move.id, draft, fewer), `Changed to ${countOf(shorter.reps, 'rep')}.`)} />
        )}
        {canSkip(session, move.id) && (
          <Row before={<Icon name="skip-forward" size={d.icon.button} color={ground.action} />} after={null} title="Skip this exercise" detail={after ? `On to ${after.name}` : 'That finishes today’s workout'}
            onPress={() => choose(skipMove(session, move), `${move.name} can wait for another day.`)} />
        )}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  top: { flexGrow: 1, justifyContent: 'center', gap: d.gap.md, paddingTop: d.gap.xxl, paddingBottom: d.gap.xxl },
  topShort: { gap: d.gap.xs, paddingTop: d.gap.sm, paddingBottom: d.gap.lg },
  helps: { gap: d.gap.sm, paddingBottom: d.gap.md },
  help: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md, minHeight: d.touch + d.gap.xl, borderRadius: d.round.lg },
  words: { flex: 1, gap: d.gap.hair },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.sm, gap: d.gap.xs },
  ends: { gap: d.gap.sm },
  alert: { padding: d.gap.lg, borderRadius: d.round.lg },
  swaps: { gap: d.gap.sm, paddingVertical: d.gap.xs },
  swap: { width: w.help.swap, padding: d.gap.md, borderRadius: d.round.lg },
  swapLarge: { width: w.help.swapLarge },
  swapArt: { alignItems: 'center', marginBottom: d.gap.sm },
});
