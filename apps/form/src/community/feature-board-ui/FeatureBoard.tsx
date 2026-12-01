import { useLayoutEffect, useReducer, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../../features/shared/tokens';
import {
  AccountRow, ChipChoice, ChipSet, Gutter, MetaLine, Nav, Notice, PlainAction, PrimaryAction, RowGroup, Screen, Subtitle, Title, Txt,
} from '../../features/shared/ui';
import type { FeatureBoardContext, FeatureBoardPresentation, FeatureBoardRendererProps, FeatureBoardView } from './contracts';
import { createFeatureBoardPresentation } from './presentation';
import { CATEGORIES, CATEGORY_LABELS, STATUSES, STATUS_LABELS } from './projection';

function useFeatureBoard(context: FeatureBoardContext) {
  const [active, setActive] = useState<{ context: FeatureBoardContext; model: FeatureBoardPresentation } | null>(null);
  const [, redraw] = useReducer((value: number) => value + 1, 0);
  useLayoutEffect(() => {
    const model = createFeatureBoardPresentation(context);
    const subscription = model.subscribe(redraw);
    model.attach(); setActive({ context, model });
    return () => { model.detach(); subscription.remove(); };
  }, [context]);
  return active?.context === context ? { model: active.model, view: active.model.getSnapshot() } : null;
}

type PartProps = Readonly<{ model: FeatureBoardPresentation; view: FeatureBoardView }>;

function RequestList({ model, view }: PartProps) {
  const { list } = view;
  const action = list.status === 'idle' ? 'Load requests' : list.status === 'error' || list.status === 'unavailable' ? 'Try again' : 'Refresh requests';
  return <Screen testID="screen-feature-board" nav={<Nav back="Settings" onBack={model.close} />}>
    <Gutter>
      <Title text="Feature requests" testID="feature-board-title" />
      <Subtitle text="Read requests from Form members." />
      <Notice kind={list.notice.kind} text={list.notice.text} announce captureId="feature-board-notice" />
    </Gutter>
    <Gutter style={styles.filters}>
      <Txt role="meta" tone="secondary">Status</Txt>
      <ChipSet>
        <ChipChoice label="All statuses" selected={list.filters.status === null} testID="feature-board-filter-status-all"
          onPress={() => void model.filter({ status: null })} />
        {STATUSES.map(status => <ChipChoice key={status} label={STATUS_LABELS[status]} selected={list.filters.status === status}
          testID={`feature-board-filter-status-${status}`} onPress={() => void model.filter({ status })} />)}
      </ChipSet>
      <Txt role="meta" tone="secondary">Category</Txt>
      <ChipSet>
        <ChipChoice label="All categories" selected={list.filters.category === null} testID="feature-board-filter-category-all"
          onPress={() => void model.filter({ category: null })} />
        {CATEGORIES.map(category => <ChipChoice key={category} label={CATEGORY_LABELS[category]} selected={list.filters.category === category}
          testID={`feature-board-filter-category-${category}`} onPress={() => void model.filter({ category })} />)}
      </ChipSet>
    </Gutter>
    <RowGroup>
      {list.rows.map(row => <View key={row.id} testID={`feature-board-row-${row.id}`}>
        <AccountRow label={row.label} detail={row.summary} testID={row.openable ? `feature-board-open-${row.id}` : undefined}
          onPress={row.openable ? () => void model.open(row.id) : undefined} />
        <Gutter style={styles.content}>
          {row.notice !== null ? <Txt role="body" tone="secondary">{row.notice}</Txt> : null}
          {row.meta.length > 0 ? <MetaLine items={row.meta} /> : null}
          {row.createdAt !== null ? <Txt role="meta" tone="secondary">{`Requested (UTC): ${row.createdAt}`}</Txt> : null}
        </Gutter>
      </View>)}
    </RowGroup>
    <Gutter style={styles.actions}>
      <PrimaryAction label={action} captureId="feature-board-load" disabled={!list.canRead} loading={list.busy}
        onPress={() => void model.load()} />
      <PlainAction label="Next page" captureId="feature-board-next" chevron={null} disabled={!list.canNext}
        onPress={() => void model.next()} />
      {(list.status === 'ready' || list.status === 'empty') && !list.canNext && !list.busy
        ? <Subtitle text="No next page is available from this page." /> : null}
    </Gutter>
  </Screen>;
}

function RequestDetail({ model, view }: PartProps) {
  const request = view.detail!;
  const { detail } = request;
  return <Screen testID="screen-feature-board-detail" nav={<Nav back="Requests" onBack={model.back} />}>
    <Gutter>
      <Title text={detail ? detail.title : 'Feature request'} testID="feature-board-detail-title" />
      {request.notice ? <Notice kind={request.notice.kind} text={request.notice.text} announce captureId="feature-board-detail-notice" /> : null}
    </Gutter>
    {detail ? <Gutter style={styles.content}>
      <MetaLine items={detail.meta} />
      {detail.statusReason !== null ? <Txt role="body" tone="secondary" testID="feature-board-detail-reason">{`Status note: ${detail.statusReason}`}</Txt> : null}
      <Txt role="body" testID="feature-board-detail-description">{detail.description}</Txt>
      <Txt role="meta" tone="secondary">{`Requested (UTC): ${detail.createdAt}`}</Txt>
      <Txt role="meta" tone="secondary">{`Posted by ${detail.authorLabel}`}</Txt>
      {detail.combined ? <View testID="feature-board-detail-combined" style={styles.content}>
        <Txt role="body" tone="secondary">This request was combined with another request. The current request is shown above.</Txt>
        {detail.original !== null ? <>
          <Txt role="meta" tone="secondary">Originally requested as</Txt>
          <Txt role="bodyStrong" testID="feature-board-detail-original-title">{detail.original.title}</Txt>
          <Txt role="body" testID="feature-board-detail-original-description">{detail.original.description}</Txt>
        </> : null}
      </View> : null}
    </Gutter> : null}
    {request.canRetry ? <Gutter style={styles.actions}>
      <PrimaryAction label={request.status === 'stale' ? 'Refresh request' : 'Try again'} captureId="feature-board-detail-retry"
        onPress={() => void model.retryDetail()} />
    </Gutter> : null}
  </Screen>;
}

export function FeatureBoard({ context }: FeatureBoardRendererProps) {
  const presentation = useFeatureBoard(context);
  if (!presentation) return <Screen><Gutter><Notice kind="info" text="Opening feature requests…" announce /></Gutter></Screen>;
  const { model, view } = presentation;
  if (view.screen === 'ended') {
    return <Screen testID="screen-feature-board" nav={<Nav />}>
      <Gutter>
        <Title text="Feature requests" testID="feature-board-title" />
        <Notice kind="info" text={view.endedNotice!.text} announce captureId="feature-board-notice" />
      </Gutter>
    </Screen>;
  }
  return view.screen === 'detail' && view.detail ? <RequestDetail model={model} view={view} /> : <RequestList model={model} view={view} />;
}

export function createFeatureBoardRenderer() { return FeatureBoard; }

const styles = StyleSheet.create({
  content: { gap: t.space.s8, paddingBottom: t.space.s16 },
  filters: { gap: t.space.s8, marginTop: t.space.s16 },
  actions: { gap: t.space.s12, marginTop: t.space.s24 },
});
