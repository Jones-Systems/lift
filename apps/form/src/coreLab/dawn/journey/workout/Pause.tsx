import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../../features/shared/icons';
import { PaperFigure } from '../../../../features/shared/illustration';
import { formatRest } from '../../../../features/training/workoutView';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Entry, Move, Profile, Session } from '../../../contract';
import { countOf, loadText, swapsFor } from '../model';
import { Rise, Tap } from '../motion';
import { Button, Sheet, theme, Txt, useGutter, useLarge } from '../ui';
import { canSkip, fewer, lighter, raysOf, retarget, skipMove, swapMove } from './change';
import { StepSun } from './Cues';
import { Landscape, Sky } from './Stage';
import { SunFan } from './SunFan';
import { d, fan, light, w } from './tokens';

export type Help = 'unwell' | 'not-working';

/** Three small paper pictures, so the ways to get help are told apart before they are read. */
function HelpArt({ kind }: { kind: Help | 'coach' }) {
  const size = w.help.art;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 52 52">
        <Circle cx={26} cy={26} r={25} fill={kind === 'unwell' ? light.sky : kind === 'coach' ? light.leaf : light.butter} />
        {kind === 'unwell' ? (
          <>
            <Path fill={light.rim} d="M16 13L36 12L33.5 42Q26 44 18.5 42Z" />
            <Path fill={light.mat} d="M17 22Q22 19 26 22T35 21L33.5 42Q26 44 18.5 42Z" />
            <Path fill={light.matDeep} d="M17.6 29Q24 33 34.6 27L33.5 42Q26 44 18.5 42Z" />
          </>
        ) : kind === 'not-working' ? (
          <>
            <Path fill={light.ember} d="M12 22Q17 10 30 13L30 7L41 17L31 26L31 20Q21 18 18 25Z" />
            <Path fill={light.mat} d="M40 30Q35 42 22 39L22 45L11 35L21 26L21 32Q31 34 34 27Z" />
          </>
        ) : (
          <>
            <Path fill={light.matDeep} d="M10 15Q26 10 41 14Q44 25 40 34Q32 36 25 35L16 43L17 34Q12 33 10 31Q8 22 10 15Z" />
            <Path fill={light.sun} d="M18 27Q26 14 34 26Q26 31 18 27Z" />
          </>
        )}
      </Svg>
    </View>
  );
}

function HelpCard({ kind, label, detail, cut, index, short, onPress }: {
  kind: Help | 'coach'; label: string; detail: string; cut: keyof typeof d.cut; index: number; short: boolean; onPress(): void;
}) {
  const large = useLarge();
  return (
    <Rise index={index} tilt={index % 2 ? -1 : 1}>
      <Tap accessibilityLabel={label} accessibilityHint={detail} onPress={onPress} style={[s.help, short && s.helpShort, d.cut[cut]]}>
        {!large && <HelpArt kind={kind} />}
        <View style={s.words}>
          <Txt role="strong">{label}</Txt>
          {!short && !large && <Txt role="small" tone="muted">{detail}</Txt>}
        </View>
        <Icon name="chevron-right" size={22} color={theme.muted} />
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
  const { width } = useWindowDimensions();
  const done = session.entries.length;
  const later = <Button label="Leave for now" hint="Your workout is kept for later" kind="plain" onPress={leave} />;
  // On a small phone, and with large words, the three ways to get help come before the picture and their second lines.
  const height = short ? 56 : 168;
  const unit = short ? 0.28 : 0.72;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-break" contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {!large && (
          <View style={{ height, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Sky width={width} height={height} />
            <View style={[s.sun, { left: (width - fan.width * unit) / 2, top: height * 0.84 - fan.y * unit }]}><SunFan unit={unit} entries={session.entries} total={raysOf(session.plan)} still /></View>
            <View style={[s.ground, { height: height * 0.46 }]}><Landscape width={width} height={height * 0.46} /></View>
          </View>
        )}
        <View style={[s.body, (short || large) && s.bodyShort, { paddingHorizontal: gutter }]}>
          <View>
            <Txt role={large ? 'title' : 'big'} header>Take your time.</Txt>
            {!large && <Txt tone="muted">{done ? `${done === 1 ? 'Your set is' : `Your ${done} sets are`} safe. ${formatRest(seconds * 1000)} so far.` : 'Your workout waits right here.'}</Txt>}
          </View>
          <HelpCard short={short} index={0} cut="a" kind="unwell" label="I’m not feeling well" detail="Gentle steps, and when to get help" onPress={() => help('unwell')} />
          <HelpCard short={short} index={1} cut="b" kind="not-working" label="This isn’t working for me" detail="Swap it, make it lighter or skip it" onPress={() => help('not-working')} />
          <HelpCard short={short} index={2} cut="c" kind="coach" label="Ask the coach" detail="About this exercise or anything else" onPress={coach} />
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
export function Unwell({ sets, close, save, coach }: { sets: number; close(): void; save(): void; coach(): void }) {
  const large = useLarge();
  return (
    <Sheet title="Let’s stop for now" close={close} testID="help-unwell" footer={<Button label="Ask the coach" icon="message-circle" onPress={coach} />}>
      <View style={[s.alert, large && s.alertLarge, d.cut.b]} accessibilityRole="alert">
        {!large && <Icon name="heart" size={24} color={theme.accent} />}
        <View style={s.words}>
          <Txt role="strong">When to get medical help now</Txt>
          <Txt>If you have chest pain, trouble breathing, or feel faint, call your local emergency number.</Txt>
        </View>
      </View>
      <View style={s.steps}>
        {gentle.map((step, i) => (
          <Rise key={step} index={i}><View style={s.step}><StepSun number={i + 1} on /><Txt style={s.words}>{step}</Txt></View></Rise>
        ))}
      </View>
      {sets > 0 && <Button label={sets === 1 ? 'Save the set I’ve done' : `Save the ${sets} sets I’ve done`} kind="soft" onPress={save} />}
    </Sheet>
  );
}

function Choice({ icon, label, detail, onPress }: { icon: IconName; label: string; detail: string; onPress(): void }) {
  return (
    <Tap accessibilityLabel={label} accessibilityHint={detail} onPress={onPress} style={s.choice}>
      <View style={s.badge}><Icon name={icon} size={22} color={theme.action} /></View>
      <View style={s.words}>
        <Txt role="strong">{label}</Txt>
        <Txt role="small" tone="muted">{detail}</Txt>
      </View>
    </Tap>
  );
}

/** Movements that could stand in, shown moving-figure first. One tap swaps, and it can be changed back. */
export function Swaps({ move, session, profile, choose }: { move: Move; session: Session; profile: Profile; choose(session: Session, text: string): void }) {
  const gutter = useGutter();
  const large = useLarge();
  const options = swapsFor(move, session.plan, profile).slice(0, 6);
  if (!options.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter }} contentContainerStyle={[s.swaps, { paddingHorizontal: gutter }]}>
      {options.map((option, i) => (
        <Tap key={option.id} accessibilityLabel={`Swap to ${option.name}`} accessibilityHint={option.cue}
          onPress={() => choose(swapMove(session, move.id, option), `Swapped to ${option.name}.`)}
          style={[s.swap, large && s.swapLarge, i % 2 ? d.cut.a : d.cut.b]}>
          <View pointerEvents="none" style={s.swapArt}>
            <PlannedGrip move={option}><PaperFigure movement={option.movement} size={w.help.swapFigure} decorative /></PlannedGrip>
          </View>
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
  const left = move.sets - number + 1;
  const eased = lighter(draft, unit);
  const shorter = fewer(draft);
  const after = session.plan.moves[session.plan.moves.findIndex(item => item.id === move.id) + 1];
  const rest = left === 1 ? 'the last set' : `the next ${left} sets`;
  return (
    <Sheet title="Let’s make it fit" detail={`${move.name} · ${countOf(left, 'set')} to go`} close={close} testID="help-not-working"
      footer={<Button label="Ask the coach" icon="message-circle" kind="soft" onPress={coach} />}>
      <Txt role="strong" header>Swap it for another</Txt>
      <Swaps move={move} session={session} profile={profile} choose={choose} />
      <View>
        {move.weighted && draft.kg > 0 && (
          <Choice icon="chevrons-down" label="Make it lighter" detail={`${loadText(eased.kg, unit)} for ${rest}`}
            onPress={() => choose(retarget(session, move.id, draft, set => lighter(set, unit)), `Changed to ${loadText(eased.kg, unit)}.`)} />
        )}
        {draft.reps > 1 && (
          <Choice icon="minus" label="Fewer reps" detail={`${countOf(shorter.reps, 'rep')} for ${rest}`}
            onPress={() => choose(retarget(session, move.id, draft, fewer), `Changed to ${countOf(shorter.reps, 'rep')}.`)} />
        )}
        {canSkip(session, move.id) && (
          <Choice icon="skip-forward" label="Skip this exercise" detail={after ? `On to ${after.name}` : 'That finishes today’s workout'}
            onPress={() => choose(skipMove(session, move), `${move.name} can wait for another day.`)} />
        )}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  sun: { position: 'absolute' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  body: { gap: d.gap.md, paddingTop: d.gap.lg, paddingBottom: d.gap.md },
  bodyShort: { gap: d.gap.sm, paddingTop: d.gap.sm },
  help: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, padding: d.gap.md, backgroundColor: theme.card,
    shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.lg, shadowOffset: { width: 0, height: d.gap.xs } as const, elevation: d.gap.hair },
  helpShort: { paddingVertical: d.gap.xs },
  words: { flex: 1 },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.sm, gap: d.gap.xs },
  steps: { gap: d.gap.md, paddingBottom: d.gap.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  alertLarge: { padding: d.gap.md },
  alert: { flexDirection: 'row', gap: d.gap.md, padding: d.gap.lg, backgroundColor: light.peach },
  choice: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch + d.gap.md, paddingVertical: d.gap.xs },
  badge: { width: d.touch, height: d.touch, borderRadius: d.round.lg, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' },
  swaps: { gap: d.gap.md, paddingVertical: d.gap.xs },
  swap: { width: w.help.swap, padding: d.gap.md, backgroundColor: theme.card, borderWidth: v3.stroke.outline, borderColor: light.glow },
  swapLarge: { width: w.help.swapLarge },
  swapArt: { alignItems: 'center', marginTop: -d.gap.sm, marginBottom: d.gap.xs },
});
