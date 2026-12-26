// Gallery page for the Progress chart designs: `?gallery=1&page=progress-charts&chrome=0&design=stacks`. Three designs and
// a History list with its workout page over invented logs, inside Open Mat's own frame. Nothing is saved or sent. When another page frames
// this one, it is told which screen is showing, by name only.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_DEVICES, PREVIEW_MOTION_OPTIONS, PREVIEW_TEXT_OPTIONS, PreviewChips, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams, type PreviewBaseParams, type PreviewDevice } from '../../gallery/GalleryPreview';
import { SheetLayer, SimulatedChrome, TabBar, type SheetClose } from '../../variants/a/frame';
import { LightBackdrop } from '../shared/light';
import { MotionProvider, useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { Txt } from '../shared/ui';
import { AskProgress } from './AskProgress';
import { ClimbProgress, climbFilterRows } from './ClimbProgress';
import { chartSize, openMatChart } from './charttokens';
import { HistoryTrail } from './HistoryTrail';
import { AREAS, EVERYTHING, periodFor, RANGE_LABEL, RANGES, recordedExercises, sameFilter, type Filter, type Range, type Unit } from './model';
import { ChartThemeProvider, useSeenProvider, type HistoryFocus } from './parts';
import { SAMPLE_LABEL, sampleLog, SAMPLES, type SampleId } from './sample';
import { StacksProgress } from './StacksProgress';
import { WorkoutPage } from './WorkoutPage';

export type Design = 'stacks' | 'climb' | 'ask';
export const DESIGN_LABEL: Record<Design, string> = { stacks: 'Stacks', climb: 'The Climb', ask: 'Ask' };
type Params = PreviewBaseParams & { design: Design; sample: SampleId; range: Range; unit: Unit; view: 'progress' | 'history' | 'workout'; /** 0 where the page framing this one draws the phone's status bar itself. */ bar: '1' | '0' };
const DEFAULTS: Params = { design: 'stacks', sample: 'regular', range: 'month', unit: 'lb', view: 'progress', text: 'standard', motion: 'system', device: '17', chrome: '1', bar: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  design: Object.keys(DESIGN_LABEL), sample: SAMPLES, range: RANGES, unit: ['lb', 'kg'], view: ['progress', 'history', 'workout'],
  text: PREVIEW_TEXT_OPTIONS.map(({ value }) => value), motion: PREVIEW_MOTION_OPTIONS.map(({ value }) => value),
  device: Object.keys(PREVIEW_DEVICES) as PreviewDevice[], chrome: ['1', '0'], bar: ['1', '0'],
};
const PREFIX = 'progress-charts-gallery';

/** Tells a page that frames this preview which screen is up. Only the name leaves. */
function useNamedScreen(screen: string) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);
}
export const screenName = ({ view, range, sample }: Pick<Params, 'view' | 'range' | 'sample'>) =>
  [view === 'workout' ? 'Workout page' : view === 'history' ? 'History' : sample === 'new' ? 'Progress' : `Progress, ${RANGE_LABEL[range].toLowerCase()}`, sample === 'regular' ? '' : SAMPLE_LABEL[sample].toLowerCase()].filter(Boolean).join(', ');

export function ProgressChartsGallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  useNamedScreen(screenName(params));
  return (
    <PreviewPage id="progress-charts" title="Progress charts" subtitle="Three Progress designs and one History screen · invented training" params={params}
      captionLead={DESIGN_LABEL[params.design]} limits="Invented training logs. Haptics, VoiceOver and native text sizes need a device."
      controls={<><SampleChoices params={params} onChange={setParams} /><PreviewCommonChips params={params} onChange={setParams} testIDPrefix={PREFIX} /></>}>
      <MotionProvider reduceMotion={previewReduceMotion(params.motion)}>
        <ChartThemeProvider value={openMatChart}><Phone params={params} setParams={setParams} /></ChartThemeProvider>
      </MotionProvider>
    </PreviewPage>
  );
}

function SampleChoices({ params, onChange }: { params: Params; onChange: (patch: Partial<Params>) => void }) {
  return (
    <>
      <PreviewChips label="Design" value={params.design} testIDPrefix={`${PREFIX}-design`} options={(Object.keys(DESIGN_LABEL) as Design[]).map((value) => ({ value, label: DESIGN_LABEL[value] }))} onChange={(design) => onChange({ design, view: 'progress' })} />
      <PreviewChips label="Sample person" value={params.sample} testIDPrefix={`${PREFIX}-sample`} options={SAMPLES.map((value) => ({ value, label: SAMPLE_LABEL[value] }))} onChange={(sample) => onChange({ sample })} />
    </>
  );
}

const NOTE_MS = 3200;

function Phone({ params, setParams }: { params: Params; setParams: (patch: Partial<Params>) => void }) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const log = sampleLog(params.sample);
  const scroll = useRef<ScrollView>(null);
  const closer = useRef<SheetClose | null>(null);
  const [focus, setFocus] = useState<HistoryFocus>(null);
  const [entry, setEntry] = useState<string | null>(null);
  const window = useWindowDimensions();
  const seen = useSeenProvider(window.height - L.frame.tabHeight - insets.bottom);
  // Coming back from a workout returns to the same place on the trail.
  const trailAt = useRef(0);
  const [filter, setFilter] = useState<Filter>(EVERYTHING);
  const [choosing, setChoosing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return undefined;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);
  const key = `${params.design}:${params.sample}`;
  useEffect(() => { setFilter(EVERYTHING); setFocus(null); setEntry(null); trailAt.current = 0; }, [key]);
  useEffect(() => { scroll.current?.scrollTo({ y: params.view === 'history' ? trailAt.current : 0, animated: false }); }, [key, params.view, entry]);
  const latest = [...log.sessions].reverse().find(({ kind }) => kind === 'workout')?.id ?? null;
  const shown = entry ?? latest;
  const props = {
    log, unit: params.unit, onUnit: (unit: Unit) => setParams({ unit }), range: params.range, onRange: (range: Range) => setParams({ range }),
    onHistory: (next: HistoryFocus) => { trailAt.current = 0; setFocus(next); setParams({ view: 'history' }); },
    onStart: () => setNote('Starting a workout isn’t part of this preview.'),
  };
  const filters = useMemo<Filter[]>(() => [EVERYTHING, ...AREAS.flatMap(({ id }) => {
    const own = recordedExercises(log).filter((exercise) => exercise.area === id);
    return own.length ? [{ kind: 'area' as const, area: id }, ...own.map((exercise) => ({ kind: 'exercise' as const, id: exercise.id }))] : [];
  })], [log]);
  const period = periodFor(log, params.range);
  return (
    <View testID="progress-charts-phone" style={[s.phone, { paddingTop: insets.top }]}>
      <LightBackdrop />
      <seen.Provider value={seen.value}>
      <ScrollView ref={scroll} testID="pc-scroll" scrollEventThrottle={32} style={s.fill}
        onScroll={(event) => { if (params.view === 'history') trailAt.current = event.nativeEvent.contentOffset.y; seen.moved(); }} showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        {params.view === 'workout' && shown ? (
          <WorkoutPage key={shown} log={log} id={shown} unit={params.unit} onUnit={props.onUnit} onOpen={setEntry} onBack={() => setParams({ view: 'history' })} />
        ) : params.view !== 'progress' ? (
          <HistoryTrail key={key} {...props} focus={focus} onFocus={(next) => { trailAt.current = 0; setFocus(next); }} onBack={() => setParams({ view: 'progress' })} onOpen={(id) => { setEntry(id); setParams({ view: 'workout' }); }} />
        ) : params.design === 'stacks' ? <StacksProgress key={key} {...props} />
          : params.design === 'climb' ? <ClimbProgress key={key} {...props} filter={filter} onChooseFilter={() => setChoosing(true)} />
            : <AskProgress key={key} {...props} />}
        <View testID="pc-preview-options" style={s.options}>
          <Txt role="bodyStrong" accessibilityRole="header">Preview options</Txt>
          <Txt role="meta" tone="secondary">Not part of the design. The training is invented.</Txt>
          <SampleChoices params={params} onChange={setParams} />
          <PreviewChips label="Text size" value={params.text} options={PREVIEW_TEXT_OPTIONS} testIDPrefix={`${PREFIX}-inline-text`} onChange={(text) => setParams({ text })} />
        </View>
      </ScrollView>
      </seen.Provider>
      {note ? <View style={[s.note, { bottom: L.frame.tabHeight + insets.bottom + t.space.s12 }]} accessibilityLiveRegion="polite"><Txt tone="onAction">{note}</Txt></View> : null}
      <TabBar current="progress" bottomInset={insets.bottom} register={false}
        onSelect={(tab) => (tab === 'progress' ? (setParams({ view: 'progress' }), scroll.current?.scrollTo({ y: 0, animated: !reduceMotion })) : setNote('Only Progress and History are in this preview.'))} />
      {choosing ? (
        <SheetLayer topInset={insets.top} bottomInset={insets.bottom} reduceMotion={reduceMotion} closeRef={closer} onDismiss={() => setChoosing(false)}
          spec={{ id: 'pc-filter-sheet', title: 'Climb with', closeId: 'pc-filter-close', large: true, body: (
            <View accessibilityRole="radiogroup" accessibilityLabel="Exercises" style={s.sheet}>
              <Txt role="meta" tone="secondary">Totals are for {period.name}.</Txt>
              {climbFilterRows(log, period, filters, params.unit).map((row) => {
                const on = sameFilter(row.filter, filter);
                const id = row.filter.kind === 'all' ? 'all' : row.filter.kind === 'area' ? row.filter.area : row.filter.id;
                return (
                  <Pressable key={id} testID={`pc-climb-filter-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    onPress={() => { setFilter(row.filter); closer.current?.(); }} style={({ pressed }) => [s.row, row.filter.kind === 'exercise' && s.rowInner, (on || pressed) && s.rowOn]}>
                    <Txt role={row.filter.kind === 'exercise' ? 'body' : 'bodyStrong'} style={s.shrink}>{row.label}</Txt>
                    <Txt role="meta" tone="secondary">{row.value}</Txt>
                  </Pressable>
                );
              })}
            </View>
          ) }} />
      ) : null}
      {params.bar === '1' ? <SimulatedChrome /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  phone: { flex: 1, width: '100%', maxWidth: chartSize.root.maxWidth, alignSelf: 'center', overflow: 'hidden', backgroundColor: t.color.canvas },
  fill: { flex: 1 },
  content: { paddingBottom: t.space.s32 },
  options: { marginTop: t.space.s64, marginHorizontal: L.frame.gutter, paddingTop: t.space.s24, borderTopWidth: t.stroke.divider, borderTopColor: t.color.line, gap: t.space.s16 },
  note: { position: 'absolute', left: L.frame.gutter, right: L.frame.gutter, padding: t.space.s16, borderRadius: t.radius.message, backgroundColor: t.color.ink },
  sheet: { paddingBottom: t.space.s24, gap: t.space.s2, paddingHorizontal: L.sheet.paddingX - t.space.s12 },
  row: { minHeight: chartSize.target, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: t.space.s12, paddingHorizontal: t.space.s12, borderRadius: t.radius.message },
  rowInner: { paddingLeft: t.space.s32 },
  rowOn: { backgroundColor: t.color.selection },
  shrink: { flexShrink: 1 },
});
