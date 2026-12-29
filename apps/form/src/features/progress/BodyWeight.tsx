import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { commandKey } from '../../api/client';
import type { ManualMeasurement, ManualMeasurementInput } from '../../body/manualMeasurements';
import { MANUAL_RETENTION_PROTOCOL, MANUAL_RETENTION_STATEMENT, MANUAL_RETENTION_STATEMENT_SHA256 } from '../../body/manualRetentionContract';
import type { CommandMetadata } from '../../integration/commandCustody';
import { createManualProgressSession, type ManualProgressController } from '../../integration/manualProgressSession';
import { useBusy } from '../shared/commands';
import { useScreenHidden } from '../shared/screenFocus';
import { Notice, OutlineAction, PlainAction, PrimaryAction, Section, Spinner, TextAnswer, Txt } from '../shared/ui';
import { KG_PER_LB } from '../training/model';
import { LiftLine } from './charts';
import { civilToday, dayLabel, deviceZone, periodStart, type LoadUnit, type TrendRange } from './model';

export type WeightContext = Parameters<typeof createManualProgressSession>[0];
type Display = { range: TrendRange; unit: LoadUnit };
type Draft = { original?: ManualMeasurement; value: string; date: string };
const amount = (kg: number, unit: LoadUnit) => String(Number((unit === 'kg' ? kg : kg / KG_PER_LB).toFixed(2)));

export function BodyWeight({ context, range, unit, onClose }: Display & { context: WeightContext; onClose(): void }) {
  const hidden = useScreenHidden();
  const [binding] = useState(context);
  const [controller, setController] = useState<ManualProgressController | null>();
  useEffect(() => {
    const session = createManualProgressSession(binding);
    const current = session.create();
    setController(current);
    void current?.loadProgress();
    return () => session.dispose();
  }, [binding]);
  useEffect(() => {
    if (hidden) { onClose(); return; }
    const listener = AppState.addEventListener('change', state => {
      if (state !== 'active') { controller?.background(); onClose(); }
    });
    return () => listener.remove();
  }, [controller, hidden, onClose]);

  const zone = deviceZone();
  if (hidden) return null;
  if (controller === undefined) return <Section><Spinner label="Loading body weight" /></Section>;
  if (!zone || !controller) return <Section><Txt role="body">Body weight is unavailable right now.</Txt></Section>;
  return <Entries key={unit} controller={controller} unit={unit} range={range} today={civilToday(zone, new Date())} />;
}

function Entries({ controller, unit, range, today }: Display & { controller: ManualProgressController; today: string }) {
  const { capabilities, progress, writes, active } = useSyncExternalStore(controller.subscribe, controller.snapshot);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [savedDate, setSavedDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();
  const fence = controller.captureFence();
  if (!active || !fence) return null;
  if (progress.status === 'idle' || progress.status === 'loading') return <Section><Spinner label="Loading body weight" /></Section>;
  if (progress.status === 'error') return <Section><Notice kind="error" announce text="Couldn’t load your entries."
    action={{ label: 'Try again', onPress: () => void controller.loadProgress() }} /></Section>;
  if (!('items' in progress)) return <Section><Txt role="body">This server doesn’t support saved measurements.</Txt></Section>;

  const from = range === 'all' ? '' : periodStart(range, today);
  const weights = progress.items.filter(row => row.kind === 'weight' && row.measuredOn >= from && row.measuredOn <= today);
  const canSave = writes.available && capabilities.value.create;
  const retry = writes.available && writes.commands.flatMap(command => {
    if (command.operation !== 'save_manual_measurement' || !['unknown', 'pending'].includes(command.effect)) return [];
    const intent = controller.recoverCommand?.(command.id).intent;
    if (intent?.operation !== 'save_manual_measurement' || intent.command.payload.kind !== 'weight') return [];
    const payload = intent.command.payload;
    const kg = payload.unit === 'kg' ? payload.value : payload.value * KG_PER_LB;
    return [{ command, payload, description: `${amount(kg, unit)} ${unit} · ${dayLabel(payload.measuredOn)}` }];
  })[0];
  const reload = () => void controller.loadProgress();
  const save = (payload: ManualMeasurementInput, pending?: CommandMetadata) => run(async () => {
    setError(null);
    try {
      if (!controller.create || !controller.grantRetention || !controller.retryCommand || !controller.acknowledgeCommand) return;
      if (!controller.retentionPermission().allowed) {
        controller.chooseProcessing(fence);
        controller.chooseDerivedRetention(MANUAL_RETENTION_PROTOCOL, fence);
        const statement = MANUAL_RETENTION_STATEMENT;
        const grant = await controller.grantRetention({ key: commandKey(), payload: {
          decisionId: commandKey(), processing: statement.processing, purpose: statement.purpose, choice: 'retain',
          statementId: statement.id, statementVersion: statement.version, statementSha256: MANUAL_RETENTION_STATEMENT_SHA256,
        } }, fence);
        if (!controller.snapshot().active) return;
        if (grant && grant.effect !== 'unknown') controller.acknowledgeCommand(grant.id);
        if (!controller.retentionPermission().allowed) {
          controller.revokeDerivedRetention(fence);
          setError('Couldn’t confirm permission. No measurement was sent.');
          reload();
          return;
        }
      }
      const result = pending ? await controller.retryCommand(pending.id, fence)
        : await controller.create({ key: commandKey(), payload }, fence);
      if (!controller.snapshot().active) return;
      if (!result || result.effect === 'unknown') return;
      controller.acknowledgeCommand(result.id);
      if (result.effect === 'confirmed') { setDraft(null); setSavedDate(payload.measuredOn); }
      else setError('Couldn’t save. Check your entries before trying again.');
      reload();
    } catch {
      if (controller.snapshot().active) setError('Couldn’t confirm the save. Check your entries before trying again.');
    }
  });

  function submit() {
    if (!draft) return;
    const { date, original } = draft;
    const input = draft.value.trim().replace(',', '.');
    const value = Number(input);
    if (!/^\d+(\.\d{1,2})?$/.test(input) || value <= 0 || value > 10000) {
      setError(`Enter a weight above 0 and up to 10,000 ${unit}, with up to two decimal places.`); return;
    }
    const parsed = new Date(date + 'T00:00:00Z');
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date > today) {
      setError('Use a valid date through today in YYYY-MM-DD format.'); return;
    }
    // A date-only correction must not round a converted measurement back into storage.
    const dateOnly = original && input === amount(original.value, unit);
    void save({ kind: 'weight', measuredOn: date, value: dateOnly ? original.value : value, unit: dateOnly ? 'kg' : unit,
      ...(original ? { replacesWeight: original.id } : {}), ...(original?.note != null ? { note: original.note } : {}) });
  }

  return (
    <Section>
      <Txt role="meta" tone="secondary">Private · Your body weight in {unit}</Txt>
      {savedDate && savedDate < from && !draft ? <Notice kind="info" announce
        text={`Entry saved for ${dayLabel(savedDate)}. Choose All to see it.`} /> : null}
      {error ? <Notice kind="error" text={error} announce /> : null}
      {busy ? <Spinner label="Saving body weight" /> : retry ? (
        <>
          <Notice kind="info" announce text="A previous entry hasn’t been confirmed. Check the save before adding another." />
          <Txt role="bodyStrong">{retry.description}</Txt>
          {retry.command.retryAvailable && canSave ? <>
            <Txt role="body">{MANUAL_RETENTION_STATEMENT.text}</Txt>
            <OutlineAction label="Agree and retry" onPress={() => void save(retry.payload, retry.command)} />
          </> : <OutlineAction label="Check again" onPress={reload} />}
        </>
      ) : draft ? (
        <>
          <TextAnswer label={`Body weight (${unit})`} testID="a-weight-entry" value={draft.value} keyboardType="decimal-pad"
            onChangeText={value => setDraft({ ...draft, value })} />
          <TextAnswer label="Date (YYYY-MM-DD)" testID="a-weight-date" value={draft.date} maxLength={10}
            onChangeText={date => setDraft({ ...draft, date })} />
          <Txt role="body">{MANUAL_RETENTION_STATEMENT.text}</Txt>
          <PrimaryAction label={draft.original ? 'Agree and save correction' : 'Agree and save'} captureId="a-weight-save"
            disabled={!canSave} onPress={submit} />
          <PlainAction label="Cancel" chevron={null} onPress={() => { setDraft(null); setError(null); }} />
        </>
      ) : (
        <>
          {weights.length ? <LiftLine name="Body weight" testID="a-weight-chart"
            points={weights.map(row => ({ key: row.id, date: dayLabel(row.measuredOn), value: row.value,
              text: `${amount(row.value, unit)} ${unit}`, record: false }))}
            correction={{ enabled: canSave, select: id => {
              const original = weights.find(row => row.id === id)!;
              setDraft({ original, value: amount(original.value, unit), date: original.measuredOn });
            } }} />
            : <Txt role="body">{range === 'all' ? 'No body weight entries yet.' : 'No body weight entries in this period.'}</Txt>}
          <OutlineAction label="Add entry" testID="a-weight-add" disabled={!canSave} onPress={() => setDraft({ value: '', date: today })} />
        </>
      )}
      {!canSave ? <Txt role="body" tone="secondary">Saving measurements is unavailable on this account.</Txt> : null}
    </Section>
  );
}
