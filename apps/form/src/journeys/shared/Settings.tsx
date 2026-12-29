import React, { useState } from 'react';
import { Platform, Pressable, Switch, View } from 'react-native';
import type { Journey } from '../model';
import { Action, Choice, Copy, Link, Row, Screen, useColors, Well } from './ui';
import { credit } from './Player';
import { s } from './tokens';

function Toggle({ harbor, label, detail, value, onChange }: {
  harbor: boolean; label: string; detail?: string; value: boolean; onChange(next: boolean): void;
}) {
  const p = useColors();
  // Browsers color an active thumb teal unless told otherwise. Phones ignore this name.
  const thumb = harbor && Platform.OS === 'web' ? { activeThumbColor: p.white } : null;
  // On Harbor the words beside a switch are part of it.
  if (harbor) return <View style={[s.list, { borderBottomColor: p.rule }]}>
    <Pressable accessible={false} tabIndex={-1} onPress={() => onChange(!value)} style={[s.fill, s.tiny]}>
      <Copy variant="action">{label}</Copy>
      {detail && <Copy variant="note" muted>{detail}</Copy>}
    </Pressable>
    <Switch {...thumb} accessibilityLabel={label} value={value} trackColor={{ true: p.action, false: p.rule }} onValueChange={onChange} />
  </View>;
  return <Row label={label} detail={detail} trailing={<Switch {...thumb} accessibilityLabel={label} value={value}
    trackColor={{ true: p.action, false: p.rule }} onValueChange={onChange} />} />;
}

export function Settings({ j, temporary }: { j: Journey; temporary: boolean }) {
  const { data } = j;
  const { prefs, updatePrefs, account, sample } = data;
  const [reset, confirm] = useState(false);
  const title = j.variant === 'harbor' ? 'Harbor' : 'Tempo';
  return <Screen title="Settings" kicker={'Form · ' + title} onBack={j.back}>
    {account && <View>
      <Row icon="person" label={data.name || 'Your account'} detail="Profile and training preferences" onPress={account.profile ?? account.settings} />
      <Row icon="options" label="Account settings" detail="Access, privacy and sign out" onPress={account.settings} />
      {account.body && <Row icon="person" label="Body assessment" onPress={account.body} />}
      {account.community && <Row icon="rings" label="Community" onPress={account.community} />}
      {account.activity && <Row icon="motion" label="Activity" onPress={account.activity} />}
    </View>}
    {sample && <Well tint>
      <Copy variant="title">{title}</Copy>
      <Copy>{temporary ? 'Temporary preview. Closing this view will clear your sample changes.' :
        'Sample workouts stay on this device, separate from your account and the other design.'}</Copy>
      {j.compare && <Action tint label="Compare designs" icon="swap" onPress={j.compare} disabled={data.locked} />}
    </Well>}
    <View style={s.stack}>
      <Copy variant="heading">During a workout</Copy>
      {sample ? <View style={s.wrap}>
        <Choice label="Pounds" selected={prefs.unit === 'lb'} onPress={() => updatePrefs({ unit: 'lb' })} />
        <Choice label="Kilograms" selected={prefs.unit === 'kg'} onPress={() => updatePrefs({ unit: 'kg' })} />
      </View> : account && <Row label="Units and detail" detail={prefs.unit + ' · ' + (prefs.advanced ? 'Advanced' : 'Basic')} onPress={account.settings} />}
      <Copy variant="label">Default rest between sets</Copy>
      <View style={s.wrap}>{[30, 45, 60, 90, 120].map(n => <Choice key={n} label={n + ' s'}
        selected={prefs.restSeconds === n} onPress={() => updatePrefs({ restSeconds: n })} />)}</View>
      <Copy muted variant="note">Applies to new workouts unless the plan includes its own rest time.</Copy>
      <Toggle harbor={j.variant === 'harbor'} label="Spoken cues" detail="Hear your pinned reminder as a set begins." value={prefs.speak}
        onChange={speak => updatePrefs({ speak })} />
      {prefs.speak && <View style={s.wrap}>{[0.75, 1, 1.25].map(rate => <Choice key={rate}
        label={rate + '×'} selected={prefs.rate === rate} onPress={() => updatePrefs({ rate })} />)}</View>}
      {sample && <Toggle harbor={j.variant === 'harbor'} label="Advanced details" value={prefs.advanced} detail="More training context and cue playback options."
        onChange={advanced => updatePrefs({ advanced })} />}
    </View>
    <View>
      <Copy variant="heading">Reading & motion</Copy>
      <Toggle harbor={j.variant === 'harbor'} label="Larger text" detail="Give text and controls more room." value={prefs.largeText}
        onChange={largeText => updatePrefs({ largeText })} />
      <Toggle harbor={j.variant === 'harbor'} label="Reduce motion" detail="Step through poses manually. The system setting always takes priority."
        value={prefs.reducedMotion} onChange={reducedMotion => updatePrefs({ reducedMotion })} />
      <Row icon="book" label="Why movement matters" detail="Research and sources" onPress={() => j.go('evidence')} />
    </View>
    {sample && (reset ? <Well>
      <Copy variant="heading">Reset this sample?</Copy>
      <Copy>Clear your changes and any unfinished workout in this {title} example. Your other examples stay as they are.</Copy>
      <Action label="Reset this sample" destructive disabled={data.locked} onPress={sample.reset} />
      <Link label="Keep changes" onPress={() => confirm(false)} />
    </Well> : <Link icon="replay" label="Reset this sample" destructive onPress={() => confirm(true)} />)}
    {account && <Copy muted variant="note">Playback and display choices last for this visit. Account settings use your saved preferences.</Copy>}
    {j.variant === 'harbor' && <Copy muted variant="micro">{credit}</Copy>}
  </Screen>;
}
