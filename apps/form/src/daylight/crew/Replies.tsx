// Replies under a shared workout: typed freely, set in under what they answer, all the same size. Only your own are colored. Two show, then the rest fold.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Field, IconButton, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Link } from './parts';
import { useCrew, type Reply } from './people';
import { box, round } from './tokens';

export function Replies({ to, from, given = [] }: { /** The shared workout it belongs to. */ to: string; /** Who shared it. */ from: string; given?: readonly Reply[] }) {
  const { change } = useForm(), { kept, pals } = useCrew(), styles = useStyles(), [open, setOpen] = useState(false), [writing, setWriting] = useState(false), [words, setWords] = useState('');
  const here = new Set([...pals.map((p) => p.name), 'You']), all = [...given, ...kept.replies.filter((r) => r.to === to)].filter((r) => here.has(r.from)), mine = all.filter((r) => r.from === 'You');
  // Your own new reply stays in view even while the others are folded.
  const shown = open ? all : [...all.slice(0, box.reply), ...mine.filter((r) => all.indexOf(r) >= box.reply)], more = all.length - shown.length;
  const send = () => { const text = words.trim(); if (!text) return; change('Your reply is in.', (f) => { const was = (f.areas.crew?.replies as typeof kept.replies | undefined) ?? []; return { ...f, areas: { ...f.areas, crew: { ...f.areas.crew, replies: [...was, { id: `mine-${was.length}`, to, from: 'You', text }] } } }; }); setWords(''); setWriting(false); };
  return <View testID={`replies-${to}`} style={styles.all}>
    {shown.map((r) => <View key={r.id} style={[styles.reply, r.from === 'You' && styles.own]}><Txt role="meta" tone="soft">{r.from}</Txt><Txt>{r.text}</Txt></View>)}
    {more > 0 || (open && all.length > box.reply) ? <Link testID={`more-${to}`} label={open ? 'Fold them' : `${more} more ${more === 1 ? 'reply' : 'replies'}`} tone="soft" onPress={() => setOpen(!open)} /> : null}
    {writing ? <View style={styles.write}><View style={styles.grow}><Field hideLabel autoFocus label={`Reply to ${from}`} placeholder={`Reply to ${from}`} value={words} onChangeText={setWords} onSubmitEditing={send} testID={`write-${to}`} /></View>{words.trim() ? <IconButton icon="send" label="Send" testID={`send-${to}`} onPress={send} /> : <IconButton bare icon="x" label="Stop writing" onPress={() => setWriting(false)} />}</View>
      : <Link testID={`reply-${to}`} icon="message-square" label="Reply" spoken={`Reply to ${from}`} onPress={() => setWriting(true)} />}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1 }, all: { gap: space.s8 }, reply: { borderRadius: round.field, paddingLeft: space.s16, paddingRight: space.s16, paddingVertical: space.s8, backgroundColor: c.panel, alignSelf: 'flex-start', maxWidth: '100%' }, own: { backgroundColor: c.chosen },
  write: { flexDirection: 'row', gap: space.s8, alignItems: 'center' },
}));
