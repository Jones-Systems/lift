// Group check-ins: a composer that names its audience before anything is shared, and a feed of check-in cards that
// arrive with the shared stagger. Each card carries its audience badge and, for other members' posts, a quiet Report
// action. The posts controller retains the create command, so an unconfirmed share retries that exact post.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CommunityPost, CommunityPostsController } from '../../api/community';
import { Txt } from '../../variants/a/primitives';
import { ChoiceRow, Choices, Highlight, InlineStatus, PrimaryAction } from '../../features/shared/ui';
import { haptic } from '../../features/shared/motion';
import { L, t } from '../../features/shared/tokens';
import { CC, checkInCopy, communityErrorCopy, isUncertain, shortDate } from '../ui/copy';
import { observe, useFirstArrival, useLastValue, useSnapshot } from '../ui/hooks';
import { BadgeRow, LaneCard, PlaceholderCard, Pill, QuietAction, ScopeBadge, SectionHeading } from '../ui/kit';

type Template = keyof typeof checkInCopy;

export function CheckIns({ posts, groupName, ownMemberId, ownAlias, newKey, onReport, index = 0, testID = 'community-checkins' }: {
  posts: CommunityPostsController;
  groupName: string;
  ownMemberId: string | null;
  ownAlias: string | null;
  newKey: () => string;
  onReport: (post: CommunityPost) => void;
  index?: number;
  testID?: string;
}) {
  const snap = useSnapshot(posts);
  const { page, command } = snap;
  const pending = command.status === 'pending';
  const data = useLastValue(page.status === 'ready' || page.status === 'empty' ? page.data : null);
  const play = useFirstArrival(!!data);

  useEffect(() => {
    if (snap.disposed || pending) return;
    if (page.status === 'idle' || page.status === 'stale') observe(() => posts.loadPage());
  }, [posts, page.status, pending, snap.disposed]);

  return (
    <View testID={testID} style={s.section}>
      <SectionHeading title={CC.checkInsTitle} detail={CC.checkInsDetail} />
      <Composer posts={posts} command={command} groupName={groupName} ownAlias={ownAlias} newKey={newKey} index={index} testID={`${testID}-composer`} />
      {!data ? (
        page.status === 'error'
          ? <InlineStatus tone="error" message={CC.checkInsError} testID={`${testID}-error`} onRetry={() => posts.loadPage()} />
          : <View style={s.list}><PlaceholderCard testID={`${testID}-placeholder`} /><PlaceholderCard /></View>
      ) : data.posts.length === 0 ? (
        <Txt role="body" tone="secondary" testID={`${testID}-empty`}>{CC.checkInsEmpty}</Txt>
      ) : (
        <View style={s.list} accessibilityRole="list">
          {data.posts.map((post, row) => (
            <CheckInCard key={post.id} post={post} index={row} play={play} groupName={groupName}
              own={!!ownMemberId && post.memberId === ownMemberId} onReport={() => onReport(post)} testID={`${testID}-post-${post.id}`} />
          ))}
        </View>
      )}
    </View>
  );
}

function Composer({ posts, command, groupName, ownAlias, newKey, index, testID }: {
  posts: CommunityPostsController;
  command: ReturnType<CommunityPostsController['getSnapshot']>['command'];
  groupName: string;
  ownAlias: string | null;
  newKey: () => string;
  index: number;
  testID: string;
}) {
  const [template, setTemplate] = useState<Template>('checking_in');
  const create = command.kind === 'create' ? command : null;
  const pending = create?.status === 'pending';
  const uncertain = create?.status === 'error' && (create.intent?.state === 'unknown' || isUncertain(create.error));
  const shared = create?.status === 'confirmed' && create.result?.kind === 'create' ? create.result.value : null;

  // One success haptic per confirmed share, from the outcome (the press itself stays silent).
  const celebrated = useRef<string | null>(null);
  useEffect(() => {
    if (!shared || !create?.key || celebrated.current === create.key) return;
    celebrated.current = create.key;
    haptic('success');
  }, [shared, create?.key]);

  const share = () => {
    if (pending || uncertain) return;
    observe(posts.createPost({ kind: 'check_in', template, policyVersion: 'community-v1', audiencePreviewAccepted: true }, newKey()));
  };
  const retry = () => (create?.key ? posts.retry(create.key) : undefined);

  return (
    <LaneCard testID={testID} index={index} tone="tint">
      <Txt role="bodyStrong" accessibilityRole="header">{CC.checkInShare}</Txt>
      <Choices>
        {(Object.keys(checkInCopy) as Template[]).map((value) => (
          <ChoiceRow key={value} testID={`${testID}-${value}`} title={checkInCopy[value].label} detail={checkInCopy[value].detail}
            selected={template === value} disabled={pending || uncertain} onPress={() => setTemplate(value)} />
        ))}
      </Choices>
      <BadgeRow testID={`${testID}-audience`}>
        <ScopeBadge scope="group" label={CC.checkInAudience(groupName)} />
        {ownAlias ? <Pill tone="neutral" icon="user-round" label={CC.checkInAs(ownAlias)} /> : null}
      </BadgeRow>
      {uncertain ? (
        <InlineStatus tone="warning" message={CC.unknownPost} testID={`${testID}-unknown`} onRetry={retry} />
      ) : create?.status === 'error' ? (
        <InlineStatus tone="error" message={communityErrorCopy(create.error)} testID={`${testID}-error`} />
      ) : null}
      {shared ? (
        <Highlight trigger={create?.key} tone="success" style={s.shared}>
          <Txt role="meta" tone="success" testID={`${testID}-shared`}>{shared.state === 'pending' ? CC.checkInPending : CC.checkInShared}</Txt>
        </Highlight>
      ) : null}
      {uncertain ? null : (
        <PrimaryAction label={CC.checkInShare} captureId={`${testID}-share`} loading={pending} onPress={share} />
      )}
    </LaneCard>
  );
}

function CheckInCard({ post, index, play, groupName, own, onReport, testID }: {
  post: CommunityPost; index: number; play: boolean; groupName: string; own: boolean; onReport: () => void; testID: string;
}) {
  const name = own ? CC.you : post.alias ?? 'Group member';
  const body = post.kind === 'check_in' && post.template ? checkInCopy[post.template].label : post.text ?? '';
  const state = post.state === 'pending' ? { label: CC.postPending, tone: 'warning' as const, icon: 'clock' as const }
    : post.state === 'hidden' ? { label: CC.postHidden, tone: 'neutral' as const, icon: 'eye-off' as const }
    : post.state === 'rejected' ? { label: CC.postRejected, tone: 'error' as const, icon: 'ban' as const } : null;
  return (
    <LaneCard testID={testID} index={index} play={play}>
      <View style={s.head} accessible accessibilityLabel={`${name}, ${shortDate(post.createdAt)}: ${body}`}>
        <View style={s.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Txt role="bodyStrong">{name.slice(0, 1).toUpperCase()}</Txt>
        </View>
        <View style={s.headText}>
          <Txt role="bodyStrong">{name}</Txt>
          <Txt role="caption" tone="secondary">{shortDate(post.createdAt)}</Txt>
        </View>
      </View>
      <Txt role="body">{body}</Txt>
      <View style={s.foot}>
        <BadgeRow style={s.badges}>
          <ScopeBadge scope="group" label={groupName} />
          {state ? <Pill tone={state.tone} icon={state.icon} label={state.label} testID={`${testID}-state`} /> : null}
        </BadgeRow>
        {!own && post.state === 'published' ? (
          <QuietAction label={CC.report} icon="flag" tone="ink" testID={`${testID}-report`}
            accessibilityLabel={`Report ${name}’s check-in`} onPress={onReport} />
        ) : null}
      </View>
    </LaneCard>
  );
}

const s = StyleSheet.create({
  section: { gap: t.space.s16 },
  list: { gap: t.space.s12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  headText: { flex: 1, minWidth: t.space.s0 },
  avatar: {
    width: L.frame.minimumTarget, height: L.frame.minimumTarget, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    alignItems: 'center', justifyContent: 'center',
  },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: t.space.s8 },
  badges: { flexShrink: 1 },
  shared: { borderRadius: t.radius.small, paddingVertical: t.space.s4 },
});
