// The one set of number controls of the clinical takes: every number of a movement side by side, and one large less and
// more under them for whichever is chosen. It stays at the foot of the screen, so nothing moves while the numbers change.
import { Box, Ico, T, Tap, useLook, useRoom } from './kit';

export type DialField<K extends string> = { id: K; name: string; value: string; low?: boolean; high?: boolean };
export function Dial<K extends string>({ fields, on, pick, step, effect, id = 'tbw-dial' }: { fields: readonly DialField<K>[]; on: K; pick: (id: K) => void; step: (id: K, by: 1 | -1) => void; /** What the last change did, in a few words. */ effect?: string; id?: string }) {
  const l = useLook(), room = useRoom(), f = fields.find((x) => x.id === on) ?? fields[0];
  return (
    <Box g={8}>
      <Box row wrap={room.big} g={4} bg={l.quiet} r={l.small + 4} p={4}>{fields.map((x) => { const sel = x.id === f.id; return <Tap key={x.id} testID={`${id}-${x.id}`} role="radio" on={sel} label={`${x.name}, ${x.value}`} onPress={() => pick(x.id)} f minW={70} minH={56} py={6} ai="center" r={l.small} bg={sel ? l.raised : undefined} down={l.quietDown}><T s="small" soft={!sel} c={sel ? l.main : undefined}>{x.name}</T><T s="name" lines={1} center>{x.value}</T></Tap>; })}</Box>
      <Box row g={8}>
        <Tap testID={`${id}-less`} label={`Less: ${f.name}`} onPress={() => step(f.id, -1)} off={f.low} f h={54} ai="center" jc="center" r={l.small + 4} bg={l.wash} down={l.quietDown}><Ico name="minus" c={l.main} s={24} /></Tap>
        <Box f ai="center"><T s="small" soft center live>{effect ?? f.name}</T></Box>
        <Tap testID={`${id}-more`} label={`More: ${f.name}`} onPress={() => step(f.id, 1)} off={f.high} f h={54} ai="center" jc="center" r={l.small + 4} bg={l.wash} down={l.quietDown}><Ico name="plus" c={l.main} s={24} /></Tap>
      </Box>
    </Box>
  );
}
