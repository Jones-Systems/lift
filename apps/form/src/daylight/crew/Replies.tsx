// Replies under a shared workout: typed freely, set in under what they answer, all the same size. Only your own are colored. Two show, then the rest fold.
import { useState } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Link } from './parts';
import { useCrew, type Reply } from './people';
import { Write } from './Say';
import { box, round } from './tokens';

export function Replies({ to, from, given = [] }: { /** The shared workout it belongs to. */ to: string; /** Who shared it. */ from: string; given?: readonly Reply[] }) {
  const { change } = useForm(), { kept, keep, around } = useCrew(), styles = useStyles(), [open, setOpen] = useState(false), [writing, setWriting] = useState(false), [mineOpen, setMineOpen] = useState<string | null>(null);
  const here = new Set([...around.map((p) => p.name), 'You']), all = [...given, ...kept.replies.filter((r) => r.to === to)].filter((r) => here.has(r.from)), mine = all.filter((r) => r.from === 'You');
  // Your own new reply stays in view even while the others are folded.
  const shown = open ? all : [...all.slice(0, box.reply), ...mine.filter((r) => all.indexOf(r) >= box.reply)], more = all.length - shown.length;
  const send = (text: string) => { change('Your reply is in.', (f) => { const was = (f.areas.crew?.replies as typeof kept.replies | undefined) ?? []; return { ...f, areas: { ...f.areas, crew: { ...f.areas.crew, replies: [...was, { id: `mine-${was.length}-${to}`, to, from: 'You', text }] } } }; }); setWriting(false); };
  return <View testID={`replies-${to}`} style={styles.all}>
    {shown.map((r) => r.from === 'You' ? <Tap key={r.id} testID={`my-${r.id}`} open={mineOpen === r.id} label={`You: ${r.text}`} hint="Shows a way to delete it" onPress={() => setMineOpen(mineOpen === r.id ? null : r.id)} style={[styles.reply, styles.own]}><Txt role="meta" tone="soft">You</Txt><Txt>{r.text}</Txt>{mineOpen === r.id ? <Link icon="trash-2" tone="stop" label="Delete" testID={`delete-${r.id}`} onPress={() => keep({ replies: kept.replies.filter((x) => x.id !== r.id) }, 'Your reply is gone.')} /> : null}</Tap> : <View key={r.id} style={styles.reply}><Txt role="meta" tone="soft">{r.from}</Txt><Txt>{r.text}</Txt></View>)}
    {more > 0 || (open && all.length > box.reply) ? <Link testID={`more-${to}`} label={open ? 'Fold them' : `${more} more ${more === 1 ? 'reply' : 'replies'}`} tone="soft" onPress={() => setOpen(!open)} /> : null}
    {writing ? <Write testID={`write-${to}`} label={`Reply to ${from}`} sample="That is a good one. I will try it" onSend={send} />
      : <Link testID={`reply-${to}`} icon="message-square" label="Reply" spoken={`Reply to ${from}`} onPress={() => setWriting(true)} />}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  all: { gap: space.s8 }, reply: { borderRadius: round.field, paddingLeft: space.s16, paddingRight: space.s16, paddingVertical: space.s8, backgroundColor: c.panel, alignSelf: 'flex-start', maxWidth: '100%' }, own: { backgroundColor: c.chosen },
}));
