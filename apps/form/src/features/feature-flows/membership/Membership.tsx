// Membership as a pop-up book. The open book shows what this account has: the paper figure training, with the plan, workouts
// and history that form gives everyone. Turning to form plus stands three more pieces up out of the page, and turning back
// folds them flat. Paying is described plainly and nothing is chosen for the person; this build has no store prices and says
// so once. When the status can't be confirmed the plans stay away, so nobody starts a second purchase.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { semanticIcon } from '../../shared/icons';
import { haptic, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useChoiceKeys, useFreshPress, useHeadingFocus } from '../friendly/access';
import { APP_NAME, PLUS_NAME } from '../friendly/names';
import { usePreviewScreen } from '../friendly/preview';
import { friendly } from '../friendly/tokens';
import { ActionButton, GradientFill, QuietButton, T, useFlowEnv } from '../kit';
import { flow } from '../tokens';
import { AlreadyMember, type SheetStep } from './AlreadyMember';
import { book, page, sceneFor, type SceneMode } from './tokens';
import { ExtraGlyph, PaperGround, SkyArt } from './paperArt';
import { Fold, PlusDetails, Reach, Unfold, type PlanId } from './PlusDetails';
import { EXTRA_IDS, PopUpScene, roomTiming, type ExtraId } from './PopUpScene';

export const MEMBERSHIP_STATES = [
  { id: 'member', label: 'Member' },
  { id: 'plus', label: 'form plus' },
  { id: 'unknown', label: 'Status unknown' },
  { id: 'restore-none', label: 'Nothing to restore' },
  { id: 'redeem', label: 'Redeem' },
  { id: 'active', label: 'Plus active' },
] as const;

export type MembershipState = (typeof MEMBERSHIP_STATES)[number]['id'];

type Status = 'free' | 'unknown' | 'checking' | 'active';
type ViewId = 'form' | 'plus';

/** The three things Plus adds: the whole phrase, how it reads on its piece, and one plain sentence about it. */
const EXTRAS: Record<ExtraId, { phrase: string; name: string; rest: string; about: string }> = {
  coach: {
    phrase: 'Ask your coach by voice or text', name: 'Your coach', rest: 'by voice or text',
    about: 'Ask your coach out loud, or type your question.',
  },
  review: {
    phrase: 'Form review for your recorded sets', name: 'Form review', rest: 'for your sets',
    about: 'Form review is for the sets you have recorded.',
  },
  group: {
    phrase: 'Small groups in Community', name: 'Small groups', rest: 'in Community',
    about: 'You will find small groups in Community.',
  },
};

/** `plan` is left out while we don't know: a name there would claim something we haven't confirmed. */
const STATUS_WORDS: Record<Status, { plan?: string; line: string; tag: string }> = {
  free: { plan: APP_NAME, line: 'Your plan, workouts and history are included.', tag: 'Free' },
  active: { plan: PLUS_NAME, line: `${PLUS_NAME} is active on this account.`, tag: 'Active' },
  unknown: { line: 'We couldn’t confirm your membership just now.', tag: 'Not confirmed' },
  checking: { line: 'Checking your membership…', tag: 'Not confirmed' },
};

const ALL_UP = { coach: true, review: true, group: true } as const;
const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
const BASE_LABEL = 'A paper figure doing a squat in a pop-up book, with your plan, workouts and history around it';

export function Membership({ state }: { state: MembershipState }) {
  const { gutter, stacked, large, width, height } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const [status, setStatus] = useState<Status>(state === 'active' ? 'active' : state === 'unknown' ? 'unknown' : 'free');
  const [view, setView] = useState<ViewId>(state === 'plus' ? 'plus' : 'form');
  /** The plans stay on the page a moment longer than the view, while they fold away. */
  const [plans, setPlans] = useState(state === 'plus');
  const [about, setAbout] = useState<ExtraId | null>(null);
  const [nod, setNod] = useState<Record<ExtraId, number>>({ coach: 0, review: 0, group: 0 });
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [sheet, setSheet] = useState<SheetStep | null>(state === 'restore-none' ? 'none' : state === 'redeem' ? 'redeem' : null);
  const [leaving, setLeaving] = useState(false);
  /** The sheet was opened from low on the page, so it comes up under the finger. */
  const [low, setLow] = useState(false);
  /** Times the plans were put away with their own button, which goes with them. */
  const [stays, setStays] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reveal = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; }, []);
  useEffect(() => () => { clear(); if (reveal.current) clearTimeout(reveal.current); }, [clear]);

  const plus = view === 'plus';
  /** Nothing has changed yet, so nothing needs to arrive. */
  const settled = useRef(true);
  const active = status === 'active';
  const unsure = status === 'unknown' || status === 'checking';
  const mode: SceneMode = active ? 'active' : unsure ? 'unknown' : plus ? 'plus' : 'form';
  const { lift, ...scene } = sceneFor(mode, width, height, large);
  usePreviewScreen(`membership-${sheet === 'none' ? 'restore-none' : sheet === 'redeem' ? 'redeem' : active ? 'active' : unsure ? 'unknown' : plus ? 'plus' : 'member'}`);

  const retry = () => {
    clear();
    setStatus('checking');
    timer.current = setTimeout(() => setStatus('active'), flow.member.checkMs);
  };
  const covered = !!sheet && !leaving;
  const open = (step: SheetStep) => { clear(); setLeaving(false); setSheet(step); };
  const openFrom = (step: SheetStep, below: boolean) => { setLow(below); open(step); };
  const restore = () => {
    open('running');
    timer.current = setTimeout(() => setSheet(active ? 'found' : 'none'), flow.member.checkMs);
  };
  const closeSheet = () => { clear(); setLeaving(true); };
  const sheetGone = () => { setSheet(null); setLeaving(false); };

  // The second half of a double tap lands on whatever has just come up under it: the sheet, or the page as the sheet goes.
  const fresh = useFreshPress(covered ? 'sheet' : 'page');
  const freshSheet = useFreshPress(covered && low ? 'under the finger' : 'away');
  // The button that was pressed goes with these changes, so reading and the keyboard carry on from the top of the page.
  const heading = useHeadingFocus(`${active ? 'active' : 'open'}:${stays}`);

  const turnTo = (next: ViewId) => {
    if (next === view) return;
    settled.current = false;
    setView(next);
    if (next === 'plus') setPlans(true);
    setAbout(null);
  };
  const stay = () => { turnTo('form'); setStays(stays + 1); };
  const show = (id: ExtraId) => {
    haptic('selection');
    if (about === id && mode === 'form') { setAbout(null); return; }
    setAbout(id);
    setNod((all) => ({ ...all, [id]: all[id] + 1 }));
  };

  /* A change of view changes the size of the book. The page is laid out for the new size at once, so everything can be read and
     tapped, and then slides there from where it was. The change happens in the book, so a scrolled page also comes back up to it. */
  const scroll = useRef<ScrollView>(null);
  const scrolled = useRef(0);
  const slide = useSharedValue(0);
  const shift = useSharedValue(0);
  /** The room below the page's last words, and how far the hills still have to travel to suit it. */
  const room = useSharedValue(0);
  const lag = useSharedValue(0);
  const hills = height < page.scene.short ? page.foot.short : page.foot.height;
  const sunk = (free: number) => { 'worklet'; return interpolate(free, [hills * page.foot.goneAt, hills], [hills * page.foot.sink, 0], 'clamp'); };
  /** Where the page's words start, below the scene. */
  const start = lift + scene.height;
  const shown = useRef({ mode, start });
  const moved = useRef(true);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { mode, start };
    if (before.mode === mode) return;
    moved.current = true;
    const from = scrolled.current;
    if (from > 0) { scrolled.current = 0; scroll.current?.scrollTo({ y: 0, animated: false }); }
    if (reduced) return;
    if (from > 0) { slide.value = -from; slide.value = withTiming(0, roomTiming()); }
    shift.value += before.start - start;
    shift.value = withTiming(0, roomTiming());
  }, [mode, start, reduced, slide, shift]);
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    const free = height - layout.y - layout.height + page.bottom;
    if (moved.current && !reduced) {
      lag.value += sunk(room.value) - sunk(free);
      lag.value = withTiming(0, roomTiming());
    }
    moved.current = false;
    room.value = free;
  };
  const scrolling = useAnimatedStyle(() => ({ transform: [{ translateY: slide.value }] }));
  const shifting = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));
  const settling = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, sunk(room.value) + lag.value) }] }));
  /** Brings a slip that opened below the screen into view, without losing the piece it belongs to. */
  const frame = useRef<View>(null);
  const bring = (top: number, bottom: number) => frame.current?.measureInWindow((_x, y, _w, tall) => {
    const over = Math.min(bottom + page.about.clear - y - tall, top - y - page.about.clear);
    if (over > 0) scroll.current?.scrollTo({ y: scrolled.current + over, animated: !reduced });
  });
  const revealEnd = () => {
    if (reveal.current) clearTimeout(reveal.current);
    reveal.current = setTimeout(() => scroll.current?.scrollToEnd({ animated: !reduced }), reduced ? 0 : page.good.revealMs);
  };

  const up = useMemo(() => (mode === 'active' || mode === 'plus' ? ALL_UP
    : { coach: mode === 'form' && about === 'coach', review: mode === 'form' && about === 'review', group: mode === 'form' && about === 'group' }), [mode, about]);
  const words = STATUS_WORDS[status];
  const label = up === ALL_UP ? `${BASE_LABEL}. A coach, a form review and a small group stand beside it.`
    : unsure ? 'A paper figure standing in a pop-up book. Three blank pieces of paper lie on the page around it.' : `${BASE_LABEL}.`;

  const extras = <Extras about={about} onShow={show} onSlip={bring} heading={active ? `Included with ${PLUS_NAME}` : `${PLUS_NAME} adds`} still={mode === 'form'} />;
  const already = <Already onPress={fresh(() => openFrom('menu', stacked))} wide={stacked} />;

  return (
    <View ref={frame} testID="membership" style={s.screen}>
      <Reanimated.View style={[s.hills, { height: hills }, settling]} pointerEvents="none" {...HIDDEN}><PaperGround width={width} height={hills} /></Reanimated.View>
      <Reach gone={covered} style={s.flex}>
        <ScrollView ref={scroll} testID="membership-scroll" style={s.flex} scrollEventThrottle={16} onScroll={(event) => { scrolled.current = event.nativeEvent.contentOffset.y; }}>
          <Reanimated.View style={scrolling}>
            <View style={[s.light, { height: book.light.over + height * book.light.reach }]} pointerEvents="none"><GradientFill stops={book.light.stops} /></View>
            <View style={[s.head, { paddingHorizontal: gutter }]}>
              <View style={s.headRow}>
                <View style={s.flex}>
                  <View ref={heading}><T role="exerciseTitle" accessibilityRole="header" aria-level={1} testID="membership-title">Membership</T></View>
                  <View style={s.planRow} testID="membership-card" accessible accessibilityLabel={`${words.plan ? `You have ${words.plan}. ` : ''}${words.tag}. ${words.line}`}>
                    {words.plan ? <><T>You have</T><T role="bodyStrong" testID="membership-plan-name">{words.plan}</T></> : null}
                    <View style={[s.tag, active && s.tagActive]} testID="membership-status-tag"><T role="caption">{words.tag}</T></View>
                  </View>
                </View>
                {status === 'free' && !stacked ? already : null}
              </View>
              <T role="meta" tone="secondary" aria-live="polite" testID="membership-status-line">{words.line}</T>
            </View>

            <View style={{ marginTop: lift }}>
              <View style={[s.sky, { top: page.skyClear - lift }]} pointerEvents="none" {...HIDDEN}><SkyArt width={width} height={(width * book.heaven.height) / book.stage.width} /></View>
              <Reanimated.View style={shifting}>
                <PopUpScene {...scene} width={width} up={up} unsure={unsure} active={active} bug={state === 'unknown'} checking={status === 'checking'} nod={nod} label={label} />
              </Reanimated.View>
            </View>

            <Reanimated.View onLayout={measure} style={[s.body, plus ? s.bodyPlus : null, { paddingHorizontal: gutter, paddingBottom: (plus ? page.plusBottom : page.bottom) + insets.bottom }, shifting]}>
              {status === 'free' ? (
                <>
                  <TurnPage view={view} onTurn={turnTo} />
                  {extras}
                  {plans ? (
                    <PlusDetails plan={plan} leaving={!plus} still={state === 'plus'} onPlan={setPlan} onStay={fresh(stay)} onGone={() => setPlans(false)}
                      onReveal={revealEnd} />
                  ) : null}
                  {/* The plans fold away over this spot, so it waits for them. */}
                  {stacked && plans === plus ? <Unfold still={settled.current}>{already}</Unfold> : null}
                </>
              ) : null}

              {unsure ? (
                <View style={s.block} testID="membership-unknown">
                  <View style={s.words}>
                    <T role="sectionTitle" accessibilityRole="header" aria-level={2}>{'Your purchase isn’t confirmed\u00A0yet'}</T>
                    <T tone="secondary">Nothing new was charged. Check again without starting another purchase.</T>
                  </View>
                  <ActionButton label="Check again" icon={semanticIcon.retry} loading={status === 'checking'} accessibilityLabel="Check again. Check your membership again."
                    testID="membership-retry" onPress={fresh(retry)} />
                  <QuietButton label="Restore purchases" disabled={status === 'checking'} testID="membership-unknown-restore" onPress={fresh(() => { setLow(true); restore(); })} />
                  <T role="meta" tone="secondary" testID="membership-plans-hidden">Plans are hidden until your status is confirmed, so a purchase can’t be started twice.</T>
                  <QuietLink label="Redeem a code" testID="membership-unknown-redeem" disabled={status === 'checking'} onPress={fresh(() => openFrom('redeem', true))} />
                </View>
              ) : null}

              {active ? (
                <Unfold still={state === 'active'} style={s.block}>
                  <View style={s.block} testID="membership-active">
                    {extras}
                    <T role="meta" tone="secondary">Billed by the App Store. You can change or cancel it in your Apple account settings.</T>
                    <QuietButton label="Manage in the App Store" icon="external-link" testID="membership-manage" />
                    <QuietLink label="Restore or use a code" testID="membership-active-already" onPress={fresh(() => openFrom('menu', true))} />
                  </View>
                </Unfold>
              ) : null}
            </Reanimated.View>
          </Reanimated.View>
        </ScrollView>
      </Reach>
      {sheet ? (
        <AlreadyMember step={sheet} member={active} leaving={leaving} held={{ dim: fresh, actions: freshSheet }} onRestore={restore} onRedeem={() => open('redeem')} onClose={closeSheet} onGone={sheetGone} />
      ) : null}
    </View>
  );
}

/** A small way in at the foot of the page, for someone who has already paid. */
function QuietLink({ label, onPress, testID, disabled }: { label: string; onPress: () => void; testID: string; disabled?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} aria-disabled={!!disabled} aria-haspopup="dialog"
      disabled={disabled} onPress={() => { haptic('selection'); onPress(); }} style={({ pressed }) => [s.link, pressed && s.linkPressed]}>
      <T role="bodyStrong" tone={disabled ? 'secondary' : 'action'} style={s.centered}>{label}</T>
    </Pressable>
  );
}

/* ---------------- turning the page ---------------- */

const PAGES: readonly { id: ViewId; name: string; detail: string; label: string }[] = [
  { id: 'form', name: APP_NAME, detail: 'Yours now', label: `${APP_NAME}, yours now` },
  { id: 'plus', name: PLUS_NAME, detail: 'Adds three things', label: `${PLUS_NAME}, adds three things` },
];

/** form or form plus. The paper marker slides under the one that is showing; at large text each takes its own row. */
function TurnPage({ view, onTurn }: { view: ViewId; onTurn: (view: ViewId) => void }) {
  const { large } = useFlowEnv();
  const reduced = useReduceMotion();
  const keys = useChoiceKeys();
  const [width, setWidth] = useState(0);
  const side = useSharedValue(view === 'plus' ? 1 : 0);
  useEffect(() => { side.value = withSpring(view === 'plus' ? 1 : 0, springConfig('snappy', reduced)); }, [view, side, reduced]);
  const half = (width - page.switch.padding * 2) / 2;
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: side.value * half }] }));
  const sliding = !large && width > 0;
  return (
    <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel="Show" style={[s.turn, large && s.column]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {sliding ? <Reanimated.View style={[s.marker, { width: half }, slide]} pointerEvents="none" /> : null}
      {PAGES.map((item) => {
        const on = item.id === view;
        return (
          <Pressable key={item.id} testID={`membership-view-${item.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={item.label}
            onPress={() => { haptic('selection'); onTurn(item.id); }} style={[s.turnItem, large ? null : s.share, on && !sliding && s.turnOn]}>
            <T role="bodyStrong" style={s.centered}>{item.name}</T>
            <T role="caption" tone="secondary" style={s.centered}>{item.detail}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- the three extras ---------------- */

/**
 * Three paper pieces in one row. On a narrow phone or at large text the row runs sideways instead of growing tall. The slip
 * underneath says one thing about the chosen piece and points up at it.
 */
function Extras({ about, onShow, onSlip, heading, still }: {
  about: ExtraId | null; onShow: (id: ExtraId) => void; heading: string; still: boolean;
  /** A slip opened: where its piece starts and where it will end, in the window. */
  onSlip: (top: number, bottom: number) => void;
}) {
  const { stacked, large, height, gutter } = useFlowEnv();
  // On a short phone the book above already shows the drawings, so the pieces keep only their words.
  const bare = !large && height < page.scene.short;
  const row = useRef<ScrollView>(null);
  const [middles, setMiddles] = useState<Partial<Record<ExtraId, number>>>({});
  // Folding away it keeps its last words; swapping one for another turns the new slip in over the old.
  const last = useRef<ExtraId | null>(null);
  const swapped = about !== null && last.current !== null && last.current !== about;
  useEffect(() => { last.current = about; }, [about]);
  const block = useRef<View>(null);
  const slip = useRef<View>(null);
  const opened = useRef(onSlip);
  opened.current = onSlip;
  useEffect(() => {
    if (!about) return;
    slip.current?.measure((_x, _y, _w, tall) => block.current?.measureInWindow((_left, top, _wide, high) => opened.current(top, top + high + tall)));
  }, [about]);
  const choose = (id: ExtraId) => {
    onShow(id);
    if (stacked) row.current?.scrollTo({ x: Math.max(0, (middles[id] ?? 0) - page.extras.sideKeep), animated: true });
  };
  const pieces = EXTRA_IDS.map((id) => {
    const on = about === id;
    return (
      <Pressable key={id} testID={`membership-extra-${id}`} accessibilityRole="button" accessibilityLabel={EXTRAS[id].phrase} accessibilityState={{ expanded: on }} aria-expanded={on}
        accessibilityHint={still ? 'Stands it up in the book.' : 'Points it out in the book.'} onPress={() => choose(id)}
        onLayout={({ nativeEvent: { layout } }) => setMiddles((all) => ({ ...all, [id]: layout.x + layout.width / 2 }))}
        style={({ pressed }) => [s.extra, page.extraShape[id], { backgroundColor: page.extraFill[id] }, stacked ? s.extraSide : s.extraShare, bare && s.extraBare, on && s.extraOn, pressed && s.extraPressed]}>
        {bare ? null : <View {...HIDDEN}><ExtraGlyph id={id} size={page.extras.art} /></View>}
        <View>
          <T role="bodyStrong" style={s.centered}>{EXTRAS[id].name}</T>
          <T role="caption" tone="secondary" style={s.centered}>{EXTRAS[id].rest}</T>
        </View>
      </Pressable>
    );
  });
  const middle = about ? middles[about] : undefined;
  return (
    <View style={s.extras} testID="membership-included">
      <View style={s.extrasHead}>
        <T role="bodyStrong" accessibilityRole="header" aria-level={2}>{heading}</T>
        <T role="caption" tone="secondary">{still ? 'Tap one to see it' : 'Tap one for more'}</T>
      </View>
      <View>
        <View ref={block}>
          {stacked ? (
            <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} style={[s.extraScroll, { marginHorizontal: -gutter }]}
              contentContainerStyle={[s.extraRow, s.extraRowSide, { paddingHorizontal: gutter }]}>{pieces}</ScrollView>
          ) : <View style={s.extraRow}>{pieces}</View>}
        </View>
        <View aria-live="polite">
          <Fold open={about !== null}>{(live) => (about ? (
            <View ref={slip} style={s.aboutRoom}>
              <Unfold key={about} still={!swapped} style={[s.about, { backgroundColor: page.extraFill[about] }]}>
                {stacked || middle === undefined ? null : <View style={[s.pointer, { backgroundColor: page.extraFill[about], left: middle }]} />}
                <T role="meta" testID={live ? 'membership-extra-about' : undefined}>{EXTRAS[about].about}</T>
              </Unfold>
            </View>
          ) : null)}</Fold>
        </View>
      </View>
    </View>
  );
}

/** Restore or redeem, near the top for someone who has already paid. */
function Already({ onPress, wide }: { onPress: () => void; wide: boolean }) {
  return (
    <Pressable testID="membership-already" accessibilityRole="button" accessibilityLabel={`Already have ${PLUS_NAME}?`} accessibilityHint="Restore a purchase or redeem a code."
      aria-haspopup="dialog" onPress={() => { haptic('selection'); onPress(); }} style={({ pressed }) => [s.already, pressed && s.alreadyPressed]}>
      <T role="meta" tone="action" style={s.centered}>{wide ? `Already have ${PLUS_NAME}?` : `Already have\n${PLUS_NAME}?`}</T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  share: { flex: 1, minWidth: 0 },
  column: { flexDirection: 'column' },
  centered: { textAlign: 'center' },
  screen: { flex: 1, backgroundColor: friendly.color.day, overflow: 'hidden' },
  head: { paddingTop: page.top, gap: page.headGap, zIndex: 1 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: page.headRow },
  planRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: page.planRow.gap },
  tag: { paddingHorizontal: page.tag.paddingX, paddingVertical: page.tag.paddingY, borderRadius: page.tag.radius, backgroundColor: friendly.color.aqua },
  tagActive: { backgroundColor: friendly.color.sun },
  sky: { position: 'absolute', left: 0 },
  light: { position: 'absolute', left: 0, right: 0, top: -book.light.over },
  body: { gap: page.bodyGap, paddingTop: page.bodyTop },
  bodyPlus: { gap: page.plusGap },
  turn: {
    flexDirection: 'row', padding: page.switch.padding, borderRadius: page.switch.radius, borderCurve: 'continuous', backgroundColor: friendly.color.white,
    boxShadow: friendly.shadow.paper,
  },
  marker: {
    position: 'absolute', left: page.switch.padding, top: page.switch.padding, bottom: page.switch.padding, borderRadius: page.switch.itemRadius, borderCurve: 'continuous',
    backgroundColor: friendly.color.sunSoft, boxShadow: friendly.shadow.paper,
  },
  turnItem: {
    minHeight: page.switch.minHeight, paddingHorizontal: page.switch.paddingX, paddingVertical: page.switch.paddingY, borderRadius: page.switch.itemRadius,
    alignItems: 'center', justifyContent: 'center',
  },
  turnOn: { backgroundColor: friendly.color.sunSoft },
  extras: { gap: page.extras.headGap },
  extrasHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: page.extras.gap },
  extraRow: { flexDirection: 'row', gap: page.extras.gap },
  /** Room inside the sideways row for the pieces' shadows, taken back outside it. */
  extraScroll: { marginVertical: -page.extras.shadowRoom, flexGrow: 0 },
  extraRowSide: { paddingVertical: page.extras.shadowRoom, alignItems: 'stretch' },
  extra: {
    minHeight: page.extras.minHeight, paddingHorizontal: page.extras.padding, paddingVertical: page.extras.paddingY, borderCurve: 'continuous', alignItems: 'center',
    justifyContent: 'center', gap: page.extras.textGap, boxShadow: friendly.shadow.paper,
  },
  extraShare: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  extraSide: { paddingHorizontal: page.extras.sidePadding, maxWidth: page.extras.sideMaxWidth },
  extraOn: { boxShadow: friendly.shadow.lifted, transform: [{ translateY: page.extras.liftOn }] },
  extraPressed: { transform: [{ scale: page.extras.pressScale }] },
  extraBare: { minHeight: page.extras.bareHeight, paddingVertical: page.extras.barePaddingY },
  aboutRoom: { paddingTop: page.about.gapTop },
  about: { padding: page.about.padding, borderRadius: page.about.radius, borderCurve: 'continuous' },
  pointer: {
    position: 'absolute', top: page.about.pointerTop, width: page.about.pointer, height: page.about.pointer, marginLeft: -page.about.pointer / 2,
    borderRadius: friendly.space.hair, transform: [{ rotate: '45deg' }],
  },
  already: {
    alignSelf: 'flex-start', minHeight: page.already.minHeight, paddingHorizontal: page.already.paddingX, paddingVertical: page.already.paddingY, borderRadius: page.already.radius, justifyContent: 'center',
    backgroundColor: friendly.color.white, boxShadow: friendly.shadow.paper,
  },
  alreadyPressed: { backgroundColor: friendly.color.hillFar },
  block: { gap: page.bodyGap },
  words: { gap: page.sheet.textGap },
  link: { minHeight: friendly.target, paddingHorizontal: page.button.paddingX, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: friendly.radius.pill },
  linkPressed: { backgroundColor: friendly.color.hillFar },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
