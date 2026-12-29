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
import { Code, Restore, type Found } from './HaveIt';
import { member, MEMBER_LIGHT } from './membership-tokens';
import { PlanFacts, Plans, type PlanId } from './Plans';

export const MEMBERSHIP_STATES = [
  { id: 'member', label: 'What you have' },
  { id: 'plus', label: 'form plus plans' },
  { id: 'unknown', label: 'Not confirmed' },
  { id: 'restore-none', label: 'Nothing to restore' },
  { id: 'redeem', label: 'Use a code' },
  { id: 'active', label: 'form plus active' },
] as const;
export type MembershipState = (typeof MEMBERSHIP_STATES)[number]['id'];

type Status = 'free' | 'unknown' | 'checking' | 'active';
type Page = 'home' | 'plans' | 'have';

const SAYS: Record<Status, { title: string; text: string }> = {
  free: { title: `You’re using ${APP_NAME}`, text: 'Free. Your plan and history are included.' },
  active: { title: `${PLUS_NAME} is active`, text: 'You have everything below.' },
  unknown: { title: 'We couldn’t confirm your membership', text: 'Nothing new was charged. You can check again without starting another purchase.' },
  checking: { title: 'Checking your membership', text: 'This takes a moment. Nothing is being charged.' },
};
const noConnection = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;

export function Membership({ state }: { state: MembershipState }) {
  const { gutter, compact, large, height } = useFlowEnv();
  const short = height < member.stage.short;
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<Status>(state === 'active' ? 'active' : state === 'unknown' ? 'unknown' : 'free');
  const [page, setPage] = useState<Page>(state === 'plus' ? 'plans' : state === 'restore-none' || state === 'redeem' ? 'have' : 'home');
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
  const screen: MembershipState = page === 'plans' ? 'plus' : page === 'have' ? (found === 'none' ? 'restore-none' : 'redeem') : status === 'active' ? 'active' : unsure ? 'unknown' : 'member';
  usePreviewScreen(`membership-${screen}`);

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

  useEffect(() => {
    if (Platform.OS !== 'android' || page === 'home') return undefined;
    const pressed = BackHandler.addEventListener('hardwareBackPress', () => { setFound('idle'); setPage('home'); return true; });
    return () => pressed.remove();
  }, [page]);

  const fresh = useFreshPress(page === 'have' ? page : `${page}:${status}`);
  const heading = useHeadingFocus(page === 'have' ? page : `${page}:${status === 'checking' ? 'unknown' : status}`);
  const says = SAYS[status];
  const title = page === 'plans' ? PLUS_NAME : page === 'have' ? ('Restore or use a code') : says.title;
  const size = compact || large ? 'sectionTitle' : 'exerciseTitle';

  return (
    <Room tone="linen" light={MEMBER_LIGHT[page === 'plans' ? plan ?? 'plus' : page === 'have' ? 'have' : status === 'active' ? 'active' : status === 'checking' ? 'checking' : unsure ? 'unknown' : 'member']} testID="membership">
      <ScrollView key={page} testID="membership-scroll" style={s.fill} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.content, { paddingTop: insets.top + (short ? calm.space.near : calm.page.top) }]}>
        <View style={[s.words, page === 'home' && unsure && s.wordsAlone, short && s.wordsShort, { paddingHorizontal: gutter }]}>
          {page === 'home' ? (
            <View testID="membership-card" style={s.head}>
              {short ? null : <W role="meta" shade="soft">Membership</W>}
              <View ref={heading}><W role={unsure && !compact && !large ? 'pageTitle' : size} accessibilityRole="header" aria-level={1} aria-live="polite" testID="membership-title">{title}</W></View>
              <W shade="soft" testID="membership-status-line">{says.text}</W>
            </View>
          ) : (
            <View style={s.pageHead}>
              <RoundButton icon="chevron-left" label="Back" testID="membership-back" onPress={fresh(home)} />
              <View ref={heading} style={s.grow}><W role={page === 'have' ? 'sectionTitle' : size} accessibilityRole="header" aria-level={1} testID="membership-title">{title}</W></View>
            </View>
          )}
          {page === 'home' && sampled ? <Undo testID="membership-sampled" text="Turned on by the sample code. Nothing was charged." onUndo={fresh(undoSample)} /> : null}
          {page === 'plans' ? <Plans plan={plan} onPlan={(next) => { setPlan(next); setAsked(false); }} /> : null}
          {page === 'have' ? <Restore found={found} active={status === 'active'} onRestore={restore} onHome={fresh(home)} /> : null}
        </View>
        {page === 'plans' ? <Floor name="plans"><PlanFacts plan={plan} /></Floor>
          : page === 'have' ? <Floor name="have"><Code active={status === 'active'} onSample={fresh(useSample)} /></Floor>
          : unsure ? (
            <Floor name="unsure" low>
              <View style={s.unsure} testID="membership-unknown">
                <W>Your plan, workouts and history work as usual in the meantime.</W>
                <W shade="soft" testID="membership-plans-hidden">Plans stay hidden until this is settled, so nothing can be bought twice.</W>
              </View>
            </Floor>
          ) : <Extras title={status === 'active' ? 'Included' : `What ${PLUS_NAME} adds`} onLook={() => setManaging(false)} />}
      </ScrollView>

      {page === 'have' ? null : (
        <On tone="deep">
          <Dock testID="membership-dock">
            {page === 'plans' ? (
              <>
                <W role={asked ? 'body' : 'meta'} shade={asked ? 'text' : 'soft'} aria-live="polite" style={s.centred} testID="membership-subscribe-reason">
                  {asked && plan ? `In the app, the App Store now shows the price of the ${plan} plan and asks you to confirm. This is a preview, so nothing was bought.` : 'Preview: nothing can be bought here.'}
                </W>
                <MainButton label={plan ? 'Continue to the App Store' : 'Choose a plan'} disabled={!plan} reason="Choose monthly or yearly." testID="membership-subscribe" onPress={() => setAsked(true)} />
                <TextAction label={`Stay with ${APP_NAME}`} testID="membership-stay" onPress={fresh(home)} style={s.centre} />
              </>
            ) : unsure ? (
              <>
                <MainButton label={status === 'checking' ? 'Checking' : 'Check again'} icon={semanticIcon.retry} loading={status === 'checking'} testID="membership-retry" onPress={fresh(check)} />
                <TextAction label="Restore or use a code" disabled={status === 'checking'} testID="membership-unknown-restore" onPress={fresh(() => setPage('have'))} style={s.centre} />
              </>
            ) : status === 'active' ? (
              <>
                {managing ? <Arrive><W aria-live="polite" style={s.centred} testID="membership-managing">In the app, this opens your Apple account settings, where you can change or cancel it.</W></Arrive> : null}
                <MainButton label="Manage or cancel" testID="membership-manage" onPress={() => setManaging(true)} />
                <TextAction label="Restore or use a code" testID="membership-active-already" onPress={fresh(() => setPage('have'))} style={s.centre} />
              </>
            ) : (
              <>
                <MainButton label="See the plans" testID="membership-see-plans" onPress={fresh(() => setPage('plans'))} />
                <TextAction label="Restore or use a code" testID="membership-already" onPress={fresh(() => setPage('have'))} style={s.centre} />
              </>
            )}
          </Dock>
        </On>
      )}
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
  /** With little to say, the words stand in the middle of the light instead of at the top of an empty page. */
  wordsAlone: { flexGrow: 1, justifyContent: 'center' },
  wordsShort: { gap: calm.space.near },
  head: { gap: calm.page.headGap },
  pageHead: { flexDirection: 'row', alignItems: 'center', gap: calm.space.near, minHeight: calm.page.minHead },
  unsure: { gap: calm.space.near },
});
