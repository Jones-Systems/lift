// Writing to one person and reading what came back, used wherever a layout leads to a conversation.
import { View } from 'react-native';
import { HELLOS, PEOPLE, type PersonId } from './data';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Enter, Link, Said, Txt, Write } from './ui';
import { StyleSheet } from 'react-native';
import { t } from '../../../variants/a/theme';

export function useHello(id: PersonId) {
  const { d, change, quiet } = useApi(), sent = d.hello[id], name = PEOPLE[id].name;
  return {
    sent, replied: d.answered.includes(id), name,
    send: (text: string) => change(`hello-${id}`, `Sent to ${name}.`, { hello: { ...d.hello, [id]: text } }),
    read: () => quiet({ answered: [...d.answered, id] }),
  };
}
/** The note you sent, and either the wait or the reply. */
export function Talk({ id, tone = c.mist, onAgain }: { id: PersonId; tone?: string; onAgain?: () => void }) {
  const { sent, replied, name, read } = useHello(id); if (!sent) return null;
  return (
    <View style={st.g12} testID="lc3-talk">
      <Enter style={s.mine}><Txt role="body" style={st.white}>{sent}</Txt></Enter>
      <Said at={`hello-${id}`} tone={tone} />
      {replied ? <Enter from="left" style={[s.theirs, { backgroundColor: tone }]}><Txt role="body">{PEOPLE[id].reply}</Txt></Enter>
        : <Txt role="body" style={st.soft}>{`${name} replies when it suits. Nobody sees whether a note was read.`}</Txt>}
      {replied ? (onAgain ? <Link label={`Write to ${name} again`} onPress={onAgain} testID="lc3-again" /> : null) : <Link label="Show the sample reply" icon="chevron-right" onPress={read} testID="lc3-reply" />}
    </View>
  );
}
export function WriteHello({ id, onDone, onCancel, tone, field }: { id: PersonId; onDone: () => void; onCancel: () => void; tone?: string; field?: string }) {
  const { send, name } = useHello(id);
  return <Write lines={HELLOS} placeholder={`Write to ${name}`} send="Send" onSend={(text) => { send(text); onDone(); }} onCancel={onCancel} tone={tone} field={field} />;
}
const g = t.space;
const s = StyleSheet.create({
  mine: { alignSelf: 'flex-end', maxWidth: z.sheetTall, backgroundColor: c.green, borderRadius: z.card, paddingHorizontal: g.s16, paddingVertical: g.s12 },
  theirs: { alignSelf: 'flex-start', maxWidth: z.sheetTall, borderRadius: z.card, paddingHorizontal: g.s16, paddingVertical: g.s12 },
});
