import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { PaperFigure } from '../../../../features/shared/illustration';
import { haptic } from '../../../../features/shared/motion';
import type { Move, Profile } from '../../../contract';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import { OnTheBench } from '../../../coach/OnTheBench';
import { answer, lighter, openers, openersDuring, say, stopNow, type Answer, type Way } from '../coach/answers';
import { settle, Tap } from '../motion';
import { useDawn } from '../state';
import { BodyCredit, Turnable } from '../Turnable';
import { Button, d, Head, IconButton, light, theme, Txt, useGutter, useLarge } from '../ui';

type Line = { id: number; mine?: boolean; answer: Answer; settled?: string };

/** Words arrive from the side they were said on and settle with a small lean. */
function Said({ mine, still, children }: { mine?: boolean; still: boolean; children: ReactNode }) {
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    up.value = still ? 1 : withDelay(mine ? 0 : 90, withSpring(1, settle));
    return () => cancelAnimation(up);
  }, [mine, still, up]);
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: (1 - up.value) * (mine ? 46 : -30) }, { translateY: (1 - up.value) * 18 },
      { rotate: `${(1 - up.value) * (mine ? 3 : -2.4)}deg` },
    ],
  }));
  return <Animated.View style={[mine ? s.mine : s.theirs, motion]}>{children}</Animated.View>;
}

function MoveCard({ move, reduced, turning }: { move: Move; reduced: boolean; /** Only the newest one can be turned. */ turning: boolean }) {
  const flat = (
    <PlannedGrip move={move}>
      <PaperFigure movement={move.movement} size={d.coach.figure} state={reduced ? 'still' : 'demo'} label={`${move.name} demonstration`} />
    </PlannedGrip>
  );
  return (
    <View style={s.move}>
      {turning ? (
        <>
          <Turnable move={move} size={d.coach.figure} playing={!reduced} label={`${move.name} demonstration`}>{flat}</Turnable>
          <BodyCredit />
        </>
      ) : flat}
      <View style={s.cues}>
        {(move.cues ?? [move.cue]).map((cue, i) => (
          <View key={cue} style={s.cue}>
            <View style={s.dot}><Txt role="small">{i + 1}</Txt></View>
            <Txt style={s.fill}>{cue}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Coach() {
  const dawn = useDawn();
  const { profile, plan, active, reduced, topic, go } = dawn;
  const large = useLarge();
  const gutter = useGutter();
  const { height } = useWindowDimensions();
  const short = height < 720;
  const today = active?.plan ?? plan;
  const [draft, setDraft] = useState('');
  const count = useRef(1);
  const scroll = useRef<ScrollView>(null);
  const tops = useRef<Record<number, number>>({});
  const thread = useRef(0);
  const [lines, setLines] = useState<Line[]>(() => {
    if (topic === 'unwell') return [{ id: 0, answer: stopNow(!!active) }];
    if (topic === 'not-working') return [{ id: 0, answer: { text: 'No problem at all. What’s getting in the way?', next: [say.lighter, say.change, say.show, say.unwell] } }];
    return [];
  });
  const last = lines.at(-1);
  /** While safety words are the newest thing said, nothing else on the page competes with them. */
  const alarm = !!last?.answer.alert;
  const suggestions = (last && !last.mine ? last.answer.next : undefined) ?? (active ? openersDuring : openers);
  const add = (...more: Omit<Line, 'id'>[]) => setLines(old => [...old, ...more.map(line => ({ ...line, id: count.current++ }))]);
  const ask = (text: string) => {
    const words = text.trim();
    if (!words) return;
    haptic('selection');
    setDraft('');
    add({ mine: true, answer: { text: words } }, { answer: answer(words, { profile, plan: today, active }) });
  };
  const settleOffer = (id: number, words: string, reply: Answer) => {
    haptic('success');
    setLines(old => [...old.map(line => line.id === id ? { ...line, settled: words } : line), { id: count.current++, answer: reply }]);
  };
  // Bring the newest question to the top, so a long answer is read from its first word.
  const showLatest = () => {
    const from = alarm ? last : lines.filter(line => line.mine).at(-1) ?? last;
    if ((lines.length > 1 || alarm) && from && tops.current[from.id] !== undefined) scroll.current?.scrollTo({ y: thread.current + tops.current[from.id] - d.gap.sm, animated: !reduced });
  };
  const undone: Answer = { text: 'All back the way it was.' };
  const chooseProfile = (id: number, label: string, next: Profile) => {
    const undo = dawn.setProfile(next, true);
    settleOffer(id, label, {
      text: `Done. ${label}, starting with ${active ? 'your next workout' : 'today’s workout'}.`,
      offer: { kind: 'undo', undo },
    });
  };
  const makeLighter = (id: number) => {
    if (active) {
      const before = active.plan;
      dawn.setActive({ ...active, plan: lighter(before, profile.unit, active.entries), pending: undefined });
      settleOffer(id, 'Lighter', { text: 'Done. Every set you have left is lighter.', more: 'Your logged sets stay as you did them. If you’ve already typed numbers for this set, check them first.' });
      return;
    }
    const kept = dawn.edited('a') ? plan : undefined;
    dawn.setPlan('a', lighter(plan, profile.unit));
    settleOffer(id, 'Lighter', { text: 'Done. Today’s workout is a step lighter.', offer: { kind: 'undo', undo: () => kept ? dawn.setPlan('a', kept) : dawn.resetPlan('a') } });
  };
  const visit: Record<Way, () => void> = { edit: () => go.edit('a'), schedule: go.schedule, settings: go.settings, snack: go.snack, today: go.today };
  const pauseTraining = (id: number) => {
    const undo = dawn.setProfile({ ...profile, avoid: 'pause' }, true);
    settleOffer(id, 'Training paused', { text: 'Training is paused.', more: 'Once you’ve been checked, choose Resume training on Plan, or tell me here.', offer: { kind: 'undo', undo }, next: [] });
  };

  function offerOf({ id, answer: { offer }, settled }: Line, latest: boolean) {
    if (!offer) return null;
    if (offer.kind === 'move') return <MoveCard move={offer.move} reduced={reduced || !latest} turning={latest} />;
    if (settled) return <View style={s.done}><Icon name="circle-check" size={20} color={theme.action} /><Txt role="strong" tone="action">{settled}</Txt></View>;
    if (offer.kind === 'ways') return <View style={s.offers}>{offer.ways.map(way => <Button key={way.to} kind="soft" label={way.label} onPress={visit[way.to]} />)}</View>;
    if (offer.kind === 'rest') return (
      <View style={s.offers}>
        {active ? <Button kind="soft" label="Go back and save" onPress={go.back} /> : <><Button label={say.pause} onPress={() => pauseTraining(id)} /><Button kind="soft" label="Back to Today" onPress={go.today} /></>}
      </View>
    );
    if (offer.kind === 'resume') return <View style={s.offers}><Button kind="sun" label={say.resume} onPress={() => { dawn.resumeTraining(); settleOffer(id, 'Training is on again', { text: 'Welcome back. Start gently.', next: [say.show, say.time, say.unwell] }); }} /></View>;
    if (offer.kind === 'lighter') return <View style={s.offers}><Button kind="sun" label="Make it lighter" onPress={() => makeLighter(id)} /></View>;
    if (offer.kind === 'undo') return <View style={s.offers}><Button kind="soft" icon="undo-2" label="Undo changes" disabled={!latest} onPress={() => { offer.undo(); settleOffer(id, 'Undone', undone); }} /></View>;
    return (
      <View style={s.offers}>
        {offer.choices.map(choice => (
          <Tap key={choice.label} accessibilityLabel={`${choice.label}. ${choice.detail}`} onPress={() => chooseProfile(id, choice.label, choice.profile)} style={s.choice}>
            <Txt role="strong">{choice.label}</Txt>
            <Txt role="small" tone="muted">{choice.detail}</Txt>
          </Tap>
        ))}
      </View>
    );
  }

  const chip = (words: string) => (
    <Tap key={words} accessibilityLabel={words} onPress={() => ask(words)} style={[s.chip, words === say.unwell && s.chipCare]}>
      {words === say.unwell && <Icon name="heart" size={18} color={theme.accent} />}
      <Txt role="strong">{words}</Txt>
    </Tap>
  );
  // A short phone keeps the way to report pain in view and lets the rest slide sideways.
  const sideways = lines.length > 0 || (short && !large);
  const strip = alarm ? [] : lines.length ? suggestions : suggestions.filter(words => words !== say.unwell);
  // Very large text only has room for two, so the way to report pain goes first.
  const roomy = [...strip].sort((a, b) => Number(b === say.unwell) - Number(a === say.unwell)).slice(0, 2);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.page}>
      <Head title="Coach" back={active || topic !== 'open' ? go.back : undefined} backLabel={active ? 'Close Coach' : 'Back'}>
        {lines.length > 0 && topic === 'open' && <Button kind="plain" label="Start over" text={large ? 'Clear' : undefined} onPress={() => setLines([])} />}
      </Head>
      <ScrollView ref={scroll} style={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.thread, { paddingHorizontal: gutter }]}
        onContentSizeChange={showLatest}>
        {!alarm && !large && <OnTheBench theme={theme} reduced={reduced} height={short || lines.length ? d.coach.artShort : d.coach.art} />}
        {!lines.length && (
          <>
            <Txt role={large ? 'strong' : short ? 'title' : 'big'} header center>{active ? 'I’m right here.' : profile.name.trim() ? `Hi ${profile.name.trim()}, how can I help?` : 'How can I help?'}</Txt>
            {!(short || large) && <Txt tone="muted" center>{active ? 'Your workout is paused and safe.' : 'Tell me in your own words, or pick a place to start.'}</Txt>}
            <View style={s.starters}>{(sideways ? [say.unwell] : large ? [say.unwell, ...suggestions.filter(words => words !== say.unwell)] : suggestions).map(chip)}</View>
          </>
        )}
        <View accessibilityLiveRegion="polite" style={s.lines} onLayout={event => { thread.current = event.nativeEvent.layout.y; showLatest(); }}>
          {lines.map((line, i) => (
            <View key={line.id} onLayout={event => { tops.current[line.id] = event.nativeEvent.layout.y; showLatest(); }}>
              <Said mine={line.mine} still={reduced || line.id === 0}>
              <View accessibilityRole={line.answer.alert ? 'alert' : undefined} style={[s.bubble, line.mine ? s.bubbleMine : line.answer.alert ? s.bubbleCare : s.bubbleTheirs]}>
                <Txt role={line.answer.alert ? large ? 'strong' : 'title' : line.answer.more ? 'strong' : 'body'}>{line.answer.text}</Txt>
                {!!line.answer.more && <Txt>{line.answer.more}</Txt>}
              </View>
              {offerOf(line, i === lines.length - 1)}
              </Said>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={s.dock}>
        {sideways && strip.length > 0 && (large ? <View style={[s.starters, { paddingHorizontal: gutter }]}>{roomy.map(chip)}</View> : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.strip, { paddingHorizontal: gutter }]}>{strip.map(chip)}</ScrollView>
        ))}
        <View style={[s.ask, { marginHorizontal: gutter }]}>
          <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={() => ask(draft)} returnKeyType="send" submitBehavior="submit"
            accessibilityLabel="Message to Coach" placeholder={large ? 'Ask Coach' : 'Ask, or say how it feels'} placeholderTextColor={theme.muted} style={s.input} testID="coach-input" />
          <IconButton label="Send" icon="arrow-up-right" onPress={() => ask(draft)} disabled={!draft.trim()} color={theme.onAction} fillColor={theme.action} />
        </View>
        {!(large && lines.length > 0) && <Txt role="small" tone="muted" center>{`Sample coach, not medical advice.${plan.total ? '' : ' Training is paused.'}`}</Txt>}
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  fill: { flex: 1 },
  thread: { flexGrow: 1, gap: d.gap.md, paddingBottom: d.gap.md },
  starters: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: d.gap.sm, paddingTop: d.gap.sm },
  strip: { gap: d.gap.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.sm, borderRadius: d.round.lg, backgroundColor: light.butter },
  chipCare: { backgroundColor: light.peach },
  lines: { gap: d.gap.md },
  mine: { alignSelf: 'flex-end', maxWidth: d.coach.wide, transformOrigin: 'right bottom' },
  theirs: { alignSelf: 'flex-start', maxWidth: d.coach.wide, gap: d.gap.sm, transformOrigin: 'left bottom' },
  bubble: { paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md, gap: d.gap.xs, borderRadius: d.round.lg },
  bubbleMine: { backgroundColor: light.butter, borderBottomRightRadius: d.gap.xs },
  bubbleTheirs: { backgroundColor: theme.soft, borderBottomLeftRadius: d.gap.xs },
  bubbleCare: { backgroundColor: light.peach, borderBottomLeftRadius: d.gap.xs, gap: d.gap.sm },
  offers: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  choice: { minHeight: d.touch, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.sm, borderRadius: d.round.lg, backgroundColor: light.sun, justifyContent: 'center' },
  done: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, paddingHorizontal: d.gap.sm },
  move: { ...d.cut.b, backgroundColor: light.cream, padding: d.gap.md, alignItems: 'center', gap: d.gap.sm },
  cues: { alignSelf: 'stretch', gap: d.gap.sm },
  cue: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  dot: { width: d.gap.xxl, height: d.gap.xxl, borderRadius: d.gap.lg, backgroundColor: light.sun, alignItems: 'center', justifyContent: 'center' },
  dock: { gap: d.gap.sm, paddingTop: d.gap.sm, paddingBottom: d.gap.sm },
  ask: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, backgroundColor: theme.card, borderRadius: d.round.xl, borderWidth: v3.stroke.outline, borderColor: theme.action, padding: d.gap.xs },
  input: { flex: 1, minHeight: d.touch, minWidth: 0, paddingHorizontal: d.gap.md, color: theme.ink, fontFamily: theme.body, ...d.type.body, lineHeight: undefined },
});
