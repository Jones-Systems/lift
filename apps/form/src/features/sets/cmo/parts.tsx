// What the versions share about a single part: what it does before it is on, and the way out on its own page.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Page, useApp } from './app';
import { blocked, isOn, part, PARTS, saved, type Levels, type PartId, type State } from './model';
import { Invite, Needs } from './shared';
import { Btn, Changed, T, useX } from './ui';

/** Changing every part at once, from the foot of a long page. The page then shows its top, where the change and its Undo are. */
export function useAll() {
  const { act } = useApp(), [jump, setJump] = useState(0);
  const top = () => setJump((n) => n + 1);
  return { jump: String(jump), top, all: (level: Levels, text: string) => { act({ type: 'all', level, text }); top(); } };
}

export const keptWords = (id: PartId) => part(id).kept.replace(/^Your/, 'your');
export const noticeWords = (id: PartId) => { const n = part(id).notices; return n ? `Up to ${n} ${n === 1 ? 'notice' : 'notices'} a week` : 'No notices'; };

/** What a part does, where it will show, how often it may send something, and what is kept: all before it is on. */
export function About({ id, small }: { id: PartId; small?: boolean }) {
  const { s } = useApp(), x = useX(), p = part(id);
  return (
    <View style={x('gap-6')}>
      <T k={small ? 'body' : 'head'}>{p.does}</T>
      <T k="small" c="soft">{`${p.shows}. ${noticeWords(id)}.`}</T>
      {saved(s, id) ? <T k="small" c="soft">{`Kept from before: ${keptWords(id)}.`}</T> : null}
    </View>
  );
}

/** On a part's own page: one way out when it is on, and what is kept and one way back when it is off. */
export function OwnPage({ id, off, on, offText, children }: { id: PartId; off: string; on: string; offText?: string; children?: ReactNode }) {
  const { s, act, go } = useApp(), x = useX(), here = isOn(s, id) && !blocked(s, id), just = s.last?.parts.includes(id) ? s.last : null;
  if (here) return (
    <View style={x('gap-14')}>
      {just ? <Changed text={just.text} onUndo={() => act({ type: 'undo' })} /> : null}
      {children}
      <Btn kind="line" testID="cmo-own-off" label={off} style={x('start')} onPress={() => act({ type: 'set', part: id, level: 'off', text: offText })} />
    </View>
  );
  return (
    <View style={x('gap-16')}>
      {just ? <Changed text={just.text} note={saved(s, id) ? `Kept: ${keptWords(id)}.` : undefined} onUndo={() => act({ type: 'undo' })} /> : null}
      <About id={id} />
      {blocked(s, id) ? <Invite onJoined={() => act({ type: 'set', part: id, level: 'on' })} /> : <Btn kind="quiet" testID="cmo-own-on" label={on} style={x('start')} onPress={() => act({ type: 'set', part: id, level: 'on' })} />}
      <Btn kind="word" label="See what is saved" onPress={() => go('saved')} />
    </View>
  );
}

/** The parts with a line on Today. Reminders has one only when the phone does not send notices. */
export const todayPieces = (s: State) => PARTS.filter((p) => isOn(s, p.id) && (p.place === 'today' || (p.id === 'reminders' && s.access.notices === 'no')));
export const pieceWords = (id: PartId) => (id === 'reminders' ? { title: 'Next lifting day', line: 'Friday, 7:30 am', act: 'Change' } : part(id));
export { Needs, Page };
