import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { commandKey } from '../../../api/client';
import { ApiError } from '../../../api/transport';
import type { CommunityRuntimeContext } from '../../../FormRuntime';
import type { Direction } from '../../contract';
import { Back, Type } from '../../kit';
import { Admission, Directory, Matching } from './Admission';
import { Group } from './Group';
import { Report, Safety } from './Safety';
import { bind, CommunityContext, failure, home, loadRoom, room, type Change, type Result, type Route, type Session } from './session';
import { Heading, Panel, Read, s, Submit } from './ui';

type Props = { design: Direction; ctx: CommunityRuntimeContext };
type Operation = { label: string; retry?: () => void; unknown?: boolean };

export function LiveGroups({ design, ctx }: Props) {
  if (!ctx.isCurrentSession()) return null;
  return <Binding key={JSON.stringify([ctx.account.accountId, ctx.sessionGeneration])} design={design} ctx={ctx} />;
}

function Binding({ design, ctx }: Props) {
  const [session, setSession] = useState<Session | null>();
  useEffect(() => {
    if (!ctx.isCurrentSession()) return;
    let next: Session;
    try { next = bind(ctx); } catch { setSession(null); return; }
    const watch = next.groups.subscribe(() => {
      if (next.groups.getSnapshot().disposed) setSession(null);
    });
    setSession(next);
    return () => { watch.remove(); next.dispose(); };
  }, [ctx.community]);
  const { theme } = design;
  return <SafeAreaView testID="live-groups" style={[s.fill, { backgroundColor: theme.paper }]}>
    {session && session.api === ctx.community && session.current()
      ? <Community design={design} session={session} close={ctx.close} />
      : <View style={{ padding: v3.space.s20 }}>
          <Back theme={theme} onPress={ctx.close} />
          <Type theme={theme}>{session === null ? 'Community is unavailable. Return to your account and try again.' : 'Opening Community…'}</Type>
        </View>}
  </SafeAreaView>;
}

function previous(route: Route): Route | undefined {
  if (route.page === 'home') return undefined;
  if (!('group' in route) || route.page === 'activity') return home;
  if (route.page === 'profile' || route.page === 'sharing' || route.page === 'votes' || route.page === 'invitations')
    return room(route.group, 'manage');
  return room(route.group);
}

function Community({ design, session, close }: { design: Direction; session: Session; close(): void }) {
  const { theme } = design;
  const { width, fontScale } = useWindowDimensions();
  const paddingHorizontal = width < 365 || fontScale > 1.3 ? 16 : theme.id === 'pace' ? 20 : 24;
  const [view, setView] = useState<Result & { revision: number }>({ route: home, revision: 0 });
  const [operation, setOperation] = useState<Operation>();
  const lock = useRef(false);
  const current = useRef(view);
  const { route, notice } = view;
  function show(next: Result) {
    if (route.page === 'join') session.clearInvitation();
    current.current = { ...next, revision: view.revision + 1 };
    setOperation(undefined);
    lock.current = false;
    setView(current.current);
  }
  const available = () => session.current() && current.current === view && !lock.current;
  function go(next: Route) { if (available()) show({ route: next }); }
  function lostAccess(error: unknown) {
    if (!('group' in route) || !available() || !(error instanceof ApiError)) return false;
    if (error.status !== 403 && error.code !== 'community_not_found' && error.code !== 'community_membership_changed') return false;
    session.sharing.invalidateGroup(route.group.id);
    show({ route: home, notice: failure(error, 'Couldn’t confirm this membership.') });
    return true;
  }
  function change<T>({ label, send, finish, retry }: Change<T>) {
    if (!available()) return;
    let key: string;
    try { key = commandKey(); } catch {
      show({ route, notice: 'Couldn’t prepare this change. Please try again.' });
      return;
    }
    lock.current = true;
    async function run(replay: boolean) {
      if (!session.current() || current.current !== view) return;
      setOperation({ label });
      let value: T;
      try {
        value = replay ? (await (retry ? retry(key) : session.api.retry(key))) as T : await send(key);
      } catch (error) {
        if (!session.current()) return;
        const intent = session.api.inspectIntent(key);
        if (intent?.state === 'unknown' || error instanceof ApiError && (error.effectUnknown || error.originalEffectUnknown)) {
          let used = false;
          setOperation({ label, unknown: true, retry: intent?.state === 'unknown' ? () => {
            if (used) return;
            used = true;
            void run(true);
          } : undefined });
        } else {
          const lost = error instanceof ApiError && (error.status === 403 || error.code === 'community_membership_changed');
          const target = 'issued' in route ? room(route.group, route.page) : route;
          show({ route: lost ? home : target, notice: failure(error, 'Couldn’t save this change. Review your choices and try again.') });
        }
        return;
      }
      if (session.current()) show(finish(value));
    }
    void run(false);
  }
  const back = previous(route);
  const exit = () => { if (session.current()) close(); };
  return <CommunityContext.Provider value={{ design, session, go, change, lostAccess }}>
    <View style={{ paddingHorizontal, paddingVertical: v3.space.s4 }}>
      <Back theme={theme} label={operation ? 'Close Community' : back?.page === 'home' ? 'Groups' : 'Back'}
        onPress={back && !operation ? () => go(back) : exit} />
    </View>
    <ScrollView key={operation ? 'operation' : view.revision} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ gap: v3.space.s20, paddingHorizontal, paddingTop: v3.space.s6, paddingBottom: v3.space.s48 }}>
      {operation ? <>
        <Heading title={operation.label} detail={operation.unknown
          ? 'Form couldn’t confirm the outcome. Closing ends this retry. Check your account before starting another change.'
          : 'Waiting for confirmation…'} />
        {operation.retry && <Submit label="Retry this exact change" onPress={operation.retry} />}
      </> : <>
        {notice && <Panel><View accessibilityLiveRegion="polite"><Type theme={theme}>{notice}</Type></View></Panel>}
        <Screen route={route} session={session} />
      </>}
    </ScrollView>
  </CommunityContext.Provider>;
}

function Screen({ route, session }: { route: Route; session: Session }) {
  switch (route.page) {
    case 'home': return <Directory />;
    case 'join': case 'create': return <Admission joining={route.page === 'join'} />;
    case 'matching': return <Matching />;
    case 'safety': return <Safety />;
    case 'report': return <Report reference={route.reference} />;
    default: return 'group' in route ? <Read name="group" load={() => loadRoom(session, route.group)}>
      {group => <Group group={group} route={route} />}
    </Read> : null;
  }
}
