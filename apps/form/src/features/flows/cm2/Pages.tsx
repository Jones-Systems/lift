// The quieter pages round the conversation: a shared workout, a day of your plan, the group's settings and all groups.
import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { quietArt } from './art';
import { MUTE } from './Chat';
import { GROUPS, ME, MOVES, setsOf, weightOf, type DayId, type Workout } from './data';
import { findMessage, itemsOf, type Flow, type MuteLength, type Notify } from './model';
import type { Go, Route, Send } from './nav';
import { dayOf, PlanLine } from './PlanLine';
import { color, fade, radius, size, space } from './tokens';
import { Arrive, Button, Choice, Link, T, useScale } from './ui';

type Edges = { top: number; bottom: number };
type Base = Edges & { s: Flow; send: Send; go: Go };
function Page({ back, onBack, children, foot, top, bottom }: Edges & { back?: string; onBack?: () => void; children: ReactNode; foot?: ReactNode }) {
  return (
    <View style={[p.screen, { paddingTop: top }]}>
      {onBack ? <View style={p.header}><Link testID="page-back" icon="chevron-left" label={back ?? 'Back'} tone="ink" onPress={onBack} /></View> : null}
      <ScrollView style={p.grow} contentContainerStyle={[p.body, { paddingBottom: foot ? space.l : bottom + space.l }]}>{children}</ScrollView>
      {foot ? <View style={[p.foot, { paddingBottom: bottom + space.s }]}>{foot}</View> : null}
    </View>
  );
}

/** A full workout is named, listed and asked about. It never starts by itself. */
export function WorkoutPage({ id, s, send, go, top, bottom }: Base & { id: string }) {
  const m = findMessage(s, id)!, a = m.attach as Workout, out = s.leftOut[id] ?? [], add = s.added[id], left = itemsOf(s, id).length, { large } = useScale();
  const [open, setOpen] = useState<number | null>(null), seeDay = () => go({ at: 'day', day: add.day, from: { at: 'workout', id } });
  return (
    <Page top={top} bottom={bottom} back="Back to the chat" onBack={() => go({ at: 'chat' })} foot={(
      <>
        {add ? <PlanLine day={add.day} onDay={seeDay} onChange={(day) => send({ do: 'add', id, day })} onUndo={() => send({ do: 'unadd', id })} /> : <T>Do it now, or keep it for a day this week?</T>}
        <View style={p.acts}>
          <Button testID="workout-start" label="Start now" onPress={() => { send({ do: 'start', id }); go({ at: 'train', id }); }} style={p.act} />
          <Button testID="workout-add" kind="outline" icon={add ? 'check' : undefined} label={add ? 'In your plan' : 'Add to plan'} onPress={() => (add ? seeDay() : send({ do: 'add', id }))} style={p.act} />
        </View>
      </>
    )}>
      <View><T as="title" heading>{a.name}</T><T tone="soft">{`${m.from} shared this. About ${a.minutes} minutes.`}</T></View>
      <View>
        {a.items.map((i, n) => {
          const x = MOVES[i.move], gone = out.includes(n), on = open === n;
          return (
            <View key={i.move} style={on ? p.itemOpen : null}>
              <Pressable testID={`item-${n}`} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : n)} style={p.item}>
                {large ? null : <View style={[p.thumb, gone && p.off]}><Image source={quietArt[i.move]} resizeMode="contain" style={p.art} accessible={false} /></View>}
                <View style={p.grow}><T as="strong" tone={gone ? 'soft' : 'ink'}>{x.name}</T><T as="small" tone="soft">{gone ? 'Left out' : `${setsOf(i)}, ${x.last === null ? 'bodyweight' : `at your ${weightOf(x.last)}`}`}</T></View>
                <Icon name={on ? 'chevron-up' : 'chevron-down'} size={size.icon} color={color.soft} />
              </Pressable>
              {on ? (
                <Arrive style={p.detail}>
                  <T>{x.cue}</T>
                  {gone ? <Link testID={`leave-${n}`} label="Put it back" icon="undo-2" onPress={() => send({ do: 'leaveOut', id, index: n })} />
                    : left > 1 ? <Link testID={`leave-${n}`} label="Leave this one out" icon="minus" onPress={() => send({ do: 'leaveOut', id, index: n })} />
                    : <T as="small" tone="soft">This is the only one left.</T>}
                </Arrive>
              ) : null}
            </View>
          );
        })}
      </View>
    </Page>
  );
}

const Line = ({ name, note }: { name: string; note: string }) => <View style={p.line}><T>{name}</T><T as="small" tone="soft">{note}</T></View>;
export function DayPage({ day, from, s, send, go, top, bottom }: Base & { day: DayId; from: Route }) {
  const d = dayOf(day), here = Object.entries(s.added).filter(([, x]) => x.day === day), [taken, setTaken] = useState<string[]>([]), lost = taken.filter((id) => !s.added[id]);
  const titleOf = (id: string) => { const a = findMessage(s, id)!.attach; return a?.kind === 'workout' ? a.name : MOVES[itemsOf(s, id)[0].move].name; };
  return (
    <Page top={top} bottom={bottom} onBack={() => go(from)}>
      <T as="title" heading>{d.name}</T>
      {here.map(([id, x]) => {
        const m = findMessage(s, id)!, a = m.attach, whole = a?.kind === 'workout';
        return (
          <View key={id} style={p.added}>
            <T as="head">{titleOf(id)}</T><T as="small" tone="soft">{m.from === ME ? 'From your own message' : `From ${m.from}, in the group`}</T>
            {x.items.map((i) => <Line key={i.move} name={whole ? MOVES[i.move].name : `${setsOf(i)}, ${weightOf(MOVES[i.move].last)}`} note={whole ? `${setsOf(i)}, ${weightOf(MOVES[i.move].last)}` : a?.kind === 'exercise' && a.tip ? a.tip : MOVES[i.move].cue} />)}
            <Link testID={`take-out-${id}`} label={`Take out of ${d.name}`} onPress={() => { setTaken([...taken, id]); send({ do: 'unadd', id }); }} />
          </View>
        );
      })}
      {lost.map((id) => <Arrive key={id} style={p.added}><T as="small" live>{`${titleOf(id)} is out of ${d.name}.`}</T><Link testID={`put-back-${id}`} label="Undo" icon="undo-2" onPress={() => send({ do: 'add', id, day })} /></Arrive>)}
      {d.plan ? <View><T as="head">{d.plan}</T><T as="small" tone="soft">Already in your plan</T>{d.items.map((i) => <Line key={i.move} name={MOVES[i.move].name} note={`${setsOf(i)}, ${weightOf(MOVES[i.move].last)}`} />)}</View> : null}
      {!d.plan && !here.length && !lost.length ? <T tone="soft">Nothing planned.</T> : null}
    </Page>
  );
}

const NOTIFY: Record<Notify, readonly [string, string]> = { all: ['Every message', 'One notification each time'], replies: ['Only replies to me', 'And answers to my questions'], none: ['Nothing', 'Look in when you feel like it'] };
export function GroupPage({ s, send, go, top, bottom }: Base) {
  const g = GROUPS.find((x) => x.id === s.group)!, muted = s.muted[g.id], [who, setWho] = useState<string | null>(null), [leaving, setLeaving] = useState(false), off = !!who && s.hiddenPeople.includes(who);
  return (
    <Page top={top} bottom={bottom} back="Back to the chat" onBack={() => go({ at: 'chat' })}>
      <View><T as="title" heading>{g.name}</T><T tone="soft">{`${g.count} people. ${g.runBy} ${g.runBy.includes(' and ') ? 'look' : 'looks'} after it.`}</T></View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Tell me about">
        <T as="head" heading>Tell me about</T>
        {(Object.keys(NOTIFY) as Notify[]).map((k) => <Choice key={k} testID={`notify-${k}`} label={NOTIFY[k][0]} note={NOTIFY[k][1]} chosen={s.notify[g.id] === k} onPress={() => send({ do: 'notify', value: k })} />)}
      </View>
      <View>
        <T as="head" heading>{muted ? MUTE[muted].now : 'Mute for a while'}</T>
        <View style={p.wrap}>{muted ? <Link testID="group-unmute" label="Turn on now" onPress={() => send({ do: 'mute', length: null })} /> : (Object.keys(MUTE) as MuteLength[]).map((k) => <Link key={k} testID={`group-mute-${k}`} label={MUTE[k].pick} onPress={() => send({ do: 'mute', length: k })} />)}</View>
      </View>
      <View>
        <T as="head" heading>People who write here</T><T as="small" tone="soft">Tap a name to mute someone. They are not told.</T>
        <View style={p.wrap}>{g.people.map((n) => <Link key={n} testID={`person-${n}`} label={s.hiddenPeople.includes(n) ? `${n}, muted` : n} tone={s.hiddenPeople.includes(n) ? 'soft' : 'ink'} expanded={who === n} onPress={() => setWho(who === n ? null : n)} />)}</View>
        {who ? <Arrive key={who} style={p.added}><T>{off ? `${who}'s messages are hidden for you.` : `Hide messages from ${who}?`}</T><Link testID="person-mute" label={off ? `Unmute ${who}` : `Mute ${who}`} onPress={() => send({ do: 'hidePerson', who, hide: !off })} /></Arrive> : null}
      </View>
      {leaving ? (
        <Arrive style={p.added}>
          <T>{`Leave ${g.name}? What you added to your plan stays. You can rejoin from your groups.`}</T>
          <View style={p.wrap}><Link testID="leave-yes" label="Leave" tone="accent" onPress={() => { send({ do: 'membership', group: g.id, left: true }); go({ at: 'groups' }); }} /><Link testID="leave-no" label="Stay" onPress={() => setLeaving(false)} /></View>
        </Arrive>
      ) : <Link testID="leave" label="Leave this group" tone="soft" onPress={() => setLeaving(true)} />}
    </Page>
  );
}

export function GroupsPage({ s, send, go, top, bottom }: Base) {
  return (
    <Page top={top + space.l} bottom={bottom}>
      <T as="title" heading>Your groups</T>
      {GROUPS.map((g) => {
        if (s.left.includes(g.id)) return <View key={g.id} style={p.added}><T as="small" live>{`You left ${g.name}.`}</T><Link testID={`rejoin-${g.id}`} label="Rejoin" icon="undo-2" onPress={() => send({ do: 'membership', group: g.id, left: false })} /></View>;
        const list = s.messages[g.id].filter((m) => !s.removed[m.id] && !s.reported[m.id] && !s.hiddenPeople.includes(m.from)), last = list[list.length - 1];
        const fresh = g.newFrom && !s.seen.includes(g.id) ? g.messages.length - g.messages.findIndex((m) => m.id === g.newFrom) : 0;
        return (
          <Pressable key={g.id} testID={`group-${g.id}`} accessibilityRole="button" onPress={() => { send({ do: 'open', group: g.id }); go({ at: 'chat' }); }} style={({ pressed }) => [p.group, pressed && p.pressed]}>
            <View style={p.groupTop}>
              <View style={p.grow}><T as="head">{g.name}</T></View>
              {s.muted[g.id] ? <Icon name="bell-off" size={size.iconSmall} color={color.soft} accessibilityLabel="Muted" /> : null}
              {fresh ? <T as="smallStrong" tone="accent">{`${fresh} new`}</T> : null}
            </View>
            <T tone="soft" lines={2}>{last ? `${last.from}: ${last.text || 'shared something'}` : 'Nobody has written yet'}</T>
            <T as="small" tone="soft">{!last ? `${g.count} people` : last.when === 'Now' ? 'Just now' : last.day === 'Today' ? `Today, ${last.when}` : last.day}</T>
          </Pressable>
        );
      })}
    </Page>
  );
}

const p = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper }, grow: { flex: 1 }, header: { minHeight: size.header, justifyContent: 'center', paddingHorizontal: space.m },
  body: { paddingHorizontal: space.xl, gap: space.xl }, foot: { paddingHorizontal: space.xl, paddingTop: space.m, gap: space.s },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s }, act: { flexGrow: 1, flexBasis: size.half }, wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  item: { minHeight: size.setTall, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.s }, itemOpen: { backgroundColor: color.quiet, borderRadius: radius.panel, marginHorizontal: -space.m, paddingHorizontal: space.m }, off: { opacity: fade.off }, thumb: { backgroundColor: color.quiet, borderRadius: radius.control, padding: space.xs }, art: { width: size.setTall, height: size.setTall }, detail: { paddingBottom: space.s },
  line: { paddingTop: space.m }, added: { backgroundColor: color.quiet, borderRadius: radius.panel, padding: space.l },
  group: { gap: space.xs, paddingVertical: space.s, borderRadius: radius.control }, groupTop: { flexDirection: 'row', alignItems: 'center', gap: space.s }, pressed: { backgroundColor: color.quietDown },
});
