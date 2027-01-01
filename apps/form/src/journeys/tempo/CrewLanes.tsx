import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { Icon } from './Icon';
import { Fill, Pop, Squeeze, useSeen } from './motion';
import { crewFor, useExtras, type Member } from './store';
import { mist, s } from './tokens';
import { todayKit as t } from './today.tokens';
import { Quiet } from './todayHero';
import { T, useLayout } from './ui';

type Sent = { week: string; names: string[] };

/** One person's week: their name, how far they are, and a way to send encouragement. */
function Person({ member, index, seen, sent, send }: { member: Member; index: number; seen: boolean; sent: boolean; send(): void }) {
  const { large } = useLayout();
  const label = member.you ? 'You' : member.name;
  return <View style={[t.member, member.you && t.memberYou, large && t.memberLarge]}>
    <View accessible accessibilityLabel={`${label}, ${member.done} of ${member.target} workouts done`}>
      <T kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1}>{label}</T>
      <T kind="digit" maxFontSizeMultiplier={1.3} style={member.done >= member.target ? s.accent : s.soft}>{member.done} of {member.target}</T>
      <View style={t.parts}>{Array.from({ length: member.target }, (_, n) =>
        <View key={n} style={t.part}><Fill value={n < member.done ? 1 : 0} seen={seen} index={index + n * 2} style={t.partDone} /></View>)}</View>
    </View>
    {!member.you && <Squeeze accessibilityRole="button" accessibilityLabel={sent ? `Encouragement sent to ${label}` : `Encourage ${label}`}
      accessibilityHint={sent ? 'Shows Undo.' : undefined} onPress={send} style={t.send}>
      <Pop mark={sent} style={[t.sendFace, sent && t.sentFace]}>
        {sent && <Icon name="check" size={15} tint={mist.accent} />}
        <T kind="caption" maxFontSizeMultiplier={1.2} numberOfLines={1} style={sent && s.accent}>{sent ? 'Sent' : 'Encourage'}</T>
      </Pop>
    </Squeeze>}
  </View>;
}

/** The group's week, one person beside the next. Encouragement shows that it was sent, with Undo in the same line. */
export function CrewLanes({ j }: { j: Journey }) {
  const crew = crewFor(j);
  const { views, setView } = useExtras();
  const { large } = useLayout();
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const [latest, show] = useState<string>();
  if (!crew) return null;
  const week = j.week.days[0].iso;
  const kept = views.encouraged as Sent | undefined;
  const names = kept?.week === week ? kept.names : [];
  const save = (next: string[]) => setView('encouraged', { week, names: next } satisfies Sent);
  const send = (name: string) => {
    if (!names.includes(name)) save([...names, name]);
    show(name);
  };
  const recent = latest && names.includes(latest) ? latest : undefined;
  return <View style={t.crew}>
    <View style={t.crewHead}>
      <T kind="sub" accessibilityRole="header">{crew.name}</T>
      <View style={[t.crewSent, !!recent && t.crewUndo]}>
        <T kind="detail" style={s.soft} accessibilityLiveRegion="polite">{recent ? `Sent to ${recent}` : `${crew.done} of ${crew.target} workouts done`}</T>
        {recent && <Quiet label="Undo" spoken={`Undo encouragement to ${recent}`} onPress={() => { save(names.filter(name => name !== recent)); show(undefined); }} />}
      </View>
    </View>
    <View ref={ref} style={[t.crewRow, large && t.crewWrap]}>
      {crew.members.map((member, i) => <Person key={member.name} member={member} index={i} seen={seen} sent={names.includes(member.name)} send={() => send(member.name)} />)}
    </View>
  </View>;
}
