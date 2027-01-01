// Community: browse your groups, find a new one, and per group choose exactly what it sees and share check-ins. The
// screen owns one group controller, matching controller, sharing consumer and safety controller per mount (each
// disposed on unmount); every request, key and retry stays in those controllers. Group pages push with the shared stack
// transition (a crossfade under Reduce Motion).
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CommunityGroup, CommunityResources } from '../api/community';
import { Txt } from '../variants/a/primitives';
import { BusyIndicator, Gutter, InlineStatus, Nav, Screen, Section, ShellStack, Subtitle, Title } from '../features/shared/ui';
import { Icon } from '../features/shared/icons';
import { L, t } from '../features/shared/tokens';
import { CheckIns } from './checkins/CheckIns';
import { createMatchingController, type MatchingController } from './matching';
import { MatchingCard } from './matching/MatchingCard';
import { ReportSheet, type ReportTarget } from './safety/ReportSheet';
import { createSharingConsumer, type SharingConsumer } from './sharing';
import { SharingPanel } from './sharing/SharingPanel';
import { CC, roleCopy } from './ui/copy';
import { newCommandKey, observe, useFirstArrival, useLastValue, useOwned, useSnapshot } from './ui/hooks';
import { BadgeRow, IconWell, LaneCard, PlaceholderCard, Pill, ScopeBadge, SectionHeading } from './ui/kit';

type GroupController = ReturnType<CommunityResources['createGroupController']>;
type SafetyController = ReturnType<CommunityResources['createSafetyController']>;

export type CommunityScreenProps = {
  /** The mounted Community resource for this account session (root's `CommunityRuntimeContext.community`). */
  community: CommunityResources;
  close: () => void;
  backLabel?: string;
  /** Idempotency key source for new commands; retries always reuse the retained key. */
  newKey?: () => string;
  testID?: string;
};

export function CommunityScreen({ community, close, backLabel = 'Settings', newKey = newCommandKey, testID = 'community' }: CommunityScreenProps) {
  const groups = useOwned(() => community.createGroupController(), [community]);
  const matching = useOwned(() => createMatchingController(community), [community]);
  const sharing = useOwned(() => createSharingConsumer(community), [community]);
  const safety = useOwned(() => community.createSafetyController(), [community]);
  if (groups === null || matching === null || sharing === null || safety === null) {
    return <EndedScreen backLabel={backLabel} close={close} testID={testID} />;
  }
  if (!groups || !matching || !sharing || !safety) {
    return (
      <Screen testID={`${testID}-mounting`} nav={<Nav back={backLabel} onBack={close} />}>
        <Gutter><Title text={CC.title} /></Gutter>
        <Section><BusyIndicator label="Loading Community" /></Section>
      </Screen>
    );
  }
  return <CommunityBody community={community} groups={groups} matching={matching} sharing={sharing} safety={safety}
    close={close} backLabel={backLabel} newKey={newKey} testID={testID} />;
}

function EndedScreen({ backLabel, close, testID }: { backLabel: string; close: () => void; testID: string }) {
  return (
    <Screen testID={`${testID}-ended`} nav={<Nav back={backLabel} onBack={close} />}>
      <Gutter><Title text={CC.title} /></Gutter>
      <Section><InlineStatus tone="info" message={CC.sessionEnded} /></Section>
    </Screen>
  );
}

function CommunityBody({ community, groups, matching, sharing, safety, close, backLabel, newKey, testID }: {
  community: CommunityResources; groups: GroupController; matching: MatchingController; sharing: SharingConsumer;
  safety: SafetyController; close: () => void; backLabel: string; newKey: () => string; testID: string;
}) {
  const snap = useSnapshot(groups);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const list = useLastValue(snap.groups.status === 'ready' || snap.groups.status === 'empty' ? snap.groups.data : null);

  useEffect(() => {
    if (snap.disposed) return;
    if (snap.groups.status === 'idle' || snap.groups.status === 'stale') observe(() => groups.loadGroups());
  }, [groups, snap.groups.status, snap.disposed]);

  if (snap.disposed) return <EndedScreen backLabel={backLabel} close={close} testID={testID} />;

  const opened = openGroupId ? list?.find((group) => group.id === openGroupId) ?? null : null;
  return (
    <View style={s.fill} testID={testID}>
      <ShellStack routeKey={openGroupId ? `group:${openGroupId}` : 'home'} depth={openGroupId ? 1 : 0}>
        {openGroupId ? (
          <GroupPage community={community} groups={groups} sharing={sharing} groupId={openGroupId} listed={opened} newKey={newKey}
            onBack={() => setOpenGroupId(null)} onReport={setReportTarget} testID={`${testID}-group`} />
        ) : (
          <Screen testID={`${testID}-home`} nav={<Nav back={backLabel} onBack={close} />}>
            <Gutter><Title text={CC.title} testID={`${testID}-title`} /><Subtitle text={CC.subtitle} /></Gutter>
            <Section>
              <LaneCard tone="tint" index={0} testID={`${testID}-privacy`}>
                <View style={s.row}>
                  <IconWell name="lock" tone="neutral" />
                  <View style={s.rowText}>
                    <Txt role="bodyStrong">{CC.privateByDefaultTitle}</Txt>
                    <Txt role="meta" tone="secondary">{CC.privateByDefault}</Txt>
                  </View>
                </View>
                <ScopeBadge scope="only_you" label="Private until you share it" />
              </LaneCard>
            </Section>
            <Section>
              <SectionHeading title={CC.groupsTitle} />
              <GroupList groups={groups} list={list} status={snap.groups.status} onOpen={setOpenGroupId} testID={`${testID}-groups`} />
            </Section>
            <Section>
              <SectionHeading title={CC.matchTitle} />
              <MatchingCard controller={matching} newKey={newKey} index={1}
                onOpenGroup={(groupId) => { observe(() => groups.loadGroups()); setOpenGroupId(groupId); }} />
            </Section>
          </Screen>
        )}
      </ShellStack>
      <ReportSheet safety={safety} target={reportTarget} newKey={newKey} onClose={() => setReportTarget(null)} testID={`${testID}-report`} />
    </View>
  );
}

function GroupList({ groups, list, status, onOpen, testID }: {
  groups: GroupController; list: readonly CommunityGroup[] | null; status: string; onOpen: (groupId: string) => void; testID: string;
}) {
  const play = useFirstArrival(!!list);
  if (!list) {
    if (status === 'error') return <InlineStatus tone="error" message={CC.groupsError} testID={`${testID}-error`} onRetry={() => groups.loadGroups()} />;
    return <View style={s.list}><PlaceholderCard lines={1} testID={`${testID}-placeholder`} /><PlaceholderCard lines={1} /></View>;
  }
  if (!list.length) return <Txt role="body" tone="secondary" testID={`${testID}-empty`}>{CC.groupsEmpty}</Txt>;
  return (
    <View style={s.list} accessibilityRole="list">
      {list.map((group, index) => (
        <LaneCard key={group.id} index={index} play={play} testID={`${testID}-${group.id}`} onPress={() => onOpen(group.id)}
          accessibilityLabel={`${group.name}, ${roleCopy[group.role]}`} accessibilityHint={CC.groupHint}>
          <View style={s.row}>
            <IconWell name="users-round" />
            <View style={s.rowText}>
              <Txt role="bodyStrong" numberOfLines={2}>{group.name}</Txt>
              <Pill tone={group.role === 'member' ? 'neutral' : 'action'} label={roleCopy[group.role]} />
            </View>
            <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} />
          </View>
        </LaneCard>
      ))}
    </View>
  );
}

function GroupPage({ community, groups, sharing, groupId, listed, newKey, onBack, onReport, testID }: {
  community: CommunityResources; groups: GroupController; sharing: SharingConsumer; groupId: string; listed: CommunityGroup | null;
  newKey: () => string; onBack: () => void; onReport: (target: ReportTarget) => void; testID: string;
}) {
  const snap = useSnapshot(groups);
  const posts = useOwned(() => community.createPostsController(groupId), [community, groupId]);
  const detail = snap.detail.groupId === groupId && snap.detail.status === 'ready' ? snap.detail.data : null;
  const detailStatus = snap.detail.groupId === groupId ? snap.detail.status : 'idle';

  useEffect(() => {
    if (snap.disposed) return;
    if (detailStatus === 'idle' || detailStatus === 'stale') observe(() => groups.loadDetail(groupId));
  }, [groups, groupId, detailStatus, snap.disposed]);

  const name = detail?.name ?? listed?.name ?? CC.title;
  const own = detail?.members.find((member) => member.memberId === detail.memberId) ?? null;
  const role = detail?.role ?? listed?.role ?? null;
  return (
    <Screen testID={testID} nav={<Nav back={CC.back} onBack={onBack} />}>
      <Gutter>
        <Title text={name} testID={`${testID}-title`} />
        <BadgeRow style={s.meta} testID={`${testID}-meta`}>
          {role ? <Pill tone={role === 'member' ? 'neutral' : 'action'} label={roleCopy[role]} /> : null}
          {detail ? <Pill tone="info" icon="users-round" label={CC.memberCount(detail.members.length)} /> : null}
          {own ? <Pill tone="neutral" icon="user-round" label={CC.youAppearAs(own.alias)} /> : null}
        </BadgeRow>
        {detailStatus === 'error' ? (
          <InlineStatus tone="error" message="Couldn’t load this group." testID={`${testID}-error`} onRetry={() => groups.loadDetail(groupId)} />
        ) : null}
      </Gutter>
      <Section>
        <SectionHeading title={CC.sharingTitle} detail={CC.sharingDetail} />
        <SharingPanel consumer={sharing} groupId={groupId} groupName={name} newKey={newKey} testID={`${testID}-sharing`} />
      </Section>
      <Section>
        {posts ? (
          <CheckIns posts={posts} groupName={name} ownMemberId={detail?.memberId ?? listed?.memberId ?? null} ownAlias={own?.alias ?? null}
            newKey={newKey} index={1} testID={`${testID}-checkins`}
            onReport={(post) => onReport({ groupId, postId: post.id, label: post.alias ?? 'Group member' })} />
        ) : posts === null ? <InlineStatus tone="info" message={CC.sessionEnded} /> : <BusyIndicator label="Loading check-ins" />}
      </Section>
    </Screen>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  list: { gap: t.space.s12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  rowText: { flex: 1, minWidth: t.space.s0, gap: t.space.s4 },
  meta: { marginTop: t.space.s12 },
});
