// The conversation. Everything about a message happens under that message: its replies, its settings and its Undo.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { Composer } from './Composer';
import { GROUPS, ME, MOVES, MY_WORKOUTS, setsOf, type Message } from './data';
import type { Action, Flow, MuteLength } from './model';
import type { Go, Send, Sheet } from './nav';
import { ExerciseCard, QuestionCard, WorkoutCard } from './Shared';
import { color, radius, size, space } from './tokens';
import { Arrive, IconButton, Link, T } from './ui';

export const MUTE: Record<MuteLength, { pick: string; now: string }> = {
  hour: { pick: 'For 1 hour', now: 'Muted for 1 hour' }, morning: { pick: 'Until tomorrow', now: 'Muted until tomorrow morning' }, always: { pick: 'Until I turn it on', now: 'Muted until you turn it on' },
};

type RowProps = { m: Message; s: Flow; send: Send; go: Go; sheet: (x: Sheet) => void; onReply: (text?: string) => void; /** This row is about to get taller. */ onGrow: () => void };
function Row({ m, s, send, go, sheet, onReply, onGrow }: RowProps) {
  const [menu, setMenu] = useState(false), mine = m.from === ME, open = s.openReplies.includes(m.id), a = m.attach;
  const reported = s.reported[m.id], hidden = s.hiddenPeople.includes(m.from), looking = s.shown.includes(m.id);
  if (s.removed[m.id]) return <View style={r.gone}><T as="small" tone="soft" live>You removed your message.</T><Link testID={`unremove-${m.id}`} label="Undo" icon="undo-2" onPress={() => send({ do: 'remove', id: m.id, removed: false })} /></View>;
  if ((reported || hidden) && !looking) {
    return (
      <Arrive style={r.gone}>
        <T as="small" live>{reported ? `You reported this message from ${m.from}, so it's hidden for you.` : `${m.from} is muted, so this message is hidden.`}</T>
        {reported ? <T as="small" tone="soft">{`${GROUPS.find((g) => g.id === s.group)!.runBy} will look at it. ${m.from} isn't told who reported it.`}</T> : null}
        <View style={r.links}>
          <Link testID={`show-${m.id}`} label="Show it" onPress={() => send({ do: 'show', id: m.id, show: true })} />
          {reported ? <Link testID={`unreport-${m.id}`} label="Take back report" icon="undo-2" onPress={() => send({ do: 'report', id: m.id, reason: null })} /> : null}
          {hidden ? <Link testID={`unhide-${m.from}`} label={`Unmute ${m.from}`} onPress={() => send({ do: 'hidePerson', who: m.from, hide: false })} /> : <Link testID={`hide-${m.from}`} label={`Mute ${m.from} too`} onPress={() => send({ do: 'hidePerson', who: m.from, hide: true })} />}
        </View>
      </Arrive>
    );
  }
  const did = a?.kind === 'exercise' ? `I tried this today: ${setsOf(a)}. ` : a?.kind === 'workout' ? 'I did this one today. ' : '';
  const card = { m, s, send, go, onTell: () => onReply(did) }, seen = m.replies.filter((x) => !s.hiddenPeople.includes(x.from));
  return (
    <View style={r.message}>
      <View style={mine && !a && r.mine}>
        <View style={r.who}><T as="smallStrong">{m.from}</T><T as="small" tone="soft">{m.edited ? `${m.when}, edited` : m.when}</T></View>
        {m.text ? <T as={a?.kind === 'question' ? 'strong' : 'body'}>{m.text}</T> : null}
      </View>
      {a?.kind === 'exercise' ? <ExerciseCard {...card} a={a} /> : a?.kind === 'workout' ? <WorkoutCard {...card} a={a} /> : a?.kind === 'question' ? <QuestionCard {...card} a={a} /> : null}
      <View style={r.foot}>
        <Link testID={`reply-${m.id}`} label="Reply" a11y={`Reply to ${mine ? 'your message' : m.from}`} onPress={() => onReply()} />
        {seen.length ? <Link testID={`replies-${m.id}`} label={seen.length === 1 ? '1 reply' : `${seen.length} replies`} icon={open ? 'chevron-up' : 'chevron-down'} expanded={open} onPress={() => { onGrow(); send({ do: 'replies', id: m.id }); }} /> : null}
        {a?.kind === 'question' && a.about ? <Link testID={`about-${m.id}`} label={`See the ${MOVES[a.about.move].name.toLowerCase()}`} icon="play" onPress={() => go({ at: 'exercise', id: m.id })} /> : null}
        <View style={r.grow} />
        <IconButton testID={`more-${m.id}`} name={menu ? 'x' : 'ellipsis'} label={menu ? 'Close options' : `Options for ${mine ? 'your message' : `${m.from}'s message`}`} tone="soft" expanded={menu} onPress={() => { onGrow(); setMenu(!menu); }} />
      </View>
      {menu ? (
        <Arrive style={r.links}>
          {mine ? <>
            {a?.kind === 'question' ? null : <Link testID={`edit-${m.id}`} label="Edit" icon="pencil" onPress={() => { setMenu(false); send({ do: 'draft', patch: { text: m.text, editing: m.id, replyTo: null, attach: null } }); }} />}
            <Link testID={`remove-${m.id}`} label="Remove" icon="trash-2" onPress={() => { setMenu(false); send({ do: 'remove', id: m.id, removed: true }); }} />
          </> : <>
            <Link testID={`mute-${m.from}`} label={`Mute ${m.from}`} icon="eye-off" onPress={() => { setMenu(false); send({ do: 'hidePerson', who: m.from, hide: true }); }} />
            <Link testID={`report-${m.id}`} label="Report message" icon="flag" onPress={() => { setMenu(false); sheet({ at: 'report', id: m.id }); }} />
          </>}
        </Arrive>
      ) : null}
      {open && seen.length ? (
        <Arrive style={r.replies}>
          {seen.map((x) => <View key={x.id}><View style={r.who}><T as="smallStrong">{x.from}</T><T as="small" tone="soft">{x.when}</T></View><T>{x.text}</T></View>)}
        </Arrive>
      ) : null}
    </View>
  );
}

/** When nobody is writing: say so plainly, and offer something of your own to begin with. A tap here sends nothing. */
function Quiet({ s, send, sheet, since }: { s: Flow; send: Send; sheet: (x: Sheet) => void; since?: string }) {
  const g = GROUPS.find((x) => x.id === s.group)!, { from: _from, ...monday } = MY_WORKOUTS[0];
  return (
    <View style={r.quiet}>
      <T as="head" heading>{since ? `Quiet since ${since}` : 'Nobody has written yet'}</T>
      <T tone="soft">{since ? 'That happens. If you want to start something, here are three easy ways.' : `You, ${g.people.join(' and ')} have joined. If you want to go first, here are three easy ways.`}</T>
      <View>
        <Link testID="start-workout" icon="list-checks" label="Share the workout you did on Monday" onPress={() => send({ do: 'draft', patch: { attach: monday, text: 'This is what I did on Monday.' } })} />
        <Link testID="start-question" icon="circle-question-mark" label="Ask what others would do" onPress={() => sheet({ at: 'question' })} />
        <Link testID="start-exercise" icon="dumbbell" label="Share an exercise you like" onPress={() => sheet({ at: 'exercise' })} />
      </View>
      <T as="small" tone="soft">You can look it over before it goes to the group.</T>
    </View>
  );
}

export function Chat({ s, send, go, sheet, top, bottom, openMute, openAt }: { s: Flow; send: Send; go: Go; sheet: (x: Sheet) => void; top: number; bottom: number; openMute?: boolean; /** Begin at this message instead of the first new one. */ openAt?: string }) {
  const g = GROUPS.find((x) => x.id === s.group)!, list = s.messages[s.group], muted = s.muted[s.group], still = useReduceMotion();
  const [bell, setBell] = useState(!!openMute), scroll = useRef<ScrollView | null>(null), rows = useRef<Record<string, number>>({}), first = useRef(true);
  /** Where the conversation opens: at the first message you have not seen, else at its end. */
  const begin = useRef(openAt ?? (s.seen.includes(g.id) ? undefined : g.newFrom));
  /** Set just before something at the very end grows, so it is not left under the message box. */
  const stick = useRef(!begin.current);
  const last = list[list.length - 1]?.id;
  const act = useCallback((x: Action) => { if ('id' in x && x.id === last) stick.current = true; send(x); }, [last, send]);
  const toMessage = (id: string) => { const y = rows.current[id]; if (y !== undefined && id !== last) scroll.current?.scrollTo({ y: Math.max(0, y - space.l), animated: !still }); else stick.current = true; };
  const reply = (id: string, text = '') => { send({ do: 'draft', patch: { replyTo: id, editing: null, attach: null, text } }); toMessage(id); };
  const write: Send = (x) => { const d = s.drafts[s.group], to = d.replyTo ?? d.editing; send(x); if (x.do === 'send' && to) setTimeout(() => toMessage(to), 0); };
  useEffect(() => { if (first.current) return; stick.current = true; scroll.current?.scrollToEnd({ animated: !first.current && !still }); }, [last, still]);
  const unread = g.newFrom && !s.seen.includes(g.id) ? list.filter((m) => m.from !== ME).slice(list.findIndex((m) => m.id === g.newFrom)).length : 0;
  const days = useMemo(() => new Set(list.filter((m, i) => m.day !== list[i - 1]?.day).map((m) => m.id)), [list]);
  const wrote = list.some((m) => m.from === ME && !s.removed[m.id]);
  return (
    <View style={[r.screen, { paddingTop: top }]}>
      <View style={r.header}>
        <IconButton testID="to-groups" name="chevron-left" label="All groups" onPress={() => { send({ do: 'open', group: g.id }); go({ at: 'groups' }); }} />
        <View style={r.grow}><Link testID="to-group" label={g.name} a11y={`${g.name}, group settings`} tone="ink" after="chevron-right" onPress={() => go({ at: 'group' })} /></View>
        <IconButton testID="bell" name={muted ? 'bell-off' : 'bell'} label={muted ? MUTE[muted].now : 'Mute this group'} expanded={bell} onPress={() => setBell(!bell)} />
      </View>
      {muted && !bell ? <View style={r.strip}><T as="small" tone="soft" style={r.grow} live>{MUTE[muted].now}</T><Link testID="unmute" label="Turn on" onPress={() => send({ do: 'mute', length: null })} /></View> : null}
      {bell ? (
        <Arrive style={r.bell}>
          <T as="smallStrong">Mute this group</T>
          <View style={r.links}>
            {(Object.keys(MUTE) as MuteLength[]).map((k) => <Link key={k} testID={`mute-${k}`} label={MUTE[k].pick} icon={muted === k ? 'check' : undefined} onPress={() => { send({ do: 'mute', length: k }); setBell(false); }} />)}
            {muted ? <Link testID="mute-off" label="Turn on now" onPress={() => { send({ do: 'mute', length: null }); setBell(false); }} /> : null}
          </View>
          <T as="small" tone="soft">Messages still arrive here. Your phone just stays silent.</T>
        </Arrive>
      ) : null}
      <ScrollView ref={scroll} testID="messages" style={r.grow} contentContainerStyle={r.list} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => { if (begin.current) { const y = rows.current[begin.current]; if (y === undefined) return; scroll.current?.scrollTo({ y, animated: false }); begin.current = undefined; first.current = false; return; } if (stick.current) { scroll.current?.scrollToEnd({ animated: !first.current && !still }); stick.current = false; } first.current = false; }}>
        {list.map((m) => (
          <View key={m.id} onLayout={(e) => { rows.current[m.id] = e.nativeEvent.layout.y; }}>
            {days.has(m.id) ? <View style={r.day}><T as="smallStrong" tone="soft">{m.day}</T>{unread && m.id === g.newFrom ? <T as="smallStrong" tone="accent">{`${unread} new`}</T> : null}</View> : null}
            <Row m={m} s={s} send={act} go={go} sheet={sheet} onReply={(text) => reply(m.id, text)} onGrow={() => { if (m.id === last) stick.current = true; }} />
          </View>
        ))}
        {!list.length || (g.quiet && !wrote) ? <Quiet s={s} send={send} sheet={sheet} since={g.quiet} /> : null}
      </ScrollView>
      <Composer s={s} send={write} sheet={sheet} bottom={bottom} />
    </View>
  );
}

const r = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper }, grow: { flex: 1 },
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs },
  strip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, backgroundColor: color.quiet },
  bell: { paddingHorizontal: space.xl, paddingVertical: space.m, backgroundColor: color.quiet },
  list: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: space.xl, paddingBottom: space.s, gap: space.m },
  day: { flexDirection: 'row', justifyContent: 'center', gap: space.s, paddingBottom: space.m, paddingTop: space.s },
  message: { gap: space.s }, who: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s, alignItems: 'baseline' },
  mine: { alignSelf: 'flex-end', maxWidth: size.textShare, backgroundColor: color.mine, borderRadius: radius.panel, paddingHorizontal: space.l, paddingVertical: space.m },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  replies: { marginLeft: size.replyInset, gap: space.m, paddingBottom: space.s },
  gone: { backgroundColor: color.quiet, borderRadius: radius.panel, paddingHorizontal: space.l, paddingVertical: space.m }, links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  quiet: { gap: space.s, paddingVertical: space.l },
});
