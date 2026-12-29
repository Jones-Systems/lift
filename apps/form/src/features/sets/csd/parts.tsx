// "Simple or detailed" (CSD): ways to show one piece, shared by versions whose layouts differ in everything else.
import type { ReactNode } from 'react';
import { Box, T, useUI, Weeks, type App } from './kit';
import { kg, movesOf, SETS, type Account, type Piece } from './model';

/** The three movements as they are said out loud: the name, then what to do. */
export function PlanList({ account, s = 18, weights = true, gap = 12 }: { account: Account; s?: number; weights?: boolean; gap?: number }) {
  return (
    <Box gap={gap}>
      {movesOf(account).map((m) => (
        <Box key={m.id} row wrap just="space-between" style={{ columnGap: gap }}>
          <T s={s} w={6}>{m.name}</T><T s={s} c="soft">{`${SETS} × ${m.reps}${weights ? `, ${kg(m.kg)}` : ''}`}</T>
        </Box>
      ))}
    </Box>
  );
}
/** A number with its unit and time span, read as one phrase. When there is nothing yet, the sentence that says so. */
export function Fact({ piece, s = 30, span = 16, title }: { piece: Piece; s?: number; span?: number; title?: boolean }) {
  if (piece.empty) return <Box gap={2}><T s={span} w={6}>{piece.name}</T><T s={span} c="soft">{piece.say}</T></Box>;
  return <Box gap={1}><T s={s} w={7} f={title ? 'title' : 'body'} lh={1.12}>{piece.value}</T><T s={span} c="soft">{piece.span}</T></Box>;
}
/** One step further into a piece: its sentence, its weeks if it has any, then what else there is to say. */
export function Deeper({ piece, app, h, say = true }: { piece: Piece; app: App; h?: number; say?: boolean }) {
  if (piece.empty) return <T c="soft">{piece.say}</T>;
  return (
    <Box gap={10}>
      {say ? <T>{piece.say}</T> : null}
      {piece.id === 'plan' ? <PlanList account={app.account} s={17} gap={8} /> : null}
      {piece.series ? <Weeks key={`${piece.id}-${app.account}-${app.workout.move}`} piece={piece} account={app.account} h={h} /> : null}
      {piece.id !== 'plan' && piece.more ? <T s={16} c="soft">{piece.more}</T> : null}
    </Box>
  );
}
export function Heading({ title, sub, right, s = 34 }: { title: string; sub?: string; right?: ReactNode; s?: number }) {
  const { short } = useUI();
  return (
    <Box row align="flex-start" just="space-between" gap={10}>
      <Box flex={1} gap={3}><T f="title" s={short ? s - 4 : s} head>{title}</T>{sub ? <T c="soft">{sub}</T> : null}</Box>{right}
    </Box>
  );
}
