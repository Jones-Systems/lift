import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import type { Move, Profile, Session } from '../../../contract';
import { answer, eased, leave, lighter, openers, openersDuring, say, stopNow, type Answer, type Way } from '../coach/answers';
import { k } from '../coach/tokens';
import { loadText } from '../model';
import { lift, Tap } from '../motion';
import { Steps } from '../plan/MoveRow';
import { useDawn } from '../state';
import { face } from '../tokens';
import { BodyCredit, Turnable } from '../Turnable';
import { swapMove } from '../workout/change';
import { Button, Chip, d, Head, Leaf, On, Txt, useGround, useGutter, useLarge } from '../ui';

/** The open workout in which a symptom came up, so closing this page does not lose it. */
let hurtIn: { id: string; grave: boolean } | undefined;

type Line = { id: number; mine?: boolean; answer: Answer; settled?: string };

/** Words come up a short way from the side they were said on. */
function Said({ mine, still, children }: { mine?: boolean; still: boolean; children: ReactNode }) {
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    up.value = still ? 1 : withDelay(mine ? 0 : k.reply, withTiming(1, { duration: 380, easing: lift }));
    return () => cancelAnimation(up);
  }, [mine, still, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - up.value) * (mine ? d.gap.xxl : 0) }, { translateY: (1 - up.value) * d.gap.xl }] }));
  return <Animated.View style={[mine ? s.mine : s.theirs, motion]}>{children}</Animated.View>;
}

function Shown({ move, playing }: { move: Move; playing: boolean }) {
  const short = useWindowDimensions().height < k.short;
  return (
    <View style={s.shown}>
      {playing && <>
        <View style={{ height: short ? k.stage.short : k.stage.height }}>
          <Turnable move={move} playing label={`${move.name} demonstration`} style={StyleSheet.absoluteFill} />
        </View>
        <BodyCredit />
      </>}
      <Steps cues={move.cues ?? [move.cue]} />
    </View>
  );
}

export function Coach() {
  const dawn = useDawn();
  const { profile, plan, active, reduced, topic, go } = dawn;
  const ground = useGround();
  const large = useLarge();
  const gutter = useGutter();
  const short = useWindowDimensions().height < k.short;
  const today = active?.plan ?? plan;
  const stop = active?.entries.length ? 'Save and stop' : 'End workout';
  const [draft, setDraft] = useState('');
  const count = useRef(1);
  const scroll = useRef<ScrollView>(null);
  const tops = useRef<Record<number, number>>({});
  const thread = useRef(0);
  const [lines, setLines] = useState<Line[]>(() => {
    if (topic === 'unwell') return [{ id: 0, answer: stopNow(!!active) }];
    if (active && hurtIn?.id === active.id) return [{ id: 0, answer: leave(hurtIn.grave) }];
    if (topic === 'not-working') return [{ id: 0, answer: { text: 'What’s getting in the way?', next: [say.lighter, say.change, say.show, say.unwell] } }];
    return [];
  });
  const hurt = lines.filter(line => line.answer.body).at(-1)?.answer.body === 'hurt';
  /** Said at any time since the last word that all is well. A smaller complaint afterwards does not take it back. */
  const grave = hurt && lines.slice(lines.findLastIndex(line => line.answer.body === 'well') + 1).some(line => line.answer.grave);
  useEffect(() => { if (active && lines.length) hurtIn = hurt ? { id: active.id, grave } : undefined; }, [active, grave, hurt, lines.length]);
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
    add({ mine: true, answer: { text: words } }, { answer: answer(words, { profile, plan: today, active, hurt, grave }) });
  };
  const settleOffer = (id: number, words: string, reply: Answer) => {
    haptic('success');
    setLines(old => [...old.map(line => line.id === id ? { ...line, settled: words } : line), { id: count.current++, answer: reply }]);
  };
  // Bring the newest question, or what followed a choice, to the top. A long answer is then read from its first word.
  const showLatest = () => {
    const from = lines.at(-2)?.mine && !alarm ? lines.at(-2) : last;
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
  /** A change to the workout under way, with the way back beside it. */
  const during = (id: number, next: Session, words: string, reply: Answer) => {
    if (!active) return;
    dawn.setActive(next);
    settleOffer(id, words, { ...reply, offer: { kind: 'undo', undo: () => dawn.setActive(active) } });
  };
  const makeLighter = (id: number) => {
    const next = lighter(today, profile.unit, active?.entries), result = eased(today, next, profile.unit);
    if (!result) { settleOffer(id, 'No change', { text: 'This is already as light as I can make it.', more: 'A shorter workout may help.', next: [say.shorter, say.change] }); return; }
    if (active) {
      during(id, { ...active, plan: next, pending: undefined }, 'Lighter', { text: `Done. ${result}`, more: active.entries.length ? 'Sets you’ve logged stay as they are.' : undefined });
      return;
    }
    const kept = dawn.edited('a') ? plan : undefined;
    dawn.setPlan('a', next);
    settleOffer(id, 'Lighter', { text: `Done. ${result}`, offer: { kind: 'undo', undo: () => kept ? dawn.setPlan('a', kept) : dawn.resetPlan('a') } });
  };
  const visit: Record<Way, () => void> = { edit: () => go.edit('a'), schedule: go.schedule, settings: go.settings, snack: go.snack, today: go.today };
  const pauseTraining = (id: number) => {
    const undo = dawn.setProfile({ ...profile, avoid: 'pause' }, true);
    settleOffer(id, 'Training paused', { text: 'Training is paused.', more: 'Once you’ve been checked, choose Resume training on Plan, or tell me here.', offer: { kind: 'undo', undo }, next: [] });
  };

  function offerOf({ id, answer: { offer }, settled }: Line, latest: boolean) {
    if (!offer) return null;
    // Only the newest demonstration is alive, so there is never more than one person on the page.
    if (offer.kind === 'move') return <Shown move={offer.move} playing={latest} />;
    if (settled) return <Settled words={settled} />;
    // After a symptom, nothing said before it leads back into exercise.
    if (hurt && !['rest', 'stop', 'undo', 'resume'].includes(offer.kind)) return null;
    if (offer.kind === 'ways') return <View style={s.offers}>{offer.ways.map(way => <Button key={way.to} label={way.label} onPress={visit[way.to]} />)}</View>;
    if (offer.kind === 'rest' || offer.kind === 'stop') return (
      <View style={s.choices}>
        {active ? <Button label={stop} onPress={go.stop} />
          // A pause is a quiet choice beside the way out, never the answer to an emergency.
          : <><Button kind="soft" label="Back to Today" onPress={go.today} /><Button kind="plain" label={say.pause} onPress={() => pauseTraining(id)} /></>}
      </View>
    );
    if (offer.kind === 'resume') return <View style={s.offers}><Button label={say.resume} onPress={() => { dawn.resumeTraining(); settleOffer(id, 'Training is on again', { text: 'Training is on again. Take the first workout gently.', body: 'well', next: [say.show, say.time, say.unwell] }); }} /></View>;
    if (offer.kind === 'lighter') return <View style={s.offers}><Button label="Yes, make it lighter" onPress={() => makeLighter(id)} /></View>;
    // An older offer keeps only what can still be done.
    if (offer.kind === 'swap') return active?.plan.moves.some(move => move.id === offer.from.id) && (
      <View style={s.choices}>
        {offer.options.filter(option => !active.plan.moves.some(move => move.id === option.id)).map(option => (
          <Pick key={option.id} label={option.name} detail={`${option.reps} reps, ${loadText(option.kg, profile.unit)}`}
            press={() => during(id, swapMove(active, offer.from.id, option), option.name, { text: `Done. ${option.name} takes the place of the ${offer.from.name.toLowerCase()}.`, more: 'Go back when you’re ready.' })} />
        ))}
      </View>
    );
    if (offer.kind === 'easier') return (
      <View style={s.choices}>
        {active ? <Button label={stop} onPress={go.stop} />
          : <Button label={say.pause} onPress={() => pauseTraining(id)} />}
        {!!offer.joint && !active && <Button kind="soft" label={`Go easy on my ${offer.joint}`} onPress={() => chooseProfile(id, `Going easy on your ${offer.joint}`, { ...profile, avoid: offer.joint! })} />}
        <Button kind="soft" label={say.lighter} onPress={() => makeLighter(id)} />
      </View>
    );
    if (offer.kind === 'undo') return <View style={s.offers}><Button kind="soft" icon="undo-2" label="Undo changes" disabled={!latest} onPress={() => { offer.undo(); settleOffer(id, 'Undone', undone); }} /></View>;
    return (
      <View style={s.choices}>
        {offer.choices.map(choice => (
          <Pick key={choice.label} label={choice.label} detail={choice.detail} press={() => chooseProfile(id, choice.label, choice.profile)} />
        ))}
      </View>
    );
  }

  /** While an answer has its own button to press, only that and what belongs to it are offered. */
  const offered = last?.answer.offer?.kind;
  const waiting = !!offered && offered !== 'move' && offered !== 'undo' && !last?.settled && !last?.answer.next;
  const said = lines.filter(line => line.mine).at(-1)?.answer.text;
  const strip = alarm || waiting ? [] : suggestions.filter(words => words !== say.unwell && words !== said);
  const name = profile.name.trim();
  const note = <Txt role="small" tone="muted" center={!large} style={!large && { paddingHorizontal: gutter }}>{`Sample coach, not medical advice.${plan.total ? '' : '\nTraining is paused.'}`}</Txt>;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.page}>
      <Head title="Coach" back={active || topic !== 'open' ? go.back : undefined} backLabel={active ? 'Close Coach' : 'Back'}>
        {lines.length > 0 && topic === 'open' && <Button kind="plain" label="Start over" text={large ? 'Clear' : undefined} onPress={() => setLines(active && hurt ? [{ id: count.current++, answer: leave(grave) }] : [])} style={s.edge} />}
      </Head>
      <ScrollView ref={scroll} style={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.thread, { paddingHorizontal: gutter }]} onContentSizeChange={showLatest}>
        {!lines.length && (
          <View style={[s.open, short && s.openShort]}>
            <View style={s.hello}>
              <Txt role={short || large ? 'big' : 'huge'} header>{active ? 'What do you need?' : name ? `How can I help,${name.length > 12 ? ' ' : '\u00a0'}${name}?` : 'How can I help?'}</Txt>
              <Txt role={short ? 'body' : 'lead'} tone="muted">{active ? 'Your workout is paused. Sets you’ve logged are kept.' : 'Pick one, or write it below.'}</Txt>
            </View>
            <View style={s.starters}>{strip.map(words => <Chip key={words} label={words} onPress={() => ask(words)} />)}</View>
          </View>
        )}
        <View accessibilityLiveRegion="polite" style={s.lines} onLayout={event => { thread.current = event.nativeEvent.layout.y; showLatest(); }}>
          {lines.map((line, i) => (
            <View key={line.id} onLayout={event => { tops.current[line.id] = event.nativeEvent.layout.y; showLatest(); }}>
              <Said mine={line.mine} still={reduced || line.id === 0}>
                {line.answer.alert ? <Care answer={line.answer}>{offerOf(line, i === lines.length - 1)}</Care> : <>
                  <View style={line.mine ? [s.bubble, { backgroundColor: ground.panelOn }] : s.words}>
                    <Txt role={line.mine ? 'body' : 'lead'}>{line.answer.text}</Txt>
                    {!!line.answer.more && <Txt tone="muted">{line.answer.more}</Txt>}
                  </View>
                  {offerOf(line, i === lines.length - 1)}
                </>}
              </Said>
            </View>
          ))}
          {lines.length > 0 && strip.length > 0 && (
            <Said key={last?.id} still={reduced}><View style={s.starters}>{strip.map(words => <Chip key={words} label={words} onPress={() => ask(words)} />)}</View></Said>
          )}
        </View>
        {/* Large words need the room above the text box for what was said. */}
        {large && note}
      </ScrollView>
      <View style={s.dock}>
        {/* Always in reach, from the first view on, whatever the text size. */}
        {!alarm && <Button kind="soft" label={say.unwell} onPress={() => ask(say.unwell)} style={[s.unwell, { marginHorizontal: gutter }]} />}
        <On ground="leaf"><Ask draft={draft} write={setDraft} send={() => ask(draft)} /></On>
        {!large && note}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Safety words stand on the light surface, away from everything else that was said. */
function Care({ answer: { text, more, advice, kept }, children }: { answer: Answer; children: ReactNode }) {
  return (
    <Leaf style={s.care}>
      <View accessibilityRole="alert" style={s.words}>
        <Txt role="title">{more}</Txt>
        <Txt role="strong">{text}</Txt>
        {!!advice && <Txt>{advice}</Txt>}
      </View>
      {children}
      {!!kept && <Txt role="small" tone="muted">{kept}</Txt>}
    </Leaf>
  );
}

/** One thing to choose, with what it means below its name. */
function Pick({ label, detail, press }: { label: string; detail: string; press(): void }) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={`${label}. ${detail}`} onPress={press} style={[s.choice, { backgroundColor: ground.panelOn }]}>
      <Txt role="strong">{label}</Txt>
      <Txt role="small" tone="muted">{detail}</Txt>
    </Tap>
  );
}

/** What was chosen, left where the choice was. */
function Settled({ words }: { words: string }) {
  const ground = useGround();
  return <View style={s.done}><Icon name="check" size={d.icon.inline} color={ground.accent} /><Txt role="strong" tone="accent">{words}</Txt></View>;
}

function Ask({ draft, write, send }: { draft: string; write(text: string): void; send(): void }) {
  const ground = useGround();
  const gutter = useGutter();
  const large = useLarge();
  const ready = !!draft.trim();
  const [writing, setWriting] = useState(false);
  return (
    <View style={[s.ask, { marginHorizontal: gutter, backgroundColor: ground.panel, borderColor: writing ? ground.mark : ground.panel }]}>
      <TextInput value={draft} onChangeText={write} onFocus={() => setWriting(true)} onBlur={() => setWriting(false)} onSubmitEditing={send} returnKeyType="send" submitBehavior="submit"
        accessibilityLabel="Message to Coach" placeholder={large ? 'Ask Coach' : 'Ask, or say how it feels'} placeholderTextColor={ground.muted} style={[s.input, { color: ground.ink }]} testID="coach-input" />
      {/* Quiet until there is something to send, never faded: a pale button would look broken. */}
      <Tap accessibilityLabel="Send" accessibilityState={{ disabled: !ready }} disabled={!ready} onPress={send} depth={0.94}
        style={[s.send, { backgroundColor: ready ? ground.action : ground.soft }]}>
        <Icon name="send" size={d.icon.button} color={ready ? ground.onAction : ground.onSoft} />
      </Tap>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  edge: { paddingRight: 0 },
  thread: { flexGrow: 1, gap: d.gap.md, paddingBottom: d.gap.md },
  open: { gap: d.gap.xl, paddingTop: d.gap.xl },
  openShort: { gap: d.gap.lg, paddingTop: d.gap.sm },
  hello: { gap: d.gap.sm },
  starters: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  unwell: { alignSelf: 'flex-start' },
  lines: { gap: d.gap.xl },
  mine: { alignSelf: 'flex-end', maxWidth: k.mine },
  theirs: { gap: d.gap.md },
  words: { gap: d.gap.sm },
  bubble: { paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md, borderRadius: d.round.lg },
  care: { padding: d.gap.xl, gap: d.gap.lg },
  offers: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  choices: { gap: d.gap.sm },
  choice: { minHeight: d.touch, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md, borderRadius: d.round.md, justifyContent: 'center' },
  done: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  shown: { gap: d.gap.md },
  dock: { gap: d.gap.sm, paddingVertical: d.gap.sm },
  ask: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, borderRadius: d.round.xl, borderWidth: d.gap.hair, padding: d.gap.hair },
  send: { width: d.touch, height: d.touch, borderRadius: d.round.full, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: d.touch, minWidth: 0, paddingHorizontal: d.gap.lg, fontFamily: face.regular, ...d.type.body, lineHeight: undefined, outlineWidth: 0, outlineStyle: 'solid' },
});
