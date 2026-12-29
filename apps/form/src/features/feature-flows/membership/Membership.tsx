// Membership. It opens with what this account has, then lets people try a small working example of each thing form plus adds before
// any plan is mentioned. Plans sit on their own page, neither is chosen for the person, and this build has no store prices and says so.
// When the status can't be confirmed the plans stay away, so nobody starts a second purchase.
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { semanticIcon } from '../../shared/icons';
import { useFreshPress, useHeadingFocus } from '../calm/access';
import { Dock, MainButton, RoundButton, TextAction, Undo, W } from '../calm/controls';
import { APP_NAME, PLUS_NAME } from '../calm/names';
import { usePreviewScreen } from '../calm/preview';
import { Arrive, On, Room } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv } from '../kit';
import { flow } from '../tokens';
import { Extras } from './Extras';
import { Floor } from './Floor';
import { Code, CODE_RULE, CodeWords, Restore, RestoreFacts, useCode, type Found } from './HaveIt';
import { member, MEMBER_LIGHT } from './membership-tokens';
import { PlanFacts, Plans, type PlanId } from './Plans';

export const MEMBERSHIP_STATES = [
  { id: 'member', label: 'What you have' },
  { id: 'plus', label: 'form plus plans' },
  { id: 'unknown', label: 'Not confirmed' },
  { id: 'restore', label: 'Restore a purchase' },
  { id: 'restore-none', label: 'Nothing to restore' },
  { id: 'redeem', label: 'Use a code' },
  { id: 'active', label: 'form plus active' },
] as const;
export type MembershipState = (typeof MEMBERSHIP_STATES)[number]['id'];

type Status = 'free' | 'unknown' | 'checking' | 'active';
type Page = 'home' | 'plans' | 'restore' | 'code';

const SAYS: Record<Status, { title: string; text: string }> = {
  free: { title: `You’re using ${APP_NAME}`, text: 'Free. Your plan and history are included.' },
  active: { title: `${PLUS_NAME} is active`, text: 'You have everything below.' },
  unknown: { title: 'We couldn’t confirm your membership', text: 'Nothing new was charged. You can check again without starting another purchase.' },
  checking: { title: 'Checking your membership', text: 'This takes a moment. Nothing is being charged.' },
};
const noConnection = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;

export function Membership({ state, hidden, onClose }: {
  state: MembershipState;
  /** Another flow is showing in front of it. */
  hidden?: boolean; onClose?: () => void;
}) {
  const { gutter, compact, large, height } = useFlowEnv();
  const short = height < member.stage.short;
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<Status>(state === 'active' ? 'active' : state === 'unknown' ? 'unknown' : 'free');
  const [page, setPage] = useState<Page>(state === 'plus' ? 'plans' : state === 'restore' || state === 'restore-none' ? 'restore' : state === 'redeem' ? 'code' : 'home');
  const [plan, setPlan] = useState<PlanId | null>(null);
  const [found, setFound] = useState<Found>(state === 'restore-none' ? 'none' : 'idle');
  /** The sample code turned form plus on, and can be taken back. */
  const [sampled, setSampled] = useState(false);
  const [managing, setManaging] = useState(false);
  /** The plan the App Store would now show the price for. */
  const [asked, setAsked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; }, []);
  useEffect(() => stop, [stop]);

  const unsure = status === 'unknown' || status === 'checking';
  const screen: MembershipState = page === 'plans' ? 'plus' : page === 'code' ? 'redeem' : page === 'restore' ? (found === 'none' ? 'restore-none' : 'restore') : status === 'active' ? 'active' : unsure ? 'unknown' : 'member';
  usePreviewScreen(hidden ? null : `membership-${screen}`);

  const check = () => {
    stop();
    setStatus('checking');
    timer.current = setTimeout(() => setStatus(noConnection() ? 'unknown' : 'active'), flow.member.checkMs);
  };
  const restore = () => {
    stop();
    setFound('looking');
    timer.current = setTimeout(() => {
      if (noConnection()) { setFound('offline'); return; }
      // An unconfirmed membership settles the same way here as with “Check again”, so the two never disagree.
      const have = status === 'active' || status === 'unknown';
      if (have) setStatus('active');
      setFound(have ? 'found' : 'none');
    }, flow.member.checkMs);
  };
  const home = () => { stop(); setFound('idle'); setAsked(false); setManaging(false); setPage('home'); };
  const useSample = () => { setStatus('active'); setSampled(true); home(); };
  const undoSample = () => { setStatus('free'); setSampled(false); setManaging(false); };

  const entry = useCode({ active: status === 'active', onSample: useSample });
  const have = page === 'restore' || page === 'code';

  const back = useRef<(() => void) | undefined>(undefined);
  back.current = page === 'home' ? onClose : home;
  useEffect(() => {
    if (Platform.OS !== 'android' || hidden) return undefined;
    const pressed = BackHandler.addEventListener('hardwareBackPress', () => { back.current?.(); return !!back.current; });
    return () => pressed.remove();
  }, [hidden]);

  const fresh = useFreshPress(`${hidden}:${have ? page : `${page}:${status}`}`);
  const heading = useHeadingFocus(`${hidden}:${have ? page : `${page}:${status === 'checking' ? 'unknown' : status}`}`);
  const says = SAYS[status];
  const title = page === 'plans' ? PLUS_NAME : page === 'restore' ? 'Restore a purchase' : page === 'code' ? 'Use a code' : says.title;
  const size = compact || large ? 'sectionTitle' : 'exerciseTitle';

  return (
    <Room tone="linen" light={MEMBER_LIGHT[page === 'plans' ? plan ?? 'plus' : have ? 'have' : status === 'active' ? 'active' : status === 'checking' ? 'checking' : unsure ? 'unknown' : 'member']} testID="membership">
      <ScrollView key={page} testID="membership-scroll" style={s.fill} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.content, { paddingTop: insets.top + (short ? calm.space.near : calm.page.top) }]}>
        <View style={[s.words, short && s.wordsShort, { paddingHorizontal: gutter }]}>
          {page === 'home' ? (
            <View testID="membership-card" style={s.head}>
              <View style={[s.homeHead, unsure && s.homeHeadTall]}>
                <View style={s.grow}>
                  {short ? null : <W role="meta" shade="soft">Membership</W>}
                  <View ref={heading}><W role={unsure && short ? 'sectionTitle' : size} accessibilityRole="header" aria-level={1} aria-live="polite" testID="membership-title">{title}</W></View>
                </View>
                {onClose ? <RoundButton icon="x" label="Close membership" testID="membership-close" onPress={fresh(onClose)} /> : null}
              </View>
              <W shade="soft" testID="membership-status-line">{says.text}</W>
            </View>
          ) : (
            <View style={s.pageHead}>
              <RoundButton icon="chevron-left" label="Back" testID="membership-back" onPress={fresh(home)} />
              <View ref={heading} style={s.grow}><W role={have ? 'sectionTitle' : size} accessibilityRole="header" aria-level={1} testID="membership-title">{title}</W></View>
            </View>
          )}
          {page === 'home' && sampled ? <Undo testID="membership-sampled" text="Turned on by the sample code. Nothing was charged." onUndo={fresh(undoSample)} /> : null}
          {page === 'plans' ? <Plans plan={plan} onPlan={(next) => { setPlan(next); setAsked(false); }} /> : null}
          {page === 'restore' ? <Restore found={found} active={status === 'active'} /> : null}
          {page === 'code' ? <CodeWords /> : null}
        </View>
        {page === 'plans' ? <Floor name="plans"><PlanFacts plan={plan} /></Floor>
          : page === 'restore' ? <Floor name={found === 'found' ? 'restored' : 'restore'}><RestoreFacts found={found} /></Floor>
          : page === 'code' ? <Floor name="code"><Code entry={entry} /></Floor>
          : unsure ? (
            <Floor name="unsure">
              <View style={s.unsure} testID="membership-unknown">
                <W role="sectionTitle">Your plan, workouts and history work as usual in the meantime.</W>
                <W shade="soft" testID="membership-plans-hidden">Plans stay hidden until this is settled, so nothing can be bought twice.</W>
              </View>
            </Floor>
          ) : <Extras title={status === 'active' ? 'Included' : `What ${PLUS_NAME} adds`} onLook={() => setManaging(false)} />}
      </ScrollView>

      <On tone="deep">
          <Dock testID="membership-dock">
            {page === 'restore' ? (
              <>
                <MainButton label={found === 'found' ? 'Back to membership' : found === 'looking' ? 'Looking' : found === 'offline' ? 'Try again' : found === 'none' ? 'Check again' : 'Restore purchase'} loading={found === 'looking'}
                  icon={found === 'none' || found === 'offline' ? semanticIcon.retry : undefined}
                  testID={found === 'found' ? 'membership-restore-done' : found === 'none' ? 'membership-restore-again' : 'membership-restore'} onPress={found === 'found' ? home : fresh(restore)} />
                {found === 'found' ? null : <TextAction label="Use a code instead" disabled={found === 'looking'} testID="membership-to-code" onPress={fresh(() => { setFound('idle'); setPage('code'); })} style={s.centre} />}
              </>
            ) : page === 'code' ? (
              <>
                <MainButton label="Use this code" disabled={!entry.ready} reason={CODE_RULE} testID="membership-redeem-send" onPress={fresh(entry.use)} />
                <TextAction label="Restore a purchase instead" testID="membership-to-restore" onPress={fresh(() => setPage('restore'))} style={s.centre} />
              </>
            ) : page === 'plans' ? (
              <>
                <W role="meta" shade={asked ? 'text' : 'soft'} aria-live="polite" style={s.centred} testID="membership-subscribe-reason">
                  {asked && plan ? `Preview: nothing was bought. In the app, the App Store would now show the ${plan} price.` : 'Preview: nothing can be bought here.'}
                </W>
                <MainButton label={plan ? 'Continue to the App Store' : 'Choose a plan'} disabled={!plan} reason="Choose monthly or yearly." testID="membership-subscribe" onPress={() => setAsked(true)} />
                <TextAction label={`Stay with ${APP_NAME}`} testID="membership-stay" onPress={fresh(home)} style={s.centre} />
              </>
            ) : unsure ? (
              <>
                <MainButton label={status === 'checking' ? 'Checking' : 'Check again'} icon={semanticIcon.retry} loading={status === 'checking'} testID="membership-retry" onPress={fresh(check)} />
                <TextAction label="Restore or use a code" disabled={status === 'checking'} testID="membership-unknown-restore" onPress={fresh(() => setPage('restore'))} style={s.centre} />
              </>
            ) : status === 'active' ? (
              <>
                {managing ? <Arrive><W aria-live="polite" style={s.centred} testID="membership-managing">In the app, this opens your Apple account settings, where you can change or cancel it.</W></Arrive> : null}
                <MainButton label="Manage or cancel" testID="membership-manage" onPress={() => setManaging(true)} />
                <TextAction label="Restore or use a code" testID="membership-active-already" onPress={fresh(() => setPage('restore'))} style={s.centre} />
              </>
            ) : (
              <>
                <MainButton label="See the plans" testID="membership-see-plans" onPress={fresh(() => setPage('plans'))} />
                <TextAction label="Restore or use a code" testID="membership-already" onPress={fresh(() => setPage('restore'))} style={s.centre} />
              </>
            )}
          </Dock>
      </On>
    </Room>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  centre: { alignSelf: 'center' },
  centred: { textAlign: 'center', paddingBottom: calm.space.tight },
  /** The deep floor runs on under the actions, so the page ends where they begin. */
  content: { flexGrow: 1, gap: calm.space.base },
  words: { gap: calm.space.wide },
  wordsShort: { gap: calm.space.near },
  head: { gap: calm.page.headGap },
  homeHead: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near },
  /** Beside a title of two lines, Close stays at the top. */
  homeHeadTall: { alignItems: 'flex-start' },
  pageHead: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near, minHeight: calm.page.minHead },
  unsure: { gap: calm.space.near },
});
