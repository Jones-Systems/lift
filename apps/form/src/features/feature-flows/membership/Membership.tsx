// Membership as a pop-up book. The open book shows what this account has: the paper figure training, with the plan, workouts
// and history that Form gives everyone. Turning to Form Plus stands three more pieces up out of the page, and turning back
// folds them flat. Paying is described plainly and nothing is chosen for the person; this build has no store prices and says
// so once. When the status can't be confirmed the plans stay away, so nobody starts a second purchase.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { semanticIcon } from '../../shared/icons';
import { haptic, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Ladybug } from '../friendly/Ladybug';
import { APP_NAME, PLUS_NAME } from '../friendly/names';
import { usePreviewScreen } from '../friendly/preview';
import { friendly } from '../friendly/tokens';
import { ActionButton, GradientFill, QuietButton, T, useFlowEnv } from '../kit';
import { flow } from '../tokens';
import { AlreadyMember, type SheetStep } from './AlreadyMember';
import { book, page } from './tokens';
import { ExtraGlyph, PaperGround } from './paperArt';
import { PlusDetails, Unfold, type PlanId } from './PlusDetails';
import { EXTRA_IDS, PopUpScene, type ExtraId } from './PopUpScene';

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
    about: 'Say your question out loud or type it, and your coach answers.',
  },
  review: {
    phrase: 'Form review for your recorded sets', name: 'Form review', rest: 'for your sets',
    about: 'Look back at a set you recorded, with its path drawn over the movement.',
  },
  group: {
    phrase: 'Small groups in Community', name: 'Small groups', rest: 'in Community',
    about: 'Share what you choose with a few people in a small group.',
  },
};

const STATUS_WORDS: Record<Status, { plan: string; line: string; tag: string }> = {
  free: { plan: APP_NAME, line: 'Plan, workouts and history are included either way.', tag: 'Free' },
  active: { plan: PLUS_NAME, line: 'form plus is active on this account.', tag: 'Active' },
  unknown: { plan: APP_NAME, line: 'We couldn’t confirm your membership just now.', tag: 'Not confirmed' },
  checking: { plan: APP_NAME, line: 'Checking your membership…', tag: 'Checking' },
};

const ALL_UP = { coach: true, review: true, group: true } as const;
const BASE_LABEL = 'A paper figure doing a squat in a pop-up book, with your plan, workouts and history around it';

export function Membership({ state }: { state: MembershipState }) {
  const { gutter, stacked, width } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<Status>(state === 'active' ? 'active' : state === 'unknown' ? 'unknown' : 'free');
  const [view, setView] = useState<ViewId>(state === 'plus' ? 'plus' : 'form');
  const [about, setAbout] = useState<ExtraId | null>(null);
  const [nod, setNod] = useState<Record<ExtraId, number>>({ coach: 0, review: 0, group: 0 });
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [sheet, setSheet] = useState<SheetStep | null>(state === 'restore-none' ? 'none' : state === 'redeem' ? 'redeem' : null);
  /** Room a short page leaves at its foot, for the hills. */
  const [foot, setFoot] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scroll = useRef<ScrollView>(null);
  const clear = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; }, []);
  useEffect(() => clear, [clear]);

  const plus = view === 'plus';
  const active = status === 'active';
  const unsure = status === 'unknown' || status === 'checking';
  usePreviewScreen(`membership-${sheet === 'none' ? 'restore-none' : sheet === 'redeem' ? 'redeem' : active ? 'active' : unsure ? 'unknown' : plus ? 'plus' : 'member'}`);

  const retry = () => {
    clear();
    setStatus('checking');
    timer.current = setTimeout(() => setStatus('active'), flow.member.checkMs);
  };
  const restore = () => {
    clear();
    setSheet('running');
    timer.current = setTimeout(() => setSheet('none'), flow.member.checkMs);
  };
  const closeSheet = () => { if (sheet === 'running') clear(); setSheet(null); };

  const turnTo = (next: ViewId) => {
    if (next === view) return;
    setView(next);
    setAbout(null);
    // The change happens in the scene, so bring it back into view when it is off screen.
    scroll.current?.scrollTo({ y: 0, animated: true });
  };
  const show = (id: ExtraId) => {
    haptic('selection');
    if (about === id && !plus && !active) { setAbout(null); return; }
    setAbout(id);
    setNod((all) => ({ ...all, [id]: all[id] + 1 }));
  };

  const up = useMemo(() => (active || (plus && !unsure) ? ALL_UP
    : { coach: !unsure && about === 'coach', review: !unsure && about === 'review', group: !unsure && about === 'group' }), [active, plus, unsure, about]);
  const words = STATUS_WORDS[status];
  const label = active || plus ? `${BASE_LABEL}. A coach, a form review and a small group stand beside it.`
    : unsure ? 'A paper figure standing in a pop-up book. Three blank pieces wait half raised while a ladybug looks for your membership.' : `${BASE_LABEL}.`;

  const extras = <Extras about={about} onShow={show} heading={active ? `Included with ${PLUS_NAME}` : `${PLUS_NAME} adds`} still={!active && !plus} />;
  const already = <Already onPress={() => setSheet('menu')} wide={stacked} />;
  const ground = Math.min(foot, page.foot.maxHeight);
  const behind = sheet ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : null;

  return (
    <View testID="membership" style={s.screen}>
      <GradientFill stops={book.sky} />
      <Behind covered={!!sheet} {...behind}>
        <ScrollView ref={scroll} testID="membership-scroll" style={s.flex} contentContainerStyle={s.content}>
          <View style={[s.head, { paddingHorizontal: gutter }]}>
            <View style={s.headRow}>
              <View style={s.flex}>
                <T role="exerciseTitle" accessibilityRole="header" testID="membership-title">Membership</T>
                <View style={s.planRow} testID="membership-card" accessible accessibilityLabel={`You have ${words.plan}. ${words.tag}. ${words.line}`}>
                  <T>You have</T>
                  <T role="bodyStrong" testID="membership-plan-name">{words.plan}</T>
                  <View style={[s.tag, active && s.tagActive]} testID="membership-status-tag"><T role="caption">{words.tag}</T></View>
                </View>
              </View>
              {status === 'free' && !stacked ? already : null}
            </View>
            <T role="meta" tone="secondary" accessibilityLiveRegion="polite" testID="membership-status-line">{words.line}</T>
          </View>

          <View style={s.scene}>
            <PopUpScene up={up} unsure={unsure} checking={status === 'checking'} cheer={active} nod={nod} label={label} />
          </View>

          <View style={[s.body, { paddingHorizontal: gutter, paddingBottom: page.bottom + insets.bottom }]}>
            {status === 'free' ? (
              <>
                <TurnPage view={view} onTurn={turnTo} />
                {extras}
                {stacked ? already : null}
                {plus ? <PlusDetails plan={plan} onPlan={setPlan} onStay={() => turnTo('form')} /> : null}
              </>
            ) : null}

            {unsure ? (
              <View style={s.block} testID="membership-unknown">
                <View style={s.words}>
                  <T role="sectionTitle" accessibilityRole="header">Let’s find your membership</T>
                  <T tone="secondary">Nothing new was charged, and it’s safe to check again.</T>
                </View>
                <ActionButton label="Check again" icon={semanticIcon.retry} loading={status === 'checking'} accessibilityLabel="Check again. Check your membership again."
                  testID="membership-retry" onPress={retry} />
                <QuietButton label="Restore purchases" disabled={status === 'checking'} testID="membership-unknown-restore" onPress={restore} />
                <T role="meta" tone="secondary" testID="membership-plans-hidden">Plans are tucked away until we know, so you can’t pay twice.</T>
              </View>
            ) : null}

            {active ? (
              <View style={s.block} testID="membership-active">
                {extras}
                <T role="meta" tone="secondary">Billed by the App Store. You can change or cancel it in your Apple account settings.</T>
                <QuietButton label="Manage in the App Store" icon="external-link" testID="membership-manage" />
              </View>
            ) : null}
          </View>
          <View style={s.foot} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
            onLayout={(event) => setFoot(event.nativeEvent.layout.height)}>
            {foot < page.foot.minRoom ? null : (
              <View style={[s.hills, { height: ground }]}>
                <PaperGround width={width} height={ground} />
                {unsure ? null : (
                  <View style={[s.napper, { left: width * page.foot.bugAt, bottom: page.foot.bugBase }]}><Ladybug size={page.foot.bug} mood={active ? 'cheer' : 'nap'} /></View>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      </Behind>
      {sheet ? <AlreadyMember step={sheet} onRestore={restore} onRedeem={() => { clear(); setSheet('redeem'); }} onClose={closeSheet} /> : null}
    </View>
  );
}

/** The page under the sheet: out of reach of assistive tech, and of the Tab key on the web, while the sheet is open. */
function Behind({ covered, children, ...rest }: { covered: boolean; children: ReactNode }) {
  const host = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS === 'web' && host.current) (host.current as unknown as { inert: boolean }).inert = covered;
  }, [covered]);
  return <View ref={host} style={s.flex} {...rest}>{children}</View>;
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
  const [width, setWidth] = useState(0);
  const side = useSharedValue(view === 'plus' ? 1 : 0);
  useEffect(() => { side.value = withSpring(view === 'plus' ? 1 : 0, springConfig('snappy', reduced)); }, [view, side, reduced]);
  const half = (width - page.switch.padding * 2) / 2;
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: side.value * half }] }));
  const sliding = !large && width > 0;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Show" style={[s.turn, large && s.column]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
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
function Extras({ about, onShow, heading, still }: { about: ExtraId | null; onShow: (id: ExtraId) => void; heading: string; still: boolean }) {
  const { stacked, gutter } = useFlowEnv();
  const row = useRef<ScrollView>(null);
  const [middles, setMiddles] = useState<Partial<Record<ExtraId, number>>>({});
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
        style={({ pressed }) => [s.extra, page.extraShape[id], { backgroundColor: page.extraFill[id] }, stacked ? s.extraSide : s.extraShare, on && s.extraOn, pressed && s.extraPressed]}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><ExtraGlyph id={id} size={page.extras.art} /></View>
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
        <T role="bodyStrong" accessibilityRole="header">{heading}</T>
        <T role="caption" tone="secondary">{still ? 'Tap one to see it' : 'Tap one for more'}</T>
      </View>
      {stacked ? (
        <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} style={[s.extraScroll, { marginHorizontal: -gutter }]}
          contentContainerStyle={[s.extraRow, s.extraRowSide, { paddingHorizontal: gutter }]}>{pieces}</ScrollView>
      ) : <View style={s.extraRow}>{pieces}</View>}
      <View accessibilityLiveRegion="polite">
        {about ? (
          <Unfold key={about} style={[s.about, { backgroundColor: page.extraFill[about] }]}>
            {stacked || middle === undefined ? null : <View style={[s.pointer, { backgroundColor: page.extraFill[about], left: middle }]} />}
            <T role="meta" testID="membership-extra-about">{EXTRAS[about].about}</T>
          </Unfold>
        ) : null}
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
  content: { flexGrow: 1 },
  head: { paddingTop: page.top, gap: page.headGap, zIndex: 1 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: page.headRow },
  planRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: page.planRow.gap },
  tag: { paddingHorizontal: page.tag.paddingX, paddingVertical: page.tag.paddingY, borderRadius: page.tag.radius, backgroundColor: friendly.color.aqua },
  tagActive: { backgroundColor: friendly.color.sun },
  scene: { marginTop: page.sceneLift },
  body: { gap: page.bodyGap, paddingTop: page.bodyTop, backgroundColor: friendly.color.day },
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
  about: { padding: page.about.padding, borderRadius: page.about.radius, borderCurve: 'continuous', marginTop: page.about.gapTop },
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
  napper: { position: 'absolute' },
  foot: { flexGrow: 1, justifyContent: 'flex-end', backgroundColor: friendly.color.day },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
