import { useEffect, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import type { SettingsSlotContext } from '../../../features/contract';
import { activeGrant, sourceLabel } from '../../../features/account/AccountScreens';
import {
  EQUIPMENT, EXPERIENCE, GOALS, MAX_GOALS, areasList, coachStyleOf, heightLabel, parseInjury, weightLabel,
} from '../../../features/onboarding/model';
import { BuildInfo } from '../../../features/shared/BuildInfo';
import { shortDate } from '../../../features/shared/copy';
import { Notice } from '../../../features/shared/ui';
import { useSettingsScreenModel, type SettingsRow } from '../../../settings';
import { LoadingSkeleton } from '../../../variants/a/components';
import type { Direction } from '../../port';
import { s } from '../../shared/tokens';
import { Appearance, Copy } from '../../shared/ui';
import { intake } from '../intake/controls';
import { Mark } from '../intake/Scenery';
import { Group, type Model, Note, SettingRow } from './controls';
import { Experience, Units } from './Preferences';
import { Security } from './Security';

type Props = { ctx: SettingsSlotContext; variant: Direction };

export function JourneySettings({ ctx, variant }: Props) {
  return <Appearance value={{ variant, large: false }}>
    <AccountSettings key={ctx.account.accountId} ctx={ctx} variant={variant} />
  </Appearance>;
}

function AccountSettings({ ctx, variant }: Props) {
  const model = useSettingsScreenModel(ctx);
  const [privacy, setPrivacy] = useState(false);
  const { Screen, Nav, Gutter, Title } = intake[variant];
  const { active, account, facts } = model.snapshot;
  const back = privacy ? () => setPrivacy(false) : model.onBack;
  useEffect(() => {
    if (Platform.OS !== 'android' || !active) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => listener.remove();
  }, [active, back]);
  if (!active || !account || !facts) return null;
  const url = model.resources.api.baseURL;
  return <Screen testID={privacy ? 'screen-settings-privacy' : 'screen-settings'}
    nav={<Nav back={privacy ? 'Settings' : 'Today'} onBack={back} trailing={<Mark variant={variant} />} />}>
    <Gutter style={s.group}>
      {privacy ? <>
        <Title text="Privacy & data" testID="a-privacy-title" />
        <Privacy model={model} />
      </> : <>
        <View style={s.close}>
          <Title text="Settings" testID="a-settings-title" />
          <View testID="a-settings-identity">
            <Copy muted>{[facts.displayName, facts.email].filter(Boolean).join(' · ')}</Copy>
          </View>
        </View>
        <Experience model={model} variant={variant} />
        <ProfileAndTraining model={model} />
        <Units model={model} variant={variant} />
        <Group title="Notifications">
          <SettingRow label="Workout reminders" testID="a-reminders"
            detail={facts.reminders.value === null ? 'Not available yet' : facts.reminders.value ? 'On' : 'Off'} />
          <Note text={facts.reminders.description} testID="a-reminders-footnote" />
          {model.openSystemSettings && <SettingRow label="System settings" testID="a-row-system-settings"
            onPress={model.onOpenSystemSettings} />}
        </Group>
        <Group title="Account">
          <View>
            <SettingRow label="Privacy & data" detail="Voice answers, body photos, your account" icon="options"
              testID="a-row-privacy" onPress={() => setPrivacy(true)} />
            {model.openBody && <SettingRow label="Body assessment" icon="person" testID="a-row-body-assessment"
              onPress={() => model.onRow('privacy')} />}
            {model.openHealth && <SettingRow label="Health" icon="motion" testID="a-row-health" onPress={model.openHealth} />}
            <SettingRow label="Form access" detail={accessLabel(model)} icon="star" testID="a-row-access"
              onPress={() => model.onRow('access')} />
            {model.openMembership && <SettingRow label="Membership" icon="list" testID="a-row-membership" onPress={model.openMembership} />}
            {model.openCommunitySettings && <SettingRow label="Groups & sharing" icon="rings" testID="a-row-community"
              onPress={() => model.onRow('community.privacy')} />}
            {model.openFeatureRequests && <SettingRow label="Feature requests" icon="flag" testID="a-row-feature-requests"
              onPress={() => model.onRow('community.featureRequests')} />}
          </View>
        </Group>
        <Security model={model} variant={variant} />
        <View style={s.stack}>
          <Note text="Account deletion isn't available yet." testID="a-deletion-status" />
          <BuildInfo key={url} apiBaseUrl={url} />
        </View>
      </>}
    </Gutter>
  </Screen>;
}

function accessLabel({ snapshot, entitlements }: Model) {
  if (!entitlements || entitlements.accountId !== snapshot.account?.accountId) return undefined;
  const grant = activeGrant(entitlements);
  if (!grant) return 'Not active';
  if (grant.environment === 'Sandbox') return 'Test access · no charge';
  return `${sourceLabel(grant.source)} · ${grant.expiresAt ? `active until ${shortDate(grant.expiresAt)}` : 'No end date'}`;
}

function ProfileAndTraining({ model }: { model: Model }) {
  if (!model.snapshot.account) return null;
  const { profile, preferences } = model.snapshot.account;
  const injury = parseInjury(profile.injuryHistory);
  const body = [profile.heightCm !== null && heightLabel(profile.heightCm, preferences.heightUnit),
    profile.weightKg !== null && weightLabel(profile.weightKg, preferences.loadUnit)].filter(Boolean).join(', ');
  const row = (id: string, label: string, target: SettingsRow, detail?: string) =>
    <SettingRow label={label} detail={detail} testID={`a-row-${id}`} onPress={() => model.onRow(target)} />;
  return <>
    <Group title="Profile">
      <View>
        {row('name', 'Name', 'profile.name', profile.name)}
        {row('age', 'Age', 'profile.age', profile.age === null ? 'Not shared' : String(profile.age))}
        {row('body', 'Body details', 'profile.body', body || 'Not shared')}
        {row('experience', 'Experience', 'profile.background',
          EXPERIENCE.find(item => item.value === profile.trainingBackground)?.title ?? 'Not set')}
        {row('goals', 'Goals', 'profile.goals',
          profile.goals.slice(0, MAX_GOALS).map(goal => GOALS.find(item => item.key === goal)?.title ?? goal).join(', ') || 'Not set')}
        {row('injury', 'Work around', 'profile.injuries', injury.areas.length ? areasList(injury.areas) : injury.note ? 'Noted' : 'Nothing noted')}
      </View>
    </Group>
    <Group title="Training">
      <View>
        {row('plans', 'Plans', 'training.plans')}
        {row('schedule', 'Schedule', 'training.schedule', `${preferences.trainingDaysPerWeek} days · ${preferences.sessionMinutes} min`)}
        {row('equipment', 'Equipment', 'training.equipment', preferences.equipment.map(key => EQUIPMENT.find(item => item.key === key)?.label ?? key).join(', '))}
        {row('coach', 'Coach style', 'training.coach', coachStyleOf(preferences)?.title ?? 'Not set')}
        {model.openCuesIndex && row('cues', 'Cues', 'training.cues', 'By movement')}
      </View>
    </Group>
  </>;
}

function Privacy({ model }: { model: Model }) {
  const body = model.bodyPrivacy;
  return <>
    <Group title="Voice answers">
      <Note text="Voice answer availability hasn't been verified on this iPhone." testID="a-voice-status" />
    </Group>
    <Group title="Body photos and measurements">
      {body?.status === 'ready' ? <>
        <View>{(['photos', 'derived', 'improvement'] as const).map(key => {
          const { label, value } = body[key];
          const available = model.openBodyChoice && !/not available|not offered|unavailable/i.test(value);
          return <SettingRow key={key} testID={`a-body-${key}`} label={label} detail={value}
            onPress={available ? () => model.onBodyChoice(key) : undefined} />;
        })}</View>
        <Note text="These are separate choices. Turning one on never turns on another." />
      </> : body?.status === 'loading' ? <LoadingSkeleton />
        : body?.status === 'error' ? <Notice kind="error" text={body.error.message} />
          : <Note text={body?.reason ?? "Body assessment isn't available yet."} testID="a-body-status" />}
    </Group>
    <Group title="Your account">
      <Note text="Account deletion isn't available yet." testID="a-deletion-status" />
    </Group>
  </>;
}
