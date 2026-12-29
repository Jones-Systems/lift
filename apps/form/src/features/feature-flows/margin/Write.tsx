// The page a report is written on: tap the part, answer one question, read it back, send. It stays one page the whole way, so the part
// that was tapped and the words that were written never leave the screen.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { typeStyles } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic, motionEasing, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { notePress, useChoiceKeys, type useFreshPress } from '../calm/access';
import { Choice, Dock, MainButton, QuietAction, RoundButton, TextAction, Undo, W } from '../calm/controls';
import { FigureCredit } from '../calm/figure/Squat';
import { Arrive, useTone } from '../calm/Room';
import { calm } from '../calm/tokens';
import { T, useFlowEnv, useTextPoints } from '../kit';
import type { HeadingRef, MarginState } from './MarginNote';
import { aboutPlace, aboutTitle, ANYWHERE_PHRASES, answerFor, DETAILS, noteReady, PARTS, partOf, questionFor, type NoteDraft, type PartId } from './noteModel';
import { growth, planScreen, report } from './report-tokens';
import { WorkoutCopy } from './WorkoutCopy';

export type Step = Extract<MarginState, 'entry' | 'note' | 'review' | 'sending'>;
type Fresh = ReturnType<typeof useFreshPress>;

export function Write({ step, draft, going, takenBack, left, finished, heading, fresh, onDraft, onStep, onSend, onSendNow, onUndo, onReports, onClose, onLeave }: {
  step: Step; draft: NoteDraft;
  /** The short wait after Send is over and the report is on its way. */
  going: boolean;
  /** Undo was pressed after Send, and this page says so. */
  takenBack: boolean;
  heading: HeadingRef; fresh: Fresh;
  /** What the copied workout screen showed when the person left it: seconds of rest, and sets finished. */
  left: number;
  finished: number;
  onDraft: (draft: NoteDraft) => void; onStep: (step: Step) => void; onSend: () => void; onSendNow: () => void; onUndo: () => void; onReports: () => void; onClose: () => void;
  /** Back from this page's question, to wherever it was opened from. */
  onLeave: () => void;
}) {
  const env = useFlowEnv();
  const insets = useSafeAreaInsets();
  const { gutter, large, compact } = env;
  const short = env.height < report.shortPage;
  const scroll = useRef<ScrollView>(null);
  const opened = useRef(step);
  /** What picking another part took away, so it can be put back. */
  const [lost, setLost] = useState<NoteDraft | null>(null);

  /** Reached from the copied screen, where the part that was tapped is still travelling. */
  const [walked, setWalked] = useState(false);

  // The space the first page has between its heading and its actions. It is measured only there, so the copied screen keeps its size
  // while the page changes around it.
  const [frame, setFrame] = useState<number | null>(null);
  const [top, setTop] = useState<number>(short ? report.header.minHeightShort : report.header.minHeight);
  const width = Math.min(env.width - gutter * 2, report.screen.maxWidth);
  const grow = growth(env.fontScale);
  const room = (frame ?? env.height - calm.button.minHeight - calm.dock.paddingTop - calm.dock.paddingBottom) - insets.top - calm.page.top - top - report.header.gap - calm.dock.fade - calm.space.near - report.screen.credit;
  const plan = planScreen(width, room, grow);

  const lone = step !== 'entry';
  const sending = step === 'sending';
  const shownPart = partOf(draft.part);
  const focusHeight = shownPart ? (short ? report.focusTight : report.focus)[shownPart.id] * grow : 0;

  // Sending happens on the page it was checked on, so that page stays where it is.
  const page = sending ? 'review' : step;
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [page]);

  const pick = (id: PartId | null) => {
    if (id !== draft.part && draft.phrase) { setLost(draft); onDraft({ ...draft, part: id, phrase: null }); } else {
      setLost(null);
      onDraft({ ...draft, part: id });
    }
    setWalked(true);
    onStep('note');
  };
  const change = (next: NoteDraft) => { setLost(null); onDraft(next); };
  const toStart = fresh(() => onStep('entry'));
  const ready = noteReady(draft);

  return (
    <>
      <View style={s.fill} onLayout={(event) => { if (!lone) setFrame(event.nativeEvent.layout.height); }}>
        <ScrollView ref={scroll} testID={`margin-screen-${step}-scroll`} style={s.fill} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}
          contentContainerStyle={[s.content, { paddingHorizontal: gutter, paddingTop: insets.top + calm.page.top }]}>
          <View style={[s.header, { minHeight: short ? report.header.minHeightShort : report.header.minHeight }]} onLayout={(event) => { if (!lone) setTop(event.nativeEvent.layout.height); }}>
            {step === 'entry' ? (
              <>
                <View style={s.titleRow}>
                  <View ref={heading} style={s.grow}><W role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" aria-level={1}>What went wrong?</W></View>
                  <RoundButton icon="x" label="Close" testID="margin-close" onPress={fresh(onClose)} />
                </View>
                <View style={[s.titleRow, large && s.titleTall]}>
                  <W shade="soft" style={large ? null : s.grow}>{large ? 'Choose the part that isn’t right.' : compact ? 'Tap what isn’t right.' : 'Tap the part that isn’t right.'}</W>
                  <TextAction label="Your reports" testID="margin-open-notes" onPress={fresh(onReports)} />
                </View>
              </>
            ) : (
              <View style={s.titleRow}>
                {sending ? null : <RoundButton icon="chevron-left" label="Back" testID="margin-back" onPress={step === 'note' ? fresh(onLeave) : fresh(() => onStep('note'))} />}
                <View ref={heading} style={s.grow}>
                  <W role="sectionTitle" accessibilityRole="header" aria-level={1} aria-live={sending ? 'polite' : undefined}>
                    {step === 'note' ? questionFor(draft.part) : step === 'review' ? (takenBack ? 'Not sent' : 'Check it, then send') : going ? 'Sending your report' : 'Sending in a few seconds'}
                  </W>
                </View>
              </View>
            )}
          </View>

          {large ? (step === 'entry' ? <PartList part={draft.part} onPick={fresh(pick)} /> : null) : (
            <View style={s.stage}>
              {lone && !shownPart && opened.current !== 'entry' ? null : (
                <WorkoutCopy plan={plan} left={left} finished={finished} part={draft.part} lone={lone} focusHeight={focusHeight} resting={opened.current !== 'entry' || lone || walked}
                  onPick={fresh(pick)} onLone={sending ? undefined : toStart} />
              )}
              {step === 'entry' || draft.part === 'figure' ? <Arrive key={step === 'entry' ? 'entry' : 'part'} still={step === 'entry' && !walked} follows={walked} order={3} style={s.credit}><FigureCredit /></Arrive> : null}
            </View>
          )}

          {step === 'note' ? <Answer draft={draft} lost={lost} short={short} follows={walked && !!shownPart && !large} fresh={fresh} onUndo={() => { if (lost) { onDraft(lost); setLost(null); } }} onChange={change} /> : null}
          {step === 'review' || sending ? <ReadBack draft={draft} locked={sending} onChange={change} onEdit={fresh(() => onStep('note'))} /> : null}
        </ScrollView>
      </View>

      <Dock testID="margin-dock">
        {step === 'entry' ? (
          <QuietAction label="It’s somewhere else" testID="margin-somewhere-else" onPress={fresh(() => pick(null))} />
        ) : step === 'note' ? (
          <>
            {ready ? null : <W role="meta" shade="soft" testID="margin-to-review-reason" style={s.reason}>Choose what happened, or write a few words.</W>}
            <MainButton label="Check it over" testID="margin-to-review" disabled={!ready} reason="Choose what happened, or write a few words." onPress={fresh(() => onStep('review'))} />
          </>
        ) : step === 'review' ? (
          <>
            {takenBack ? <W aria-live="polite" testID="margin-taken-back" style={s.reason}>You can change anything before you send it.</W>
              : <W role="meta" shade="soft" testID="margin-preview-note" style={s.reason}>Preview: nothing leaves your phone.</W>}
            <MainButton label="Send" icon="send" testID="margin-send" onPress={fresh(onSend)} />
          </>
        ) : <Hold going={going} onNow={fresh(onSendNow)} onUndo={fresh(onUndo)} />}
      </Dock>
    </>
  );
}

/** At large text the parts are a list, because the words on the copied screen would be too small to read. */
function PartList({ part, onPick }: { part: PartId | null; onPick: (id: PartId) => void }) {
  const tone = useTone();
  return (
    <View style={s.list}>
      {PARTS.map((item) => (
        <Pressable key={item.id} testID={`margin-part-${item.id}`} accessibilityRole="button" accessibilityLabel={`${item.name}. Report a problem with this`}
          onPress={(event) => { notePress(event); haptic('selection'); onPick(item.id); }}
          style={({ pressed }) => [s.listRow, { backgroundColor: pressed || part === item.id ? tone.liftPressed : tone.lift }]}>
          <W role="bodyStrong" style={s.grow}>{item.name}</W>
          <Icon name="chevron-right" color={tone.soft} />
        </Pressable>
      ))}
    </View>
  );
}

/* ---------------- what happened ---------------- */

function Answer({ draft, lost, short, follows, fresh, onUndo, onChange }: { draft: NoteDraft; lost: NoteDraft | null; short: boolean; follows: boolean; fresh: Fresh; onUndo: () => void; onChange: (draft: NoteDraft) => void }) {
  const keys = useChoiceKeys();
  const part = partOf(draft.part);
  const phrases: readonly string[] = part ? part.phrases : ANYWHERE_PHRASES;
  return (
    <View style={[s.answer, short && s.answerShort]}>
      {lost ? <Undo testID="margin-lost" text={`Removed “${answerFor(lost.part, lost.phrase ?? '')}”. That was about ${partOf(lost.part) ? `the ${partOf(lost.part)?.called}` : 'another part'}.`} onUndo={onUndo} /> : null}
      <Arrive follows={follows} order={1}>
        <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel="What happened" style={s.choices}>
          {phrases.map((text, index) => (
            <Choice key={text} label={answerFor(draft.part, text)} testID={`margin-phrase-${index}`} picked={draft.phrase === text} hint={draft.phrase === text ? 'Tap again to take it off.' : undefined}
              onPress={fresh(() => onChange({ ...draft, phrase: draft.phrase === text ? null : text }))} />
          ))}
        </View>
      </Arrive>
      <Arrive follows={follows} order={2} style={s.wordsBlock}>
        <View>
          <W role="bodyStrong">{draft.phrase ? 'Anything to add?' : 'Or say it in your own words'}</W>
          <W role="meta" shade="soft" testID="margin-privacy">Please leave out passwords and health details.</W>
        </View>
        <Words value={draft.words} short={short} onChangeText={(words) => onChange({ ...draft, words })} />
      </Arrive>
    </View>
  );
}

/** The browser's own box inside the field stays off; the field shows focus itself. */
const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

function Words({ value, short, onChangeText }: { value: string; short: boolean; onChangeText: (text: string) => void }) {
  const [focused, setFocused] = useState(false);
  const { emulated } = useFlowEnv();
  const points = useTextPoints('body');
  const placeholder = 'What were you doing, and what did you expect?';
  return (
    <View style={[s.field, { minHeight: short ? report.words.minHeightShort : report.words.minHeight }, focused && s.fieldFocused]}>
      {/* An unseen copy gives the field its height in any text size. */}
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={s.measure}><T>{`${value || placeholder}\n`}</T></View>
      <TextInput testID="margin-words" value={value} onChangeText={onChangeText} multiline placeholder={placeholder} placeholderTextColor={calm.color.inkSoft} accessibilityLabel="In your own words"
        allowFontScaling={!emulated} selectionColor={calm.color.inkAction} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[typeStyles.body, s.input, points, noOutline]} />
    </View>
  );
}

/* ---------------- reading it back ---------------- */

function ReadBack({ draft, locked, onChange, onEdit }: { draft: NoteDraft; locked: boolean; onChange: (draft: NoteDraft) => void; onEdit: () => void }) {
  const { large, compact, height } = useFlowEnv();
  const words = draft.words.trim();
  const place = aboutPlace(draft);
  const roomy = !large && !compact && height >= report.letter.tallPage && words.length <= report.letter.maxLength;
  return (
    <View style={[s.answer, height < report.shortPage && s.answerShort]}>
      <Arrive order={1} style={s.read}>
        <W role={large || compact ? 'sectionTitle' : 'exerciseTitle'} testID="margin-review-title">{aboutTitle(draft)}</W>
        {place ? <W role="meta" shade="soft">{place}</W> : null}
        {words ? <W role={roomy ? 'sectionTitle' : 'body'} testID="margin-review-words" style={[s.letter, roomy && calm.title.letter]}>{words}</W> : null}
        {/* While it is on its way it can't be edited, but its place stays, so nothing on the page moves. */}
        <View style={[s.start, locked && s.unseen]} pointerEvents={locked ? 'none' : 'auto'} aria-hidden={locked} accessibilityElementsHidden={locked} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
          <TextAction label={words ? 'Edit' : 'Add your own words'} icon="pencil" testID={locked ? undefined : 'margin-edit'} disabled={locked} onPress={onEdit} />
        </View>
      </Arrive>
      <Arrive order={2}><AppDetails included={draft.details} locked={locked} onChange={(details) => onChange({ ...draft, details })} /></Arrive>
    </View>
  );
}

/** Off unless the person turns it on. The whole row is the switch; what it would add is one tap away, and it always says whether it goes. */
function AppDetails({ included, locked, onChange }: { included: boolean; locked: boolean; onChange: (included: boolean) => void }) {
  const tone = useTone();
  const [open, setOpen] = useState(false);
  return (
    <View testID="margin-details" style={[s.details, { backgroundColor: tone.lift }]}>
      <Pressable testID="margin-details-switch" accessibilityRole="switch" accessibilityLabel="Send app details with it" accessibilityState={{ checked: included, disabled: locked }} aria-checked={included} disabled={locked}
        onPress={() => { haptic('selection'); onChange(!included); }} style={({ pressed }) => [s.detailsRow, pressed && s.dim]}>
        <View style={s.grow}>
          <W role="bodyStrong">Send app details with it</W>
          <W role="meta" shade="soft" testID="margin-details-state">{included ? 'On. They go with this report.' : 'Off. They stay on this phone.'}</W>
        </View>
        <View style={locked && s.locked}><Toggle on={included} /></View>
      </Pressable>
      <TextAction label="What’s included" trailing={open ? 'chevron-up' : 'chevron-down'} expanded={open} testID="margin-details-summary" onPress={() => setOpen(!open)} style={s.start} />
      {open ? (
        <Arrive testID="margin-details-body" style={s.detailsBody}>
          {DETAILS.map((row) => (
            <View key={row.label} style={s.detail}>
              <W role="meta" shade="soft">{row.label}</W>
              <W role="meta" style={s.shrink}>{row.value}</W>
            </View>
          ))}
        </Arrive>
      ) : null}
    </View>
  );
}

/** The switch as it looks; the row around it is the control. */
function Toggle({ on }: { on: boolean }) {
  const tone = useTone();
  const reduce = useReduceMotion();
  const at = useSharedValue(on ? 1 : 0);
  useEffect(() => { at.value = withSpring(on ? 1 : 0, springConfig('snappy', reduce)); return () => cancelAnimation(at); }, [at, on, reduce]);
  const { width, knob, inset } = report.toggle;
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * (width - knob - inset * 2) }] }));
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.toggle, { backgroundColor: on ? tone.main : tone.off, borderColor: on ? tone.main : tone.edge }]}>
      <Reanimated.View style={[s.knob, { backgroundColor: on ? tone.onMain : tone.soft }, slide]} />
    </View>
  );
}

/* ---------------- after Send ---------------- */

/** The report waits a few seconds before it goes. Undo is where Send was, and the line shows how long is left. */
function Hold({ going, onNow, onUndo }: { going: boolean; onNow: () => void; onUndo: () => void }) {
  const tone = useTone();
  const reduce = useReduceMotion();
  const spent = useSharedValue(0);
  useEffect(() => {
    // A clock, not decoration, so it also runs with Reduce Motion, where it steps instead of sliding.
    spent.value = 0;
    if (!reduce) {
      spent.value = withTiming(1, { duration: report.motion.holdMs, easing: motionEasing.linear });
      return () => cancelAnimation(spent);
    }
    const steps = report.motion.holdMs / report.motion.holdStepMs;
    const tick = setInterval(() => { spent.value = Math.min(1, spent.value + 1 / steps); }, report.motion.holdStepMs);
    return () => clearInterval(tick);
  }, [reduce, spent]);
  const left = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - spent.value }] }));
  if (going) return <MainButton label="Sending" loading testID="margin-sending-button" />;
  return (
    <>
      <W style={s.reason}>You can still take it back.</W>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.hold, { backgroundColor: tone.off }]}><Reanimated.View style={[s.holdLeft, { backgroundColor: tone.action }, left]} /></View>
      <QuietAction label="Undo" icon="undo-2" accessibilityLabel="Undo. Don’t send yet" testID="margin-undo-send" onPress={onUndo} />
      <TextAction label="Send now" testID="margin-send-now" onPress={onNow} style={s.centre} />
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  start: { alignSelf: 'flex-start' },
  centre: { alignSelf: 'center' },
  reason: { textAlign: 'center', paddingBottom: calm.space.tight },
  dim: { opacity: calm.opacity.pressed },
  locked: { opacity: report.opacity.ahead },
  unseen: { opacity: calm.opacity.off },
  content: { flexGrow: 1, paddingBottom: calm.dock.fade + calm.space.near },
  header: { justifyContent: 'center', marginBottom: report.header.gap },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: calm.space.near },
  titleTall: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  stage: { alignItems: 'center', zIndex: 2, gap: calm.space.small },
  credit: { alignSelf: 'stretch' },
  list: { gap: calm.space.small },
  listRow: { minHeight: calm.button.minHeight, paddingHorizontal: calm.space.wide, paddingVertical: calm.space.near, borderRadius: calm.radius.sheet, flexDirection: 'row', alignItems: 'center', gap: calm.space.near },

  answer: { flexGrow: 1, gap: calm.space.wide, paddingTop: calm.space.wide },
  answerShort: { gap: calm.space.base, paddingTop: calm.space.base },
  choices: { gap: calm.space.small },
  wordsBlock: { gap: calm.space.small },
  field: { borderRadius: calm.radius.sheet, borderCurve: 'continuous', backgroundColor: calm.color.sheet, padding: report.words.padding, borderWidth: calm.border.focus, borderColor: calm.color.sheet },
  fieldFocused: { borderColor: calm.color.amber },
  measure: { opacity: calm.opacity.off },
  input: { ...StyleSheet.absoluteFill, padding: report.words.padding, color: calm.color.ink, textAlignVertical: 'top' },

  read: { gap: calm.space.hair },
  letter: { paddingTop: calm.space.near },
  details: { borderRadius: calm.radius.sheet, borderCurve: 'continuous', paddingHorizontal: calm.space.wide, paddingVertical: calm.space.near },
  detailsRow: { minHeight: calm.button.minHeight, flexDirection: 'row', alignItems: 'center', gap: calm.space.base },
  toggle: { width: report.toggle.width, height: report.toggle.height, borderRadius: calm.radius.pill, borderWidth: calm.border.control, justifyContent: 'center', paddingHorizontal: report.toggle.inset - calm.border.control },
  knob: { width: report.toggle.knob, height: report.toggle.knob, borderRadius: calm.radius.pill },
  detailsBody: { gap: report.details.rowGap, paddingTop: calm.space.near, paddingBottom: calm.space.small },
  detail: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: calm.space.base },

  hold: { height: report.hold.track, borderRadius: report.hold.track, overflow: 'hidden', marginBottom: calm.space.near },
  holdLeft: { width: '100%', height: '100%', borderRadius: report.hold.track, transformOrigin: 'left' },
});
