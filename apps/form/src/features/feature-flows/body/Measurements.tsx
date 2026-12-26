// Body measurements v2. Entry: pick what you measured, set the value on the tape, with the unit beside the
// number and the last saved value in view. The first time, saving is explained and is off until the person
// turns it on. Trend: the saved values, a neutral chart and each entry's own delete, which always asks first.
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import {
  ActionButton, Card, Chip, ChipRow, ConfirmSheet, Divider, FlowScreen, IconButton, LinkAction, Note, ScreenHeader, SectionTitle, Stack, T,
  ToggleRow, useFlowEnv,
} from '../kit';
import { flow, t } from '../tokens';
import {
  compareWithPrior, describeTrend, formatDay, formatValue, fromCm, kindLabel, MEASURE_KINDS, SAMPLE_HISTORY, SAMPLE_START_CM, SAMPLE_TODAY,
  toCm, UNITS, unitName, type LengthUnit, type MeasureKind, type SavedEntry,
} from './measureModel';
import { TapeScrubber } from './TapeScrubber';
import { TrendChart } from './TrendChart';

export type MeasureStart = 'measure' | 'first-entry' | 'trend' | 'delete';

const CONSENT_POINTS: readonly { icon: 'ruler' | 'lock-keyhole' | 'trash-2' | 'users-round'; text: string }[] = [
  { icon: 'ruler', text: 'Form saves the number, the unit and the date. Nothing else.' },
  { icon: 'lock-keyhole', text: 'Only you can see it. It stays in your Form account.' },
  { icon: 'users-round', text: 'It is never shown to your group, and it doesn’t change your plan.' },
  { icon: 'trash-2', text: 'You can delete one entry or all of them whenever you like.' },
];

export function MeasurementsScreen({ tabs, start, testID }: { tabs: ReactNode; start: MeasureStart; testID: string; onView?: (view: 'measure' | 'first-entry' | 'trend') => void }) {
  const { stacked } = useFlowEnv();
  const firstTime = start === 'first-entry';
  const [entries, setEntries] = useState<readonly SavedEntry[]>(firstTime ? [] : SAMPLE_HISTORY);
  const [view, setView] = useState<'entry' | 'trend'>(start === 'trend' || start === 'delete' ? 'trend' : 'entry');
  const [kind, setKind] = useState<MeasureKind>('waist');
  const [unit, setUnit] = useState<LengthUnit>('cm');
  const [value, setValue] = useState(SAMPLE_START_CM);
  const [savingOn, setSavingOn] = useState(!firstTime);
  const [notice, setNotice] = useState<'saved' | 'deleted' | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(SAMPLE_HISTORY[SAMPLE_HISTORY.length - 1].id);
  const [confirmId, setConfirmId] = useState<string | null>(start === 'delete' ? SAMPLE_HISTORY[SAMPLE_HISTORY.length - 1].id : null);

  const ofKind = useMemo(() => entries.filter((entry) => entry.kind === kind), [entries, kind]);
  const prior = ofKind.length ? ofKind[ofKind.length - 1] : null;
  const name = kindLabel(kind);

  const changeUnit = (next: LengthUnit) => {
    if (next === unit) return;
    setValue(fromCm(toCm(value, unit), next));
    setUnit(next);
  };
  const save = () => {
    const entry: SavedEntry = { id: `m-${entries.length + 1}-${kind}`, kind, cm: toCm(value, unit), day: SAMPLE_TODAY };
    setEntries([...entries, entry]);
    setSelectedId(entry.id);
    setNotice('saved');
    setView('trend');
  };
  const remove = (id: string) => {
    setEntries(entries.filter((entry) => entry.id !== id));
    setConfirmId(null);
    setSelectedId(null);
    setNotice('deleted');
  };

  const confirming = confirmId ? entries.find((entry) => entry.id === confirmId) ?? null : null;
  const overlay = confirming ? (
    <ConfirmSheet testID="measure-delete" title="Delete this entry?" confirmLabel="Delete entry" cancelLabel="Keep entry"
      text="It is removed from your account and from your trend. This can’t be undone."
      summary={(
        <>
          <T role="caption" tone="secondary">{`${kindLabel(confirming.kind)} · ${formatDay(confirming.day)}`}</T>
          <T role="value">{`${formatValue(fromCm(confirming.cm, unit))} ${unit}`}</T>
        </>
      )}
      onConfirm={() => remove(confirming.id)} onCancel={() => setConfirmId(null)} />
  ) : null;

  if (view === 'trend') {
    const selected = ofKind.find((entry) => entry.id === selectedId) ?? null;
    return (
      <FlowScreen testID={testID} overlay={overlay}
        dock={<ActionButton label="Add a measurement" icon="plus" testID="measure-add" onPress={() => { setNotice(null); setView('entry'); }} />}>
        {tabs}
        <ScreenHeader eyebrow="Body · saved by you" title={name} subtitle={describeTrend(ofKind, unit)} testID="measure-trend-title" />
        {notice === 'saved' ? <Note tone="success" testID="measure-saved" text={`Saved ${formatValue(value)} ${unit} for today.`} /> : null}
        {notice === 'deleted' ? <Note tone="info" testID="measure-deleted" text="Entry deleted. Your other entries are unchanged." /> : null}
        {ofKind.length === 0 ? (
          <Card testID="measure-trend-empty">
            <T role="bodyStrong">Nothing saved for {name.toLowerCase()} yet</T>
            <T tone="secondary">Add a measurement and it shows up here as the first point on your chart.</T>
          </Card>
        ) : (
          <>
            <Card level="e2" testID="measure-trend-card">
              <TrendChart testID="measure-chart" entries={ofKind} unit={unit} selectedId={selectedId} onSelect={setSelectedId} />
              <Divider />
              <View style={s.selected} testID="measure-selected">
                {selected ? (
                  <>
                    <T role="caption" tone="secondary">{formatDay(selected.day)}</T>
                    <T role="value">{`${formatValue(fromCm(selected.cm, unit))} ${unit}`}</T>
                  </>
                ) : <T tone="secondary">Tap a point to see its value.</T>}
              </View>
              <UnitChoice unit={unit} onChange={changeUnit} testID="measure-trend-unit" />
            </Card>
            <Stack gap="tight">
              <SectionTitle text="Entries" detail="Newest first. Each one can be deleted on its own." />
              <Card testID="measure-history" style={s.history}>
                {[...ofKind].reverse().map((entry, index) => (
                  <View key={entry.id}>
                    {index > 0 ? <Divider /> : null}
                    <View style={s.historyRow}>
                      <Pressable accessibilityRole="button" accessibilityState={{ selected: entry.id === selectedId }}
                        accessibilityLabel={`${formatDay(entry.day)}, ${formatValue(fromCm(entry.cm, unit))} ${unitName(unit)}. Show on chart.`}
                        onPress={() => { haptic('selection'); setSelectedId(entry.id); }} style={s.historyText}>
                        <T role="bodyStrong" style={s.tabular}>{`${formatValue(fromCm(entry.cm, unit))} ${unit}`}</T>
                        <T role="meta" tone="secondary">{formatDay(entry.day)}</T>
                      </Pressable>
                      <IconButton icon="trash-2" label={`Delete the entry from ${formatDay(entry.day)}`} testID={`measure-delete-${entry.id}`}
                        onPress={() => setConfirmId(entry.id)} />
                    </View>
                  </View>
                ))}
              </Card>
            </Stack>
          </>
        )}
      </FlowScreen>
    );
  }

  return (
    <FlowScreen testID={testID} overlay={overlay}
      dock={(
        <>
          <ActionButton label={`Save ${formatValue(value)} ${unit}`} testID="measure-save" disabled={!savingOn}
            reason="Turn on saving above to keep this entry." onPress={save} />
          {entries.length ? <LinkAction label="See saved entries" trailing="chevron-right" testID="measure-open-trend" onPress={() => { setNotice(null); setView('trend'); }} style={s.dockLink} /> : null}
        </>
      )}>
      {tabs}
      <ScreenHeader eyebrow="Body · measured by you" title="Add a measurement" subtitle="Keep the tape level and snug, not tight." testID="measure-title" />
      <ChipRow label="What did you measure?" testID="measure-kinds">
        {MEASURE_KINDS.map((item) => (
          <Chip key={item.value} label={item.label} selected={item.value === kind} testID={`measure-kind-${item.value}`} onPress={() => setKind(item.value)} />
        ))}
      </ChipRow>

      <Card level="e2" testID="measure-entry-card">
        <ValueLine name={name} value={value} unit={unit} onUnit={changeUnit} />
        <TapeScrubber testID="measure-tape" label={name} value={value} unit={unit} prior={prior ? fromCm(prior.cm, unit) : null} onChange={setValue}>
          {prior ? (
            // Centred between the steppers; under them (large text or a narrow column) it aligns with the card's copy.
            <T role="meta" tone="secondary" style={stacked ? null : s.centre} testID="measure-prior">
              {`Last saved ${formatValue(fromCm(prior.cm, unit))} ${unit} · ${formatDay(prior.day)}`}
            </T>
          ) : (
            <T role="meta" tone="secondary" style={stacked ? null : s.centre} testID="measure-prior">{`No ${name.toLowerCase()} saved yet`}</T>
          )}
        </TapeScrubber>
        {prior ? (
          <View style={s.compare} testID="measure-compare">
            <Icon name="ruler" size="inline" color={t.color.secondary} />
            <T role="meta" style={s.flex}>{compareWithPrior(value, prior, unit)}</T>
          </View>
        ) : null}
      </Card>

      {firstTime ? (
        <Card testID="measure-consent">
          <T role="sectionTitle" accessibilityRole="header">Before your first save</T>
          <T tone="secondary">Saving is your choice. Here is exactly what it means.</T>
          <View style={s.points}>
            {CONSENT_POINTS.map((point) => (
              <View key={point.text} style={s.point}>
                <View style={s.pointIcon}><Icon name={point.icon} size="notice" color={t.color.ink} /></View>
                <T role="meta" style={s.flex}>{point.text}</T>
              </View>
            ))}
          </View>
          <Divider />
          <ToggleRow testID="measure-consent-toggle" label="Save my measurements" detail="Off until you turn it on. You can turn it off again in Settings."
            value={savingOn} onChange={setSavingOn} />
        </Card>
      ) : (
        <View style={s.compare} testID="measure-saving-on">
          <Icon name="lock-keyhole" size="inline" color={t.color.secondary} />
          <T role="meta" tone="secondary" style={s.flex}>Saved to your account. Only you can see it, and you can delete it any time.</T>
        </View>
      )}
    </FlowScreen>
  );
}

/** The number being entered, with its unit selector on the same line (under it at large text). */
function ValueLine({ name, value, unit, onUnit }: { name: string; value: number; unit: LengthUnit; onUnit: (unit: LengthUnit) => void }) {
  const { stacked } = useFlowEnv();
  return (
    <View style={[s.valueLine, stacked && s.valueLineStacked]}>
      <View accessible accessibilityLabel={`${name}, ${formatValue(value)} ${unitName(unit)}`} style={s.value}>
        <T role="caption" tone="secondary">{name}</T>
        <View style={s.valueRow}>
          <T role="stat" testID="measure-value">{formatValue(value)}</T>
          <T role="bodyStrong" tone="secondary" style={s.valueUnit}>{unit}</T>
        </View>
      </View>
      <UnitChoice unit={unit} onChange={onUnit} testID="measure-unit" />
    </View>
  );
}

function UnitChoice({ unit, onChange, testID }: { unit: LengthUnit; onChange: (unit: LengthUnit) => void; testID: string }) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel="Unit" style={s.units}>
      {UNITS.map((item) => {
        const on = item.value === unit;
        return (
          <Pressable key={item.value} testID={`${testID}-${item.value}`} accessibilityRole="radio" accessibilityLabel={item.name}
            accessibilityState={{ checked: on }} onPress={() => { haptic('selection'); onChange(item.value); }}
            style={({ pressed }) => [s.unit, on && s.unitOn, pressed && !on && s.unitPressed]}>
            <T role="bodyStrong" tone={on ? 'ink' : 'secondary'}>{item.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centre: { textAlign: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  valueLine: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: flow.frame.blockGap },
  valueLineStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  value: { gap: flow.readout.textGap, flexShrink: 1 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: flow.tape.valueGap },
  valueUnit: { paddingBottom: flow.frame.tightGap },
  units: {
    flexDirection: 'row', alignSelf: 'flex-start', padding: flow.segmented.padding, gap: flow.segmented.gap, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection,
  },
  unit: {
    minWidth: flow.tape.stepTarget, minHeight: flow.frame.target, paddingHorizontal: flow.segmented.paddingX, borderRadius: t.radius.capsule,
    alignItems: 'center', justifyContent: 'center',
  },
  unitOn: { backgroundColor: t.color.surface, boxShadow: flow.shadow.card },
  unitPressed: { backgroundColor: t.color.line },
  compare: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.tightGap },
  points: { gap: flow.frame.blockGap },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.row.gap },
  pointIcon: { marginTop: flow.note.iconTop },
  selected: { gap: flow.readout.textGap },
  history: { paddingVertical: flow.frame.hairGap },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: flow.row.gap, minHeight: flow.row.minHeight, paddingVertical: flow.frame.tightGap },
  historyText: { flex: 1, minWidth: 0, gap: flow.row.textGap },
  dockLink: { alignSelf: 'center' },
});
