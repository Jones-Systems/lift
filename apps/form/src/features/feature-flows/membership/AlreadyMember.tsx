// "Already have form plus?": a paper sheet that rises over the page and goes back down. Restoring happens on it, and a code goes
// on a paper ticket. It is one dialog the whole way through, so nothing opens on top of it.
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent,
} from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { typeStyles } from '../../../variants/a/theme';
import { semanticIcon } from '../../shared/icons';
import { fadeTiming, motionEasing, springConfig, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFreshPress } from '../friendly/access';
import { PLUS_NAME } from '../friendly/names';
import { friendly } from '../friendly/tokens';
import { ActionButton, IconButton, QuietButton, T, useFlowEnv } from '../kit';
import { t } from '../tokens';
import { page } from './tokens';
import { TicketArt } from './paperArt';
import { roomTiming } from './PopUpScene';
import { RestingButton } from './PlusDetails';

/** Keeps an action from being pressed by the second half of a double tap. */
export type Held = (action: () => void) => () => void;
export type SheetStep = 'menu' | 'running' | 'none' | 'found' | 'redeem';

const TITLE: Record<SheetStep, string> = {
  menu: `Already have ${PLUS_NAME}?`,
  running: 'Restore purchases',
  none: 'We didn’t find a membership',
  found: 'Your membership is here',
  redeem: 'Redeem a code',
};
/** What each step says. One line that stays where it is, so a change is read out. */
const LINE: Record<Exclude<SheetStep, 'redeem'>, string> = {
  menu: 'Bring back a purchase made with this Apple account, or use a code.',
  running: 'Looking for a purchase made with this Apple account…',
  none: 'No active membership was found for this account.',
  found: `${PLUS_NAME} is active on this account.`,
};
const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };

/** Space the on-screen keyboard takes in a mobile browser. Native uses KeyboardAvoidingView instead. */
function useWebKeyboard(): number {
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const viewport = Platform.OS === 'web' && typeof window !== 'undefined' ? window.visualViewport : null;
    if (!viewport) return undefined;
    const measure = () => setRoom(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    viewport.addEventListener('resize', measure);
    return () => viewport.removeEventListener('resize', measure);
  }, []);
  return room;
}

/** On the web a dialog takes the focus when it opens and when a step replaces the control that had it, closes on Escape and gives the focus back. */
function useWebDialog(step: SheetStep, leaving: boolean, onClose: () => void) {
  const dialog = useRef<View>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || leaving) return undefined;
    const from = document.activeElement as { focus?: (options: { preventScroll: boolean }) => void } | null;
    const onKey = (event: { key: string }) => { if (event.key === 'Escape') close.current(); };
    // On its way down to the field: a text field keeps its keys to itself.
    document.addEventListener('keydown', onKey, true);
    // The page behind can only be reached again once the sheet starts to leave, so the focus goes back a moment later.
    return () => { document.removeEventListener('keydown', onKey, true); setTimeout(() => from?.focus?.({ preventScroll: true }), 0); };
  }, [leaving]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const host = dialog.current as unknown as { inert: boolean; focus?: (options: { preventScroll: boolean }) => void; contains?: (node: unknown) => boolean } | null;
    if (!host) return;
    host.inert = leaving;
    // The sheet is still below the screen when it opens; the page must not scroll down to meet it.
    if (!leaving && !host.contains?.(document.activeElement)) host.focus?.({ preventScroll: true });
  }, [step, leaving]);
  return dialog;
}

export function AlreadyMember({ step, member, leaving, held, onRestore, onRedeem, onClose, onGone }: {
  step: SheetStep;
  /** form plus is already active, so the sheet doesn't ask. */
  member: boolean;
  /** On its way back down. The page behind it can already be used. */
  leaving: boolean;
  /** Wraps what could come up under a finger that is still tapping the control that opened the sheet. */
  held: { dim: Held; actions: Held };
  onRestore: () => void; onRedeem: () => void; onClose: () => void; onGone: () => void;
}) {
  const { gutter } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const keyboard = useWebKeyboard();
  const close = () => { Keyboard.dismiss(); onClose(); };
  const dialog = useWebDialog(step, leaving, close);
  const fresh = useFreshPress(step === 'redeem' ? 'code' : 'purchase');
  const title = step === 'menu' && member ? 'Restore or use a code' : TITLE[step];

  const down = useSharedValue(reduced ? 0 : 1);
  const dim = useSharedValue(0);
  const tall = useSharedValue<number>(page.sheet.travel);
  /** A step that needs more or less room moves the top edge there, instead of jumping. */
  const lag = useSharedValue(0);
  const gone = useRef(onGone);
  gone.current = onGone;
  useEffect(() => {
    if (!leaving) {
      dim.value = withTiming(1, fadeTiming(reduced, page.sheet.scrimMs));
      down.value = withSpring(0, springConfig('sheet', reduced));
      return;
    }
    const end = () => gone.current();
    if (!reduced) down.value = withTiming(1, timingConfig(page.sheet.leaveMs, false, motionEasing.inOut));
    dim.value = withTiming(0, fadeTiming(reduced, page.sheet.leaveMs), (done) => { if (done) scheduleOnRN(end); });
  }, [leaving, reduced, dim, down]);
  const placed = useRef(false);
  const measure = ({ nativeEvent: { layout: { height } } }: LayoutChangeEvent) => {
    if (placed.current && !reduced) { lag.value += height - tall.value; lag.value = withTiming(0, roomTiming()); }
    placed.current = true;
    tall.value = height;
  };
  const rising = useAnimatedStyle(() => ({ opacity: reduced ? dim.value : 1, transform: [{ translateY: down.value * tall.value + lag.value }] }));
  const dimmed = useAnimatedStyle(() => ({ opacity: dim.value }));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents={leaving ? 'none' : 'box-none'} style={[s.layer, { paddingBottom: keyboard }]}>
      <Reanimated.View style={[s.scrim, dimmed]}>
        <Pressable testID="membership-sheet-scrim" accessible={false} tabIndex={-1} onPress={held.dim(close)} style={s.fill} {...HIDDEN} />
      </Reanimated.View>
      <Reanimated.View ref={dialog} role="dialog" aria-modal={!leaving} accessibilityViewIsModal={!leaving} accessibilityElementsHidden={leaving} aria-label={title} tabIndex={-1}
        onAccessibilityEscape={close} onLayout={measure} testID={leaving ? undefined : 'membership-sheet'} style={[s.sheet, rising]}>
        <View style={s.tail} />
        <View style={[s.head, { paddingHorizontal: gutter }]}>
          <T role="sectionTitle" accessibilityRole="header" aria-level={2} style={s.flex}>{title}</T>
          <IconButton icon="x" label="Close" testID={leaving ? undefined : 'membership-sheet-close'} onPress={close} style={s.close} />
        </View>
        <ScrollView style={s.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.body, { paddingHorizontal: gutter, paddingBottom: page.sheet.paddingBottom + insets.bottom }]}>
          {step === 'redeem' ? <Redeem onCancel={held.actions(fresh(close))} /> : <Restore step={step} onRestore={held.actions(onRestore)} onRedeem={held.actions(onRedeem)} onClose={held.actions(close)} />}
        </ScrollView>
      </Reanimated.View>
    </KeyboardAvoidingView>
  );
}

/* ---------------- restore ---------------- */

const STEP_ID = { menu: undefined, running: undefined, none: 'membership-restore-none', found: 'membership-restore-found' } as const;

function Restore({ step, onRestore, onRedeem, onClose }: { step: Exclude<SheetStep, 'redeem'>; onRestore: () => void; onRedeem: () => void; onClose: () => void }) {
  const running = step === 'running';
  return (
    <View style={s.stack} testID={STEP_ID[step]}>
      <T aria-live="polite" tone="secondary" testID="membership-restore-line">{LINE[step]}</T>
      {step === 'found' ? <QuietButton label="Back to membership" testID="membership-restore-done" onPress={onClose} /> : null}
      {step === 'none' ? (
        <>
          <QuietButton label="Check again" icon={semanticIcon.retry} testID="membership-restore-again" onPress={onRestore} />
          <QuietButton label="Redeem a code" testID="membership-restore-redeem" onPress={onRedeem} />
        </>
      ) : null}
      {step === 'menu' || running ? (
        <>
          <ActionButton label="Restore purchases" loading={running} testID="membership-restore" onPress={onRestore} />
          <QuietButton label="Redeem a code" testID="membership-open-redeem" disabled={running} onPress={onRedeem} />
        </>
      ) : null}
    </View>
  );
}

/* ---------------- a code on a ticket ---------------- */

const { ticket } = page;

function Redeem({ onCancel }: { onCancel: () => void }) {
  const { large, compact, emulated, fontScale } = useFlowEnv();
  const reduced = useReduceMotion();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(false);
  /** The keyboard's Done was pressed too soon. */
  const [early, setEarly] = useState(false);
  const [focused, setFocused] = useState(false);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const press = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const count = code.trim().length;
  const ready = count >= ticket.need;

  const type = (text: string) => {
    setCode(text.toUpperCase());
    setResult(false);
    setEarly(false);
    // Each letter lands with a small press on the paper.
    if (!reduced && text.length > code.length) {
      press.value = withSequence(withTiming(ticket.pressScale, timingConfig(ticket.pressMs, false)), withSpring(1, springConfig('lively', false)));
    }
  };
  const submit = () => { if (ready) setResult(true); else setEarly(true); };
  const says = result ? 'This is a preview, so no code was used.'
    : !early ? null : count ? 'That code is too short. Codes have six characters or more.' : 'Enter the code from your invitation first.';
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== box.width || height !== box.height) setBox({ width, height });
  };
  const scale = emulated ? Math.min(fontScale, compact ? ticket.compactMaxScale : ticket.maxScale) : 1;
  const font = typeStyles.sectionTitle;
  const send = (
    <View style={large ? null : s.wide}>
      {ready
        ? <ActionButton label="Redeem code" testID="membership-redeem-send" onPress={() => { Keyboard.dismiss(); setResult(true); }} />
        : <RestingButton label="Redeem code" reason={NEED} testID="membership-redeem-send" />}
    </View>
  );

  return (
    <View style={s.stack} testID="membership-redeem">
      <View>
        <Reanimated.View style={[s.ticket, pressed]} onLayout={measure}>
          {box.width > 0 ? (
            <View style={s.fill} pointerEvents="none" {...HIDDEN}>
              <TicketArt width={box.width} height={box.height} stub={ticket.stub} notch={ticket.notch} radius={ticket.radius} tooth={ticket.tooth} sun={ticket.sun} />
            </View>
          ) : null}
          <View>
            <T role="bodyStrong">Your code</T>
            <T role="meta" tone="secondary">For example, FORM-1234</T>
          </View>
          {/* In its own view: on the web a bare input paints below the ticket drawn behind it. */}
          <View>
            <TextInput testID="membership-code" value={code} onChangeText={type}
            accessibilityLabel="Your code" accessibilityHint="For example, FORM-1234." autoCapitalize="characters" autoCorrect={false} spellCheck={false} returnKeyType="done"
            allowFontScaling={!emulated} maxFontSizeMultiplier={ticket.maxScale} selectionColor={t.color.action}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} blurOnSubmit={false} onSubmitEditing={submit}
            style={[font, s.code, { fontSize: (font.fontSize ?? 0) * scale, lineHeight: undefined }, focused && s.codeFocused]} />
          </View>
          <View style={s.dots} {...HIDDEN}>
            {Array.from({ length: ticket.need }, (_, index) => <Dot key={index} on={index < count} />)}
          </View>
        </Reanimated.View>
        {/* Always here, so what it comes to say is read out. */}
        <View aria-live="polite">
          {says ? <View style={s.says}><T testID={result ? 'membership-code-result' : 'membership-code-early'} style={s.result}>{says}</T></View> : null}
        </View>
      </View>
      <View style={[s.actions, large && s.column]}>
        {large ? send : null}
        <View style={large ? null : s.share}><QuietButton label="Cancel" testID="membership-redeem-cancel" onPress={onCancel} style={s.snug} /></View>
        {large ? null : send}
      </View>
      {ready || early ? null : <T role="meta" tone="secondary" testID="membership-redeem-send-reason">{NEED}</T>}
    </View>
  );
}
const NEED = 'Enter the code from your invitation: six characters or more.';

/** One hole in the ticket, filled as its letter lands. */
function Dot({ on }: { on: boolean }) {
  const reduced = useReduceMotion();
  const fill = useSharedValue(on ? 1 : 0);
  useEffect(() => { fill.value = withSpring(on ? 1 : 0, springConfig('lively', reduced)); }, [on, fill, reduced]);
  const filled = useAnimatedStyle(() => ({ transform: [{ scale: fill.value }] }));
  return <View style={s.dot}><Reanimated.View style={[s.dotFill, filled]} /></View>;
}

const s = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  flex: { flex: 1, minWidth: 0 },
  column: { flexDirection: 'column' },
  layer: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: page.color.scrim },
  sheet: {
    maxHeight: page.sheet.maxHeight, paddingTop: page.sheet.paddingTop, backgroundColor: page.color.sheet, boxShadow: friendly.shadow.lifted,
    borderTopLeftRadius: page.sheet.radius, borderTopRightRadius: page.sheet.radius, borderCurve: 'continuous', outlineStyle: 'solid', outlineWidth: 0,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: page.sheet.headGap },
  close: { width: friendly.target, height: friendly.target },
  scroll: { flexGrow: 0 },
  body: { paddingTop: page.sheet.textGap },
  /** More of the same paper below the screen, for when the sheet sits a little high as it moves. */
  tail: { position: 'absolute', left: 0, right: 0, top: '100%', height: page.sheet.tail, backgroundColor: page.color.sheet },
  stack: { gap: page.sheet.gap },
  ticket: {
    minHeight: ticket.height, paddingLeft: ticket.paddingX, paddingRight: ticket.stub + ticket.paddingX, paddingVertical: ticket.paddingY, justifyContent: 'center', gap: ticket.gap,
  },
  code: {
    minHeight: ticket.inputMin, minWidth: 0, padding: 0, letterSpacing: ticket.letterSpacing, color: friendly.color.ink,
    borderBottomWidth: ticket.underline, borderBottomColor: friendly.color.sun, outlineStyle: 'solid', outlineWidth: 0,
  },
  codeFocused: { borderBottomColor: friendly.color.action },
  dots: { flexDirection: 'row', gap: ticket.dotGap, paddingTop: ticket.dotGap },
  dot: { width: ticket.dot, height: ticket.dot, borderRadius: friendly.radius.pill, backgroundColor: friendly.color.white },
  dotFill: { flex: 1, borderRadius: friendly.radius.pill, backgroundColor: friendly.color.leaf },
  says: { paddingTop: page.sheet.gap },
  result: { padding: page.good.padding, borderRadius: page.good.radius, backgroundColor: friendly.color.hillFar, overflow: 'hidden' },
  actions: { flexDirection: 'row', gap: page.button.gap },
  share: { flex: 2, minWidth: 0 },
  wide: { flex: 3, minWidth: 0 },
  snug: { paddingHorizontal: page.button.paddingX },
});
