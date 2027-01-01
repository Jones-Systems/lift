// Feature requests board. Browse published requests by status (the filter capsule glides; the list fades up and its cards
// stagger in), open one to read it and add or remove support with the tactile toggle, report it privately, or suggest a
// new one. The FeatureBoardController owns every request, key and retry: an unconfirmed vote, report or submission is
// retried with its original key and payload, and the view only reflects the controller's snapshot.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FeatureDetail, FeaturePage, FeatureSubmissionInput, FeatureView } from '../../api/featureBoard';
import { Txt } from '../../variants/a/primitives';
import { tabular } from '../../variants/a/theme';
import { shortDate } from '../../community/ui/copy';
import { newCommandKey, observe, useLastValue, useOwned, useSnapshot } from '../../community/ui/hooks';
import { BadgeRow, LaneCard, PlaceholderCard, Pill, QuietAction, ScopeBadge } from '../../community/ui/kit';
import { Icon } from '../shared/icons';
import {
  BusyIndicator, ChoiceRow, Choices, Gutter, InlineStatus, Nav, PrimaryAction, Screen, Section, Segmented, Sheet, Subtitle, TabTransition, Title,
} from '../shared/ui';
import { actionText, L, t } from '../shared/tokens';
import {
  FeatureBoardController, type BoardBrowseQuery, type BoardReportReason, type FeatureBoardControllerOptions, type FeatureBoardSnapshot,
} from './controller';
import {
  boardErrorCopy, categoryCopy, FB, filterCopy, reportReasonCopy, sortCopy, statusCopy, visibilityCopy, type BoardFilter, type BoardSort,
} from './copy';
import { FilterBar } from './FilterBar';
import { SubmitRequestSheet } from './SubmitRequestSheet';
import { VoteToggle } from './VoteToggle';

export type FeatureBoardScreenProps = {
  controller: FeatureBoardController;
  close: () => void;
  backLabel?: string;
  testID?: string;
};

/** Root seam: `renderFeatureRequests={(ctx) => <FeatureRequestsRoute {...ctx} />}`. One controller per mounted session. */
export function FeatureRequestsRoute({ board, sessionGeneration, isCurrentSession, close, backLabel, keyFactory = newCommandKey }: {
  board: FeatureBoardControllerOptions['resources'];
  sessionGeneration: string;
  isCurrentSession: () => boolean;
  close: () => void;
  backLabel?: string;
  keyFactory?: () => string;
}) {
  const controller = useOwned(() => new FeatureBoardController({ resources: board, sessionGeneration, isCurrentSession, keyFactory }),
    [board, sessionGeneration]);
  if (!controller) {
    return (
      <Screen testID="board-mounting" nav={<Nav back={backLabel ?? FB.close} onBack={close} />}>
        <Gutter><Title text={FB.title} /></Gutter>
        <Section>{controller === null ? <InlineStatus tone="info" message={FB.sessionEnded} /> : <BusyIndicator label={FB.loading} />}</Section>
      </Screen>
    );
  }
  return <FeatureBoardScreen controller={controller} close={close} backLabel={backLabel} />;
}

const busy = (status: string) => status === 'pending' || status === 'unknown';

export function FeatureBoardScreen({ controller, close, backLabel = FB.close, testID = 'board' }: FeatureBoardScreenProps) {
  const snap = useSnapshot(controller);
  const [filter, setFilter] = useState<BoardFilter>('all');
  const [sort, setSort] = useState<BoardSort>('most_supported');
  const [openId, setOpenId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const queryKey = `${filter}|${sort}`;
  const query = useMemo<BoardBrowseQuery>(() => ({ ...(filter === 'all' ? {} : { status: filter }), sort }), [filter, sort]);
  const requested = useRef<string | null>(null);
  const ended = snap.phase === 'ended';

  // Browse on first mount, on every filter or sort change, and again after a change made the page stale.
  useEffect(() => {
    if (ended) return;
    if (requested.current !== queryKey || snap.browse.status === 'idle' || snap.browse.status === 'stale') {
      requested.current = queryKey;
      observe(() => controller.browse(query));
    }
  }, [controller, query, queryKey, snap.browse.status, ended]);

  // The last page stays on screen through a same-query refresh; a different query shows calm placeholders instead.
  const shown = useRef<{ key: string; page: FeaturePage } | null>(null);
  if (snap.browse.status === 'ready' && requested.current) shown.current = { key: requested.current, page: snap.browse.value };
  const page = shown.current && shown.current.key === queryKey ? shown.current.page : null;
  const played = useRef<string | null>(null);
  const play = !!page && played.current !== queryKey;
  useEffect(() => { if (page) played.current = queryKey; }, [page, queryKey]);

  const voteUnknown = snap.vote.status === 'unknown';
  if (ended) {
    return (
      <Screen testID={`${testID}-ended`} nav={<Nav back={backLabel} onBack={close} />}>
        <Gutter><Title text={FB.title} /></Gutter>
        <Section><InlineStatus tone="info" message={FB.sessionEnded} testID={`${testID}-ended-status`} /></Section>
      </Screen>
    );
  }

  return (
    <Screen testID={testID} nav={<Nav back={backLabel} onBack={close} />}
      footer={<PrimaryAction label={FB.suggest} captureId={`${testID}-suggest`} onPress={() => setComposing(true)} />}>
      <Gutter><Title text={FB.title} testID={`${testID}-title`} /><Subtitle text={FB.subtitle} /></Gutter>
      <View style={s.filters}>
        <FilterBar items={filterCopy} selected={filter} onSelect={setFilter} accessibilityLabel="Filter by status" testID={`${testID}-filter`} />
        <Gutter><Segmented items={sortCopy} selected={sort} onSelect={setSort} testID={`${testID}-sort`} /></Gutter>
      </View>

      {snap.submitted ? (
        <Section>
          <LaneCard tone="success" testID={`${testID}-submitted`}>
            <Txt role="caption" tone="success">{FB.yourRequest}</Txt>
            <Txt role="bodyStrong">{snap.submitted.title}</Txt>
            <BadgeRow>
              <Pill {...visibilityCopy[snap.submitted.visibility]} />
              <ScopeBadge scope={snap.submitted.visibility === 'published' ? 'members' : 'only_you'} />
            </BadgeRow>
          </LaneCard>
        </Section>
      ) : null}

      {voteUnknown && !openId ? (
        <Section>
          <InlineStatus tone="warning" message={FB.voteUnknown} testID={`${testID}-vote-unknown`} onRetry={() => controller.retryUncertainVote()} />
        </Section>
      ) : null}

      <Section>
        <TabTransition activeKey={queryKey} testID={`${testID}-list`}>
          {page ? (
            page.features.length ? (
              <View style={s.list} accessibilityRole="list">
                {page.features.map((feature, index) => (
                  <RequestCard key={`${queryKey}:${feature.id}`} feature={feature} index={index} play={play}
                    onOpen={() => { setOpenId(feature.id); observe(() => controller.openDetail(feature.id)); }} testID={`${testID}-card-${feature.id}`} />
                ))}
              </View>
            ) : (
              <Txt role="body" tone="secondary" testID={`${testID}-empty`}>{filter === 'all' ? FB.emptyAll : FB.empty}</Txt>
            )
          ) : snap.browse.status === 'unavailable' ? (
            <InlineStatus tone="error" message={FB.browseError} testID={`${testID}-error`} onRetry={() => controller.browse(query)} />
          ) : (
            <View style={s.list} accessibilityLabel={FB.loading}>
              <PlaceholderCard testID={`${testID}-placeholder`} /><PlaceholderCard /><PlaceholderCard />
            </View>
          )}
        </TabTransition>
      </Section>

      <RequestSheet controller={controller} snap={snap} openId={openId} onClose={() => setOpenId(null)} testID={`${testID}-detail`} />
      <SubmitRequestSheet visible={composing} snapshot={snap} onClose={() => setComposing(false)} testID={`${testID}-submit`}
        onSubmit={(input: FeatureSubmissionInput) => observe(controller.submitRequest(input))}
        onRetry={() => controller.retryUncertainSubmission()} />
    </Screen>
  );
}

function RequestCard({ feature, index, play, onOpen, testID }: {
  feature: FeatureView; index: number; play: boolean; onOpen: () => void; testID: string;
}) {
  const status = statusCopy[feature.status];
  return (
    <LaneCard index={index} play={play} onPress={onOpen} testID={testID}
      accessibilityLabel={`${feature.title}. ${status.label}. ${FB.supporters(feature.voteCount)}${feature.supported ? ', including you' : ''}`}
      accessibilityHint="Opens the request">
      <View style={s.cardHead}>
        <Pill tone={status.tone} icon={status.icon} label={status.label} testID={`${testID}-status`} />
        <Txt role="caption" tone="secondary">{categoryCopy[feature.category]}</Txt>
      </View>
      <Txt role="bodyStrong" numberOfLines={2}>{feature.title}</Txt>
      <Txt role="meta" tone="secondary" numberOfLines={2}>{feature.description}</Txt>
      <View style={s.cardFoot}>
        <View style={s.count} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name="chevrons-up" size="inline" color={feature.supported ? actionText : t.color.secondary} />
          <Txt role="bodyStrong" tone={feature.supported ? 'action' : 'secondary'} style={tabular} testID={`${testID}-count`}>{String(feature.voteCount)}</Txt>
        </View>
        {feature.supported ? <Pill tone="action" icon="check" label={FB.supported} /> : null}
      </View>
    </LaneCard>
  );
}

function RequestSheet({ controller, snap, openId, onClose, testID }: {
  controller: FeatureBoardController; snap: FeatureBoardSnapshot; openId: string | null; onClose: () => void; testID: string;
}) {
  const ready = snap.detail.status === 'ready' ? snap.detail.value : null;
  const matches = (detail: FeatureDetail | null) => !!detail && !!openId && (detail.requestedId === openId || detail.canonicalId === openId);
  const kept = useLastValue(matches(ready) ? ready : null);
  const detail = matches(kept) ? kept : null;
  const [intent, setIntent] = useState<boolean | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<BoardReportReason | null>(null);
  useEffect(() => { setIntent(null); setReporting(false); setReason(null); }, [openId]);

  const vote = snap.vote.status;
  const otherBusy = busy(snap.submission.status) || busy(snap.report.status) || busy(snap.withdrawal.status) || busy(snap.correction.status);
  const feature = detail?.feature ?? null;
  // Optimistic only while the controller holds this exact change (sending, or unconfirmed and awaiting the same-key
  // retry). Once it settles the controller has already reloaded the request, so the server's values replace it in place.
  const supported = intent ?? feature?.supported ?? false;
  const count = feature ? feature.voteCount + (intent !== null && intent !== feature.supported ? (intent ? 1 : -1) : 0) : 0;
  const settle = () => { if (controller.getSnapshot().vote.status !== 'unknown') setIntent(null); };
  const toggle = (next: boolean) => {
    if (vote === 'pending' || vote === 'unknown' || otherBusy || snap.detail.status !== 'ready') return;
    setIntent(next);
    controller.setSupport(next).then(settle, settle);
  };
  const retryVote = () => controller.retryUncertainVote().then(settle, settle);

  const reportReceipt = snap.reportReceipt && detail && snap.reportReceipt.featureId === detail.requestedId ? snap.reportReceipt : null;
  const sendReport = () => { if (reason && !busy(snap.report.status)) observe(controller.reportFeature(reason)); };
  const status = feature ? statusCopy[feature.status] : null;

  return (
    <Sheet visible={!!openId} title={feature?.title ?? FB.title} onClose={onClose} large testID={testID} closeTestID={`${testID}-close`}>
      {!feature ? (
        snap.detail.status === 'unavailable'
          ? <InlineStatus tone="error" message={FB.detailError} testID={`${testID}-error`} onRetry={() => (openId ? controller.openDetail(openId) : undefined)} />
          : <BusyIndicator label="Loading request" testID={`${testID}-loading`} />
      ) : (
        <>
          <BadgeRow testID={`${testID}-badges`}>
            {status ? <Pill tone={status.tone} icon={status.icon} label={status.label} testID={`${testID}-status`} /> : null}
            <Pill tone="neutral" label={categoryCopy[feature.category]} />
            <ScopeBadge scope="members" />
          </BadgeRow>
          {feature.statusReason ? <Txt role="meta" tone="secondary" testID={`${testID}-reason`}>{feature.statusReason}</Txt> : null}
          <Txt role="body" selectable>{feature.description}</Txt>
          {detail?.combined && detail.original ? (
            <LaneCard tone="tint" testID={`${testID}-combined`}>
              <Pill tone="info" icon="list-checks" label={FB.combined} />
              <Txt role="caption" tone="secondary">{FB.original}</Txt>
              <Txt role="bodyStrong">{detail.original.title}</Txt>
              <Txt role="meta" tone="secondary">{detail.original.description}</Txt>
            </LaneCard>
          ) : null}
          <Txt role="caption" tone="secondary">{`${feature.authorLabel} · ${shortDate(feature.createdAt)}`}</Txt>

          <View style={s.vote}>
            <VoteToggle supported={supported} count={count} busy={vote === 'pending'} disabled={vote === 'unknown' || otherBusy}
              onToggle={toggle} testID={`${testID}-vote`} />
            <Txt role="meta" tone="secondary" testID={`${testID}-supporters`}>{FB.supporters(count)}</Txt>
          </View>
          {vote === 'unknown' ? (
            <InlineStatus tone="warning" message={FB.voteUnknown} testID={`${testID}-vote-unknown`} onRetry={retryVote} />
          ) : vote === 'stale' ? (
            <InlineStatus tone="info" message={FB.voteStale} testID={`${testID}-vote-stale`} />
          ) : vote === 'failed' ? (
            <InlineStatus tone="error" message={boardErrorCopy(snap.vote.error, FB.voteFailed)} testID={`${testID}-vote-failed`} />
          ) : null}

          <View style={s.report}>
            {reportReceipt ? (
              <InlineStatus tone="success" message={FB.reportSaved} testID={`${testID}-report-saved`} />
            ) : reporting ? (
              <View style={s.reportBody} testID={`${testID}-report`}>
                <Txt role="bodyStrong" accessibilityRole="header">{FB.report}</Txt>
                <ScopeBadge scope="form_team" />
                <Txt role="meta" tone="secondary">{FB.reportIntro}</Txt>
                <Choices>
                  {(Object.keys(reportReasonCopy) as BoardReportReason[]).map((value) => (
                    <ChoiceRow key={value} testID={`${testID}-report-${value}`} title={reportReasonCopy[value]} selected={reason === value}
                      disabled={busy(snap.report.status)} onPress={() => setReason(value)} />
                  ))}
                </Choices>
                {snap.report.status === 'unknown' ? (
                  <InlineStatus tone="warning" message={FB.reportUnknown} testID={`${testID}-report-unknown`} onRetry={() => controller.retryUncertainReport()} />
                ) : (
                  <PrimaryAction label={FB.reportSend} captureId={`${testID}-report-send`} disabled={!reason}
                    loading={snap.report.status === 'pending'} onPress={sendReport} />
                )}
                {snap.report.status === 'failed' ? (
                  <InlineStatus tone="error" message={boardErrorCopy(snap.report.error, FB.reportFailed)} testID={`${testID}-report-failed`} />
                ) : null}
              </View>
            ) : (
              <QuietAction label={FB.report} icon="flag" tone="ink" testID={`${testID}-report-open`} onPress={() => setReporting(true)} />
            )}
          </View>
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  filters: { marginTop: t.space.s24, gap: t.space.s12 },
  list: { gap: t.space.s12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s8, flexWrap: 'wrap' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.frame.minimumTarget - t.space.s12 },
  count: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4 },
  vote: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, flexWrap: 'wrap', marginTop: t.space.s8 },
  report: { marginTop: t.space.s16, paddingTop: t.space.s12, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  reportBody: { gap: t.space.s12 },
});
