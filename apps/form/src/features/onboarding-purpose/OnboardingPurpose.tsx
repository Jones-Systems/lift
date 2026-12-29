// "What it is for": an onboarding that begins with moments from the person's life and stays tied to them. This file owns the
// answers, the way forward and back, Undo, and the sheets. Answers live only in this screen.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewReducedMotion, usePreviewTextScale } from '../shared/previewEnvironment';
import { URGENT_SIGNS } from './facts';
import { Button, Evidence, Fill, Glyph, LightField, s, Settle, Sheet, SkinProvider, Tap, TextButton, Txt, useSkin, type OpenSheet, type Skin } from './kit';
import { EXAMPLE, INITIAL, inWords, isStep, missing, momentOf, SKIPPABLE, STEPS, STEP_IDS, summary, type Answers, type StepId } from './model';
import { Confirm, Plan, Start, type Session } from './plan';
import { About, Ahead, Asks, Careful, Experience, LookStep, Moments, PlaceStep, Research, Today, Week, Welcome, type StepProps, type UndoState } from './screens';
import { DEFAULT_TYPE, EASIER_SCALE, easier, GROUNDS, S, TYPE_SETS, type TypeSetId } from './tokens';
import { buildWorkout, workoutName } from './model';
import { Workout } from './Workout';

const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.location !== 'undefined';
const query = (key: string): string | null => (web ? new URLSearchParams(window.location.search).get(key) : null);

/** Tells a preview page around this one which screen is showing. Only the screen's name is sent. */
function announce(screen: string) {
  if (!web) return;
  try {
    if (window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
    const url = new URL(window.location.href);
    if (url.searchParams.get('page') === 'onboarding-purpose') { url.searchParams.set('state', screen); window.history.replaceState(window.history.state, '', url); }
  } catch { /* A sandboxed frame may refuse; the page works the same. */ }
}

type Panel = { kind: 'evidence'; sheet: Parameters<OpenSheet>[0] } | { kind: 'answers' } | { kind: 'urgent' } | { kind: 'account' } | { kind: 'confirm' } | { kind: 'done' } | null;

export function OnboardingPurpose({ initialStep }: { initialStep?: string }) {
  const first: StepId = isStep(initialStep) ? initialStep : initialStep === 'workout' ? 'start' : 'welcome';
  const [step, setStep] = useState<StepId>(first), [workout, setWorkout] = useState(initialStep === 'workout'), [saved, setSaved] = useState(false), [session, setSession] = useState<Session>(null);
  const [a, setA] = useState<Answers>(() => (STEP_IDS.indexOf(first) > 1 ? EXAMPLE : INITIAL)), [far, setFar] = useState(STEP_IDS.indexOf(first)), [way, setWay] = useState<1 | -1>(1);
  const [undo, setUndo] = useState<UndoState>(null), [panel, setPanel] = useState<Panel>(null), [asked, setAsked] = useState(false), [shift, setShift] = useState(0);
  const system = useReduceMotion(), forced = usePreviewReducedMotion(), preview = usePreviewTextScale(), { width, height, fontScale } = useWindowDimensions(), insets = useSafeAreaInsets(), scroll = useRef<ScrollView>(null);
  const easy = a.look === 'easier', calm = system || forced || query('motion') === 'reduced';
  const typeParam = query('type'), typeSet: TypeSetId = typeParam && typeParam in TYPE_SETS ? (typeParam as TypeSetId) : DEFAULT_TYPE;
  const skin = useMemo<Skin>(() => {
    const scale = (preview ?? 1) * (easy ? EASIER_SCALE : 1);
    return { g: easy ? easier(GROUNDS[step]) : GROUNDS[step], scale, typeSet, calm, easy, narrow: width < S.narrow, low: height < S.low, large: scale * (preview ? 1 : Math.max(1, fontScale)) > 1.3 };
  }, [step, easy, preview, typeSet, calm, width, height, fontScale]);

  useEffect(() => { announce(workout ? 'workout' : step); }, [step, workout]);
  const none = a.moments.length === 0, go = useCallback((wanted: StepId) => {
    // Everything after the moments is built from them, so without one the way always leads back there.
    const held = none && STEP_IDS.indexOf(wanted) > 1, to: StepId = held ? 'moments' : wanted, i = STEP_IDS.indexOf(to); setWay(i >= STEP_IDS.indexOf(step) ? 1 : -1); setStep(to); setFar((f) => Math.max(f, i)); setUndo(null); setAsked(held); setShift(0); setPanel(null); scroll.current?.scrollTo({ y: 0, animated: false });
  }, [step, none]);
  const shown = useRef(step);
  useEffect(() => {
    // The page's title takes the focus when the step changes, so a screen reader says where the person is.
    if (shown.current === step) return; shown.current = step;
    if (!web || typeof document === 'undefined') return;
    const title = document.querySelector<HTMLElement>('[data-testid="purpose-title"]'); if (!title) return;
    title.setAttribute('tabindex', '-1'); title.style.outline = 'none'; title.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => {
    // When the thing that was tapped is gone, the keyboard goes on from its Undo.
    if (undo && web && typeof document !== 'undefined' && (!document.activeElement || document.activeElement === document.body)) document.querySelector<HTMLElement>('[data-testid="purpose-undo"]')?.focus({ preventScroll: true });
  }, [undo]);
  const at = STEP_IDS.indexOf(step), gap = missing(step, a);
  const next = () => { if (gap) { setAsked(true); scroll.current?.scrollToEnd({ animated: !calm }); return; } if (at < STEPS.length - 1) go(STEP_IDS[at + 1]); };
  const skip = () => { 
    // Skip only fills what is still open. It never takes back something the person already said, above all about pain.
    if (step === 'careful') setA({ ...a, areasSaid: a.areas.length ? null : a.areasSaid ?? 'skipped', worse: a.areas.length ? a.worse ?? 'unsure' : null, condition: a.condition ?? 'skipped' });
    go(STEP_IDS[at + 1]); };
  const change: StepProps['change'] = (patch, where, text) => { setUndo(where && text ? { where, text, before: a } : null); setAsked(false); if (!('reminder' in patch) && !('look' in patch)) { setSaved(false); setSession(null); } setA({ ...a, ...patch }); };
  const p: StepProps = { a, change, undo, onUndo: () => { if (undo) { setA(undo.before); setUndo(null); } }, open: (sheet) => setPanel({ kind: 'evidence', sheet }), next, onShift: setShift, onUrgent: () => setPanel({ kind: 'urgent' }) };
  const close = useCallback(() => setPanel(null), []);

  const body = (() => {
    switch (step) {
      case 'moments': return <Moments {...p} />; case 'today': return <Today {...p} />; case 'asks': return <Asks {...p} />; case 'experience': return <Experience {...p} />;
      case 'week': return <Week {...p} />; case 'place': return <PlaceStep {...p} />; case 'ahead': return <Ahead {...p} />; case 'careful': return <Careful {...p} />; case 'about': return <About {...p} />;
      case 'research': return <Research {...p} />; case 'look': return <LookStep {...p} />; case 'plan': return <Plan {...p} go={go} />;
      case 'start': return <Start p={p} saved={saved} session={session} onResume={() => setWorkout(true)} onSave={setSaved} onAccount={() => setPanel({ kind: 'account' })} onConfirm={() => setPanel({ kind: 'confirm' })} onDone={() => setPanel({ kind: 'done' })} />; default: return null;
    }
  })();

  return (
    <SkinProvider value={skin}>
      <View style={[o.root, { backgroundColor: skin.g.base }]} testID="onboarding-purpose">
        <LightField step={step} shift={shift} />
        <View style={[s.grow, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          {workout ? <Workout a={a} name={workoutName(a, 'A')} plan={buildWorkout(a)} onLeave={(done, sets, hurt) => { setWorkout(false); setSession(done || sets || hurt ? { done, sets, hurt } : null); }} />
            : step === 'welcome' ? <Welcome p={p} onAccount={() => setPanel({ kind: 'account' })} /> : (
              <>
                <Header step={step} lead={a.moments[0] ? (skin.large || (skin.narrow && a.moments[0] === 'locker') ? inWords(a.moments[0]) : momentOf(a.moments[0]).short) : null} onBack={() => go(STEP_IDS[at - 1])} onAnswers={() => setPanel({ kind: 'answers' })} onSkip={SKIPPABLE.includes(step) ? skip : undefined} />
                <ScrollView ref={scroll} style={s.grow} contentContainerStyle={o.content} keyboardShouldPersistTaps="handled" testID="purpose-scroll"><Settle key={step} from={way} style={[o.stack, step === 'look' && o.tall]}>{body}</Settle></ScrollView>
                {step === 'start' || (step === 'plan' && !buildWorkout(a).length) ? null : (
                  <View style={o.foot}>
                    {asked && gap ? <Txt as="small" center live testID="purpose-missing">{gap}</Txt> : null}
                    <Button label={LABEL[step] ?? 'Continue'} onPress={next} testID="purpose-next" />
                  </View>
                )}
              </>
            )}
        </View>
        {panel?.kind === 'evidence' ? <Evidence sheet={panel.sheet} onClose={close} /> : null}
        {panel?.kind === 'confirm' ? <Confirm a={a} onClose={close} onStart={() => { setPanel(null); setWorkout(true); }} /> : null}
        {panel?.kind === 'answers' ? <AnswersSheet a={a} step={step} far={far} onGo={go} onClose={close} onRestart={() => { setA(INITIAL); setFar(1); go('moments'); }} /> : null}
        {panel?.kind === 'urgent' ? (
          <Sheet title="Get help now" onClose={close} testID="purpose-urgent-sheet"><Txt>Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>{URGENT_SIGNS.map((x) => <Txt key={x} as="strong">{x}</Txt>)}<Txt as="small" tone="soft">Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt></Sheet>
        ) : null}
        {panel?.kind === 'done' ? (
          <Sheet title="You are all set" onClose={close} testID="purpose-done-sheet" footer={<Button label="Look at my plan" onPress={() => go('plan')} testID="purpose-done-plan" />}><Txt>From here form opens on Today, with your {session?.done ? 'next' : 'first'} workout ready when you are.</Txt><Txt tone="soft">Today is not part of this preview, so it ends here.</Txt></Sheet>
        ) : null}
        {panel?.kind === 'account' ? (
          <Sheet title="Your account" onClose={close} testID="purpose-account-sheet"><Txt>An account keeps your plan and your history on every device. You can use this plan without one.</Txt><Txt tone="soft">Accounts are not connected in this preview, and nothing you have answered has been sent anywhere.</Txt><Button label="Carry on without one" onPress={close} testID="purpose-account-close" /></Sheet>
        ) : null}
      </View>
    </SkinProvider>
  );
}
const LABEL: Partial<Record<StepId, string>> = { look: 'See my plan', plan: 'Continue with this plan' };

function Header({ step, lead, onBack, onAnswers, onSkip }: { step: StepId; lead: string | null; onBack: () => void; onAnswers: () => void; onSkip?: () => void }) {
  const { g, large } = useSkin(), at = STEP_IDS.indexOf(step), total = STEPS.length - 1;
  return (
    <View style={o.header}>
      <Tap onPress={onBack} accessibilityLabel="Back" testID="purpose-back" style={s.round}><Glyph name="arrow-left" size="notice" color={g.ink} /></Tap>
      <Tap onPress={onAnswers} testID="purpose-progress" accessibilityLabel={`Step ${at} of ${total}, ${STEPS[at].label}. See your answers`} style={o.progress}>
        <Txt as="smallStrong" numberOfLines={1}>{lead && step !== 'moments' ? `form for ${lead}` : 'form'}</Txt>
        <View style={[o.track, { backgroundColor: g.line }]}><Fill share={at / total} color={g.accent} style={o.fillBar} /></View>
      </Tap>
      {onSkip ? <Tap onPress={onSkip} testID="purpose-skip" style={o.skip}><Txt as="smallStrong">Skip</Txt></Tap> : large ? null : <View style={o.skip}><Txt as="small" tone="soft">{at} of {total}</Txt></View>}
    </View>
  );
}

function AnswersSheet({ a, step, far, onGo, onClose, onRestart }: { a: Answers; step: StepId; far: number; onGo: (to: StepId) => void; onClose: () => void; onRestart: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Sheet title="Your answers so far" onClose={onClose} testID="purpose-answers">
      <View>{STEPS.slice(1).map((x, i) => { const open = i + 1 <= far && (i === 0 || a.moments.length > 0), said = summary(x.id, a); return (
        <Tap key={x.id} disabled={!open} onPress={() => onGo(x.id)} accessibilityState={{ disabled: !open, selected: x.id === step }} testID={`purpose-goto-${x.id}`} style={o.answer}>
          <View style={s.grow}><Txt as="strong" tone={open ? 'ink' : 'soft'}>{x.label}</Txt>{open && said ? <Txt as="small" tone="soft">{said}</Txt> : null}</View>{x.id === step ? <Txt as="small" tone="accent">You are here</Txt> : open ? <Glyph name="chevron-right" size="inline" /> : null}
        </Tap>); })}</View>
      {sure ? <View style={s.row}><TextButton label="Yes, clear my answers" onPress={onRestart} testID="purpose-restart-yes" /><TextButton label="Keep them" onPress={() => setSure(false)} /></View> : <TextButton label="Start again" onPress={() => setSure(true)} testID="purpose-restart" />}
    </Sheet>
  );
}

const o = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' }, content: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x12, paddingBottom: S.x24 }, stack: { gap: S.x20 }, tall: { flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.x8, gap: S.x4, paddingTop: S.x4 }, progress: { flex: 1, minHeight: S.target, justifyContent: 'center', gap: S.x6 },
  track: { height: S.progress, borderRadius: S.progress, overflow: 'hidden' }, fillBar: { height: '100%', borderRadius: S.progress }, skip: { minWidth: S.x64, minHeight: S.target, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: S.gutter, paddingTop: S.x8, paddingBottom: S.x16, gap: S.x8 }, answer: { minHeight: S.target, flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingVertical: S.x8 },
});
