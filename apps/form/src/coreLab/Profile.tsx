import { tokens as v3 } from '../features/shared/editions.tokens';
import { Pressable, View, ScrollView, StyleSheet } from 'react-native';
import { Icon, type IconName } from '../features/shared/icons';
import { Action, Back, Type } from './kit';
import type { Direction, Profile, ScreenProps } from './contract';
import { goals } from './demoStore';

/** One way in to another page, with what is chosen there now. */
export function Row({ design: { theme }, icon, label, detail, press }: {
  design: Direction; icon: IconName; label: string; detail?: string; press(): void;
}) {
  return <Pressable accessibilityRole="button" onPress={press}
    style={({ pressed }) => [s.row, { borderBottomColor: theme.line, opacity: pressed ? 0.65 : 1 }]}>
    <Icon name={icon} size={21} color={theme.action} />
    <View style={s.fill}>
      <Type theme={theme} role="strong">{label}</Type>
      {!!detail && <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>}
    </View>
    <Icon name="chevron-right" color={theme.muted} size={19} />
  </Pressable>;
}

export function ProfilePage({ design, back, profile, edit, schedule, body, groups, account, replay, active }: ScreenProps & {
  profile: Profile; edit(): void;
  /** Gives the weekly schedule a way in of its own. */ schedule?(): void;
  body(): void; groups(): void; account(): void; replay(): void; active: boolean;
}) {
  const { theme } = design;
  return <ScrollView contentContainerStyle={s.page}>
    <Back theme={theme} onPress={back} />
    <Type role="display" theme={theme}>{profile.name.trim() || 'Your profile'}</Type>
    <Type theme={theme} color={theme.muted}>{goals[profile.goal]} · {profile.days.length} days a week</Type>
    <View>
      {active ? <Type role="body" theme={theme}>Finish your current workout to edit the plan.</Type> :
        schedule ? <>
          <Row design={design} icon="settings-2" label="Training settings" press={edit} />
          <Row design={design} icon="calendar-days" label="Weekly schedule" press={schedule} />
        </> : <Row design={design} icon="pencil" label="Edit profile and plan" press={edit} />}
      <Row design={design} icon="person-standing" label="Body proportions" press={body} />
      <Row design={design} icon="users-round" label="Groups" press={groups} />
      <Row design={design} icon="user-round" label="Account" press={account} />
      {!active && <Row design={design} icon="rotate-ccw" label="Revisit setup" press={replay} />}
    </View>
    <Type theme={theme} color={theme.muted} role="caption">Form preview · Sample data stays in this session. Closing or reloading clears your changes.</Type>
  </ScrollView>;
}

export function Account({ design: { theme, Scene }, reduced, back, visit, signIn }: ScreenProps & {
  visit?: () => void; signIn?: () => void;
}) {
  return <ScrollView contentContainerStyle={s.page}>
    <Back theme={theme} onPress={back} />
    <Scene kind="community" reduced={reduced} height={190} />
    <Type role="display" theme={theme}>{visit ? 'Welcome back.' : 'Your account'}</Type>
    <Type theme={theme}>This preview uses sample data. Your private account stays separate.</Type>
    {visit ? <>
      <Type theme={theme} color={theme.muted}>Visit Alex’s example week to explore saved workouts, progress and a small group.</Type>
      <Action theme={theme} label="Visit sample account" onPress={visit} />
    </> : <Action theme={theme} label="Keep exploring" onPress={back} />}
    {signIn && <Action theme={theme} kind="outline" label="Open Form sign-in" onPress={signIn} />}
    <Type theme={theme} color={theme.muted} role="caption">No login is needed here. Changes in the preview clear on reload.</Type>
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { paddingHorizontal: v3.space.s22, paddingTop: v3.space.s8, paddingBottom: v3.space.s36, gap: v3.space.s18, flexGrow: 1 },
  row: { flexDirection: 'row', gap: v3.space.s14, alignItems: 'center', minHeight: v3.size.pt64, paddingVertical: v3.space.s12, borderBottomWidth: StyleSheet.hairlineWidth },
  fill: { flex: 1 },
});
