// Find-a-group card and its preferences sheet. The MatchingController owns reads, keys and retries; this view shows
// the current matching state, the exact fields matching uses (with a "Matching only" scope), and an in-place Retry that
// re-sends the retained change when its outcome could not be confirmed.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CommunityPreferences } from '../../api/community';
import { Txt } from '../../variants/a/primitives';
import {
  BusyIndicator, ChoiceRow, Choices, Highlight, InlineStatus, OutlineAction, PlainAction, PrimaryAction, TextAnswer, ToggleRow,
} from '../../features/shared/ui';
import { t } from '../../features/shared/tokens';
import {
  CC, communityErrorCopy, goalCopy, intentCopy, isUncertain, languageCopy, locationCopy, regionCopy, shortDate, viewOf,
} from '../ui/copy';
import { observe, useLastValue, useSnapshot } from '../ui/hooks';
import { BadgeRow, ChoiceChips, IconWell, KeyboardSheet, LaneCard, Pill, ScopeBadge } from '../ui/kit';
import type { MatchingController } from './controller';

type Region = NonNullable<CommunityPreferences['region']>;
type Goal = CommunityPreferences['goals'][number];
const NO_REGION = 'none';

export type MatchingCardProps = {
  controller: MatchingController;
  newKey: () => string;
  onOpenGroup?: (groupId: string) => void;
  index?: number;
  testID?: string;
};

export function MatchingCard({ controller, newKey, onOpenGroup, index = 0, testID = 'community-matching' }: MatchingCardProps) {
  const snap = useSnapshot(controller);
  const [sheet, setSheet] = useState<'enroll' | 'update' | null>(null);
  const { read, command } = snap;
  const data = useLastValue(read.data);
  const pending = command.status === 'pending';
  const uncertain = command.status === 'error' && (isUncertain(command.error) || !!command.intent?.originalEffectUnknown);

  // First read, and a fresh read after a change invalidated the view (a receipt can predate assignment).
  useEffect(() => {
    if (snap.disposed || pending) return;
    if (read.status === 'idle' || read.status === 'stale') observe(() => controller.load());
  }, [controller, read.status, pending, snap.disposed]);

  const ready = read.status === 'ready';
  const send = (kind: 'enroll' | 'update', preferences: CommunityPreferences): string | null => {
    try {
      observe(kind === 'enroll' ? controller.enroll(preferences, newKey()) : controller.update(preferences, newKey()));
      return null;
    } catch (error) {
      return communityErrorCopy(viewOf(error));
    }
  };
  const stop = () => {
    try { observe(controller.cancel(newKey())); } catch { observe(() => controller.load()); }
  };

  if (snap.disposed) {
    return <LaneCard testID={testID} index={index}><Txt role="body" tone="secondary">{CC.sessionEnded}</Txt></LaneCard>;
  }

  const cooling = !!data?.cooldownUntil && Date.parse(data.cooldownUntil) > Date.now();
  const state = data?.state ?? null;
  const assigned = data?.assignedGroupId ?? null;
  const heading = state === 'queued' ? CC.matchQueued : state === 'assigned' ? CC.matchAssigned
    : data?.preferences ? CC.matchIdle : CC.matchTitle;
  const detail = state === 'queued' && data?.queuedAt ? CC.matchQueuedSince(shortDate(data.queuedAt))
    : state === 'assigned' ? CC.matchAssignedDetail : CC.matchDetail;

  return (
    <LaneCard testID={testID} index={index}>
      <View style={s.head}>
        <IconWell name={state === 'assigned' ? 'badge-check' : state === 'queued' ? 'search' : 'users-round'}
          tone={state === 'assigned' ? 'success' : 'action'} />
        <View style={s.headText}>
          <Txt role="bodyStrong" accessibilityRole="header" testID={`${testID}-title`}>{heading}</Txt>
          <Txt role="meta" tone="secondary">{detail}</Txt>
        </View>
      </View>

      {!data && (read.status === 'loading' || read.status === 'idle') ? <BusyIndicator label={CC.matchLoading} testID={`${testID}-loading`} /> : null}
      {read.status === 'error' ? (
        <InlineStatus tone="error" message={CC.matchError} testID={`${testID}-read-error`} onRetry={() => controller.load()} />
      ) : null}

      {data ? (
        <>
          {state === 'queued' && data.relaxation.length ? <Txt role="meta" tone="secondary">{CC.matchWidened}</Txt> : null}
          {cooling && data.cooldownUntil ? <Pill tone="warning" icon="clock" label={CC.matchCooldown(shortDate(data.cooldownUntil))} /> : null}
          <View style={s.uses}>
            <ScopeBadge scope="matching" testID={`${testID}-scope`} />
            <Txt role="meta" tone="secondary">{CC.matchUses}</Txt>
          </View>
          {data.preferences ? <PreferenceSummary preferences={data.preferences} testID={`${testID}-summary`} /> : null}
        </>
      ) : null}

      {pending ? <InlineStatus tone="busy" message={CC.matchSaving} testID={`${testID}-pending`} /> : null}
      {uncertain ? (
        <InlineStatus tone="warning" message={CC.unknownChange} testID={`${testID}-unknown`} onRetry={() => controller.retry()} />
      ) : command.status === 'error' ? (
        <InlineStatus tone="error" message={communityErrorCopy(command.error)} testID={`${testID}-error`} />
      ) : null}
      {command.status === 'confirmed' ? (
        <Highlight trigger={command.key} tone="success"><Pill tone="success" icon="circle-check" label={CC.matchSaved} testID={`${testID}-saved`} /></Highlight>
      ) : null}

      {data && !uncertain ? (
        <View style={s.actions}>
          {state === 'assigned' && assigned && onOpenGroup ? (
            <PrimaryAction label={CC.matchOpenGroup} captureId={`${testID}-open`} onPress={() => onOpenGroup(assigned)} />
          ) : null}
          {state === 'queued' ? (
            <>
              <OutlineAction label={CC.matchEdit} testID={`${testID}-edit`} disabled={!ready || pending} onPress={() => setSheet('update')} />
              <PlainAction label={CC.matchStop} captureId={`${testID}-stop`} chevron={null} placement="centered"
                disabled={!ready || pending} onPress={stop} />
            </>
          ) : null}
          {state === 'cancelled' ? (
            <PrimaryAction label={data.preferences ? CC.matchRestart : CC.matchStart} captureId={`${testID}-start`}
              disabled={!ready || pending || cooling} onPress={() => setSheet('enroll')} />
          ) : null}
        </View>
      ) : null}

      <MatchPreferencesSheet visible={sheet !== null} mode={sheet ?? 'enroll'} initial={data?.preferences ?? null}
        onClose={() => setSheet(null)}
        onSubmit={(preferences) => {
          const failure = send(sheet === 'update' ? 'update' : 'enroll', preferences);
          if (!failure) setSheet(null);
          return failure;
        }} />
    </LaneCard>
  );
}

function PreferenceSummary({ preferences, testID }: { preferences: CommunityPreferences; testID?: string }) {
  return (
    <BadgeRow testID={testID}>
      <Pill tone="info" icon="user-round" label={preferences.alias} />
      <Pill tone="info" label={intentCopy[preferences.intent].label} />
      {preferences.goals.map((goal) => <Pill key={goal} tone="info" label={goalCopy[goal]} />)}
      <Pill tone="info" label={languageCopy[preferences.language]} />
      <Pill tone="info" label={preferences.region ? regionCopy[preferences.region] : CC.prefsRegionNone} />
    </BadgeRow>
  );
}

/* ---------------- preferences sheet ---------------- */

const ALIAS_MAX = 60;
const blocked = /[\u0000-\u001f\u007f<>]|https?:\/\/|www\./iu;

export function aliasError(alias: string): string | null {
  const value = alias.trim();
  if (!value) return CC.prefsAliasRequired;
  if ([...value].length > ALIAS_MAX || blocked.test(value)) return CC.prefsAliasInvalid;
  return null;
}

function defaults(initial: CommunityPreferences | null): CommunityPreferences {
  return initial ?? {
    alias: '', intent: 'supportive_community', language: 'en', goals: ['consistency'], region: null, location: 'anywhere',
    priorities: ['goals', 'location'], relax: { broaderRegion: false, mixedGoals: false }, willingHost: false,
    fillExistingGroups: true, membershipDisclosureAccepted: true, policyVersion: 'community-v1',
  };
}

export function MatchPreferencesSheet({ visible, mode, initial, onClose, onSubmit, testID = 'community-match-sheet' }: {
  visible: boolean;
  mode: 'enroll' | 'update';
  initial: CommunityPreferences | null;
  onClose: () => void;
  /** Returns a message when the change could not start (the sheet stays open), or null when it was sent. */
  onSubmit: (preferences: CommunityPreferences) => string | null;
  testID?: string;
}) {
  const [draft, setDraft] = useState(() => defaults(initial));
  const [accepted, setAccepted] = useState(false);
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    if (!visible) return;
    setDraft(defaults(initial)); setAccepted(false); setTouched(false); setFailure(null);
  }, [visible, initial]);

  const nameError = aliasError(draft.alias);
  const widen = draft.relax.broaderRegion && draft.relax.mixedGoals;
  const submit = () => {
    setTouched(true);
    if (nameError || !accepted) return;
    const priorities: CommunityPreferences['priorities'] = draft.location === 'anywhere' ? ['goals', 'location'] : ['location', 'goals'];
    setFailure(onSubmit({ ...draft, alias: draft.alias.trim(), priorities, membershipDisclosureAccepted: true, policyVersion: 'community-v1' }));
  };

  return (
    <KeyboardSheet visible={visible} title={CC.prefsTitle} onClose={onClose} testID={testID} closeTestID={`${testID}-close`}
      actions={<PrimaryAction label={mode === 'update' ? CC.prefsUpdate : CC.prefsSubmit} captureId={`${testID}-submit`}
        disabled={!accepted || !!nameError} onPress={submit} />}>
      <View style={s.uses}>
        <ScopeBadge scope="matching" />
        <Txt role="meta" tone="secondary">{CC.matchUses}</Txt>
      </View>
      <TextAnswer label={CC.prefsAlias} value={draft.alias} maxLength={ALIAS_MAX} testID={`${testID}-alias`} autoCapitalize="words"
        onChangeText={(alias) => setDraft((current) => ({ ...current, alias }))}
        errorMessage={touched ? nameError : null} />
      <Txt role="meta" tone="secondary">{CC.prefsAliasHint}</Txt>

      <Txt role="bodyStrong" accessibilityRole="header" style={s.group}>{CC.prefsIntent}</Txt>
      <Choices>
        {(Object.keys(intentCopy) as CommunityPreferences['intent'][]).map((intent) => (
          <ChoiceRow key={intent} testID={`${testID}-intent-${intent}`} title={intentCopy[intent].label} detail={intentCopy[intent].detail}
            selected={draft.intent === intent} onPress={() => setDraft((current) => ({ ...current, intent }))} />
        ))}
      </Choices>

      <Txt role="bodyStrong" accessibilityRole="header" style={s.group}>{CC.prefsGoals}</Txt>
      <ChoiceChips multi testID={`${testID}-goals`} accessibilityLabel={CC.prefsGoals} selected={draft.goals}
        items={(Object.keys(goalCopy) as Goal[]).map((value) => ({ value, label: goalCopy[value] }))}
        onToggle={(goal) => setDraft((current) => ({ ...current,
          goals: current.goals.includes(goal) ? current.goals.filter((item) => item !== goal) : [...current.goals, goal] }))} />

      <Txt role="bodyStrong" accessibilityRole="header" style={s.group}>{CC.prefsLanguage}</Txt>
      <ChoiceChips testID={`${testID}-language`} accessibilityLabel={CC.prefsLanguage} selected={[draft.language]}
        items={(Object.keys(languageCopy) as CommunityPreferences['language'][]).map((value) => ({ value, label: languageCopy[value] }))}
        onToggle={(language) => setDraft((current) => ({ ...current, language }))} />

      <Txt role="bodyStrong" accessibilityRole="header" style={s.group}>{CC.prefsRegion}</Txt>
      <ChoiceChips testID={`${testID}-region`} accessibilityLabel={CC.prefsRegion} selected={[draft.region ?? NO_REGION]}
        items={[{ value: NO_REGION, label: CC.prefsRegionNone },
          ...(Object.keys(regionCopy) as Region[]).map((value) => ({ value: value as string, label: regionCopy[value] }))]}
        onToggle={(region) => setDraft((current) => ({ ...current, region: region === NO_REGION ? null : region as Region }))} />

      <Txt role="bodyStrong" accessibilityRole="header" style={s.group}>{CC.prefsLocation}</Txt>
      <ChoiceChips testID={`${testID}-location`} accessibilityLabel={CC.prefsLocation} selected={[draft.location]}
        items={(Object.keys(locationCopy) as CommunityPreferences['location'][]).map((value) => ({ value, label: locationCopy[value] }))}
        onToggle={(location) => setDraft((current) => ({ ...current, location }))} />

      <ToggleRow label={CC.prefsWiden} value={widen} testID={`${testID}-widen`}
        onValueChange={(on) => setDraft((current) => ({ ...current, relax: { broaderRegion: on, mixedGoals: on } }))} />
      <ToggleRow label={CC.prefsExisting} value={draft.fillExistingGroups} testID={`${testID}-existing`}
        onValueChange={(fillExistingGroups) => setDraft((current) => ({ ...current, fillExistingGroups }))} />

      <ChoiceRow multi testID={`${testID}-disclosure`} title={CC.prefsDisclosure} selected={accepted}
        onPress={() => setAccepted((value) => !value)} />
      {failure ? <InlineStatus tone="error" message={failure} testID={`${testID}-failure`} /> : null}
    </KeyboardSheet>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  headText: { flex: 1, minWidth: t.space.s0, gap: t.space.s2 },
  uses: { gap: t.space.s8 },
  actions: { gap: t.space.s8, marginTop: t.space.s4 },
  group: { marginTop: t.space.s8 },
});
