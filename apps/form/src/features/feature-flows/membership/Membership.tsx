// Membership as a pop-up book. The open book shows what this account has: the paper figure training, with the plan, workouts
// and history that Form gives everyone. Turning to Form Plus stands three more pieces up out of the page, and turning back
// folds them flat. Paying is described plainly and nothing is chosen for the person; this build has no store prices and says
// so once. When the status can't be confirmed the plans stay away, so nobody starts a second purchase.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, semanticIcon } from '../../shared/icons';
import { haptic, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { usePreviewScreen } from '../friendly/preview';
import { friendly } from '../friendly/tokens';
import { ActionButton, GradientFill, QuietButton, T, useFlowEnv, useLineGlyph } from '../kit';
import { flow } from '../tokens';
import { AlreadyMember, type SheetStep } from './AlreadyMember';
import { book, page } from './tokens';
import { ExtraGlyph } from './paperArt';
import { PlusDetails, Unfold, type PlanId } from './PlusDetails';
import { EXTRA_IDS, PopUpScene, type ExtraId } from './PopUpScene';

export const MEMBERSHIP_STATES = [
  { id: 'member', label: 'Member' },
  { id: 'plus', label: 'Form Plus' },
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
    phrase: 'Form review for your recorded sets', name: 'Form review', rest: 'for recorded sets',
    about: 'Look back at a set you recorded, with its path drawn over the movement.',
  },
  group: {
    phrase: 'Small groups in Community', name: 'Small groups', rest: 'in Community',
    about: 'Share what you choose with a few people in a small group.',
  },
};

const STATUS_WORDS: Record<Status, { plan: string; line: string; tag: string }> = {
  free: { plan: 'Form', line: 'Your plan, workouts and history are included.', tag: 'Free' },
  active: { plan: 'Form Plus', line: 'Form Plus is active on this account.', tag: 'Active' },
  unknown: { plan: 'Form', line: 'We couldn’t confirm your membership just now.', tag: 'Not confirmed' },
  checking: { plan: 'Form', line: 'Checking your membership…', tag: 'Checking' },
};

const ALL_UP = { coach: true, review: true, group: true } as const;
const BASE_LABEL = 'A paper figure doing a squat in a pop-up book, with your plan, workouts and history around it';

export function Membership({ state }: { state: MembershipState }) {
  const { gutter, stacked, compact } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<Status>(state === 'active' ? 'active' : state === 'unknown' ? 'unknown' : 'free');
  const [view, setView] = useState<ViewId>(state === 'plus' ? 'plus' : 'form');
  const [about, setAbout] = useState<ExtraId | null>(null);
  const [nod, setNod] = useState<Record<ExtraId, number>>({ coach: 0, review: 0, group: 0 });
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [sheet, setSheet] = useState<SheetStep | null>(state === 'restore-none' ? 'none' : state === 'redeem' ? 'redeem' : null);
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

  const extras = <Extras about={about} onShow={show} heading={active ? 'Included with Form Plus' : 'Form Plus adds'} still={!active && !plus} />;
  const already = <Already onPress={() => setSheet('menu')} />;
  const behind = sheet ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true } : null;

  return (
    <View testID="membership" style={s.screen}>
      <GradientFill stops={book.sky} />
      <Behind covered={!!sheet} {...behind}>
        <ScrollView ref={scroll} testID="membership-scroll" style={s.flex} contentContainerStyle={s.content}>
          <View style={[s.head, { paddingHorizontal: gutter }]}>
            <T role={compact ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" testID="membership-title">Membership</T>
            <View style={s.planRow}>
              <View style={s.card} testID="membership-card" accessible accessibilityLabel={`Your membership. ${words.plan}. ${words.tag}. ${words.line}`}>
                <View style={s.planName}>
                  <T role="sectionTitle" testID="membership-plan-name">{words.plan}</T>
                  <View style={[s.tag, active && s.tagActive]} testID="membership-status-tag"><T role="caption">{words.tag}</T></View>
                </View>
                <T role="meta" tone="secondary" accessibilityLiveRegion="polite" testID="membership-status-line">{words.line}</T>
              </View>
            </View>
          </View>

          <View style={s.scene}>
            <PopUpScene up={up} unsure={unsure} checking={status === 'checking'} cheer={active} nod={nod} label={label} />
          </View>

          <View style={[s.body, { paddingHorizontal: gutter, paddingBottom: page.bottom + insets.bottom }]}>
            {status === 'free' ? (
              <>
                <TurnPage view={view} onTurn={turnTo} />
                {extras}
                {plus ? <Kept /> : null}
                {already}
                {plus ? <PlusDetails plan={plan} onPlan={setPlan} onStay={() => turnTo('form')} /> : null}
              </>
            ) : null}

            {unsure ? (
              <View style={s.unknown} testID="membership-unknown">
                <View style={s.words}>
                  <T role="sectionTitle" accessibilityRole="header">Let’s find your membership</T>
                  <T tone="secondary">Nothing new was charged. Checking again is safe.</T>
                </View>
                <View style={[s.pair, stacked && s.column]}>
                  <ActionButton label="Check again" icon={semanticIcon.retry} loading={status === 'checking'} accessibilityLabel="Check your membership again" testID="membership-retry"
                    onPress={retry} style={stacked ? undefined : s.share} />
                  <QuietButton label="Restore purchases" disabled={status === 'checking'} testID="membership-unknown-restore" onPress={restore} style={[s.snug, stacked ? null : s.share]} />
                </View>
                <T role="meta" tone="secondary" testID="membership-plans-hidden">Plans are tucked away until we know, so you can’t pay twice.</T>
              </View>
            ) : null}

            {active ? (
              <View style={s.unknown} testID="membership-active">
                {extras}
                <T role="meta" tone="secondary">Billed by the App Store. You can change or cancel it in your Apple account settings.</T>
                <QuietButton label="Manage in the App Store" icon="external-link" testID="membership-manage" />
              </View>
            ) : null}
          </View>
        </ScrollView>
      </Behind>
      {sheet ? <AlreadyMember step={sheet} onRestore={restore} onRedeem={() => { clear(); setSheet('redeem'); }} onClose={closeSheet} /> : null}
    </View>
  );
}

/** The page under the sheet: out of reach of assistive tech, and of the Tab key on the web, while the sheet is open. */
function Behind({ covered, children, ...rest }: { covered: boolean; children: React.ReactNode }) {
  const host = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS === 'web' && host.current) (host.current as unknown as { inert: boolean }).inert = covered;
  }, [covered]);
  return <View ref={host} style={s.flex} {...rest}>{children}</View>;
}

/* ---------------- turning the page ---------------- */

const PAGES: readonly { id: ViewId; name: string; detail: string; label: string }[] = [
  { id: 'form', name: 'Form', detail: 'Yours now', label: 'Form, yours now' },
  { id: 'plus', name: 'Form Plus', detail: 'Adds three things', label: 'Form Plus, adds three things' },
];

/** Form or Form Plus. The paper marker slides under the one that is showing; at large text each takes its own row. */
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
          <Pressable key={item.id} testID={`membership-view-${item.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={item.label}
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

function Extras({ about, onShow, heading, still }: { about: ExtraId | null; onShow: (id: ExtraId) => void; heading: string; still: boolean }) {
  const { large } = useFlowEnv();
  return (
    <View style={s.extras} testID="membership-included">
      <T role="bodyStrong" accessibilityRole="header">{heading}</T>
      <View style={[s.extraRow, large && s.column]}>
        {EXTRA_IDS.map((id) => {
          const on = about === id;
          return (
            <Pressable key={id} testID={`membership-extra-${id}`} accessibilityRole="button" accessibilityLabel={EXTRAS[id].phrase} accessibilityState={{ expanded: on }}
              accessibilityHint={still ? 'Stands it up in the book.' : 'Points it out in the book.'} onPress={() => onShow(id)}
              style={({ pressed }) => [s.extra, page.extraShape[id], { backgroundColor: page.extraFill[id] }, large ? s.extraWide : s.share, on && s.extraOn, pressed && s.extraPressed]}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><ExtraGlyph id={id} size={page.extras.art} /></View>
              <View style={large ? s.flex : null}>
                <T role="meta" style={[s.extraName, large ? null : s.centered]}>{EXTRAS[id].name}</T>
                <T role="caption" tone="secondary" style={large ? null : s.centered}>{EXTRAS[id].rest}</T>
              </View>
            </Pressable>
          );
        })}
      </View>
      <T role="meta" tone={about ? 'ink' : 'secondary'} accessibilityLiveRegion="polite" style={s.sentence} testID="membership-extra-about">
        {about ? EXTRAS[about].about : 'Tap one to see it in the book.'}
      </T>
    </View>
  );
}

/** What Form gives for free stays, whichever page is open. */
function Kept() {
  const glyph = useLineGlyph('notice', 'meta');
  return (
    <Unfold style={s.kept} testID="membership-kept">
      <View style={{ marginTop: glyph.top }}><Icon name="circle-check" size={glyph.size} color={friendly.color.leaf} /></View>
      <T role="meta" style={s.flex}>Your plan, workouts and history are included either way.</T>
    </Unfold>
  );
}

function Already({ onPress }: { onPress: () => void }) {
  return (
    <Pressable testID="membership-already" accessibilityRole="button" accessibilityHint="Restore a purchase or redeem a code." onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.already, pressed && s.alreadyPressed]}>
      <T role="bodyStrong" tone="action">Already have Plus?</T>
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
  planRow: { flexDirection: 'row', alignItems: 'flex-start', gap: page.planRow.gap },
  card: { flex: 1, minWidth: 0 },
  planName: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: page.planRow.gap },
  tag: { paddingHorizontal: page.tag.paddingX, paddingVertical: page.tag.paddingY, borderRadius: page.tag.radius, backgroundColor: friendly.color.aqua },
  tagActive: { backgroundColor: friendly.color.sun },
  scene: { marginTop: page.sceneLift },
  body: { flexGrow: 1, gap: page.bodyGap, paddingTop: page.bodyTop, backgroundColor: friendly.color.day },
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
  extras: { gap: page.extras.gap },
  extraRow: { flexDirection: 'row', gap: page.extras.gap },
  extra: {
    minHeight: page.extras.minHeight, padding: page.extras.padding, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', gap: page.extras.textGap,
    boxShadow: friendly.shadow.paper,
  },
  extraWide: { flexDirection: 'row', gap: page.extras.rowPadding, paddingHorizontal: page.extras.rowPadding },
  extraOn: { boxShadow: friendly.shadow.lifted, transform: [{ translateY: page.extras.liftOn }] },
  extraPressed: { transform: [{ scale: page.extras.pressScale }] },
  extraName: { fontFamily: page.extras.nameFont },
  sentence: { minHeight: page.extras.sentenceMin },
  kept: { flexDirection: 'row', alignItems: 'flex-start', gap: page.line.gap },
  already: {
    alignSelf: 'flex-start', minHeight: page.already.minHeight, paddingHorizontal: page.already.paddingX, borderRadius: page.already.radius, justifyContent: 'center',
    backgroundColor: friendly.color.white, boxShadow: friendly.shadow.paper,
  },
  alreadyPressed: { backgroundColor: friendly.color.hillFar },
  unknown: { gap: page.bodyGap },
  words: { gap: page.sheet.textGap },
  pair: { flexDirection: 'row', gap: page.button.gap },
  snug: { paddingHorizontal: page.button.paddingX },
});
