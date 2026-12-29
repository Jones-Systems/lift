// The end of a snack: what was done, a chance to add reps now, and when Form asks next. Nothing here has to be filled in.
import { ScrollView, View } from 'react-native';
import { list, MOST_ROUNDS, MOVES, resultText, whenText } from './model';
import { c, LARGE, place, s } from './tokens';
import { Fade, Link, Main, Note, Recorder, Tap, Txt, useApi } from './ui';

const COUNT = ['None', 'One movement', 'Two movements', 'Three movements'];

export function Done() {
  const { state, act, edge, scale } = useApi(), snack = state.snack!, done = snack.items.filter((i) => i.status === 'done'), when = whenText(state), all = done.length === snack.items.length;
  const rounds = snack.round > 1 && all ? `, ${snack.round} rounds` : '';
  // The rest of the page foot moves into the page when the text is large, so the list keeps its room.
  const large = scale > LARGE;
  const nextLine = <View style={s.next}><Txt style={s.shrink}>{when ? `Next nudge ${when}` : 'Nudges are off'}</Txt><Link testID="sn1-when" text="Change" pad={false} label="Change when Form asks" onPress={() => act({ type: 'open-when' })} /></View>;
  const again = done.length > 0 && snack.round < MOST_ROUNDS ? <Link testID="sn1-again" text="Go round again" label={`Go round again: ${list(done.map((i) => MOVES[i.move].name.toLowerCase()))}`} center onPress={() => act({ type: 'again' })} /> : null;
  return (
    <Fade style={[s.cover, s.paper]}>
      <ScrollView testID="sn1-finished" style={s.fill} contentContainerStyle={[s.page, place.padTop(edge.top + 12)]} showsVerticalScrollIndicator={false}>
        <View style={[s.row, s.wrap, s.between]}>
          <Txt as="big" accessibilityRole="header">{done.length ? 'Done' : 'Stopped early'}</Txt>
          <Note />
        </View>
        <Txt>{done.length ? `${COUNT[done.length]}${rounds}. Add reps if you like.` : 'Nothing counts yet. Tick what you did.'}</Txt>
        <View style={s.space8} />
        {snack.items.map((item, n) => {
          const open = snack.tray === 'record' && snack.at === n, on = item.status === 'done', { name } = MOVES[item.move], edit = open ? 'Close' : item.sets ? 'Change' : 'Add reps';
          return (
            <View key={item.move} style={s.doneRow}>
              <View style={s.doneLine}>
                <Tap testID={`sn1-tick-${n + 1}`} role="checkbox" state={{ checked: on }} label={`${name} done`} onPress={() => act({ type: 'tick', at: n })} style={s.tick}><View style={[s.tickMark, place.ring(on)]}>{on ? <Txt as="strong" cap={1} tone={c.light}>✓</Txt> : null}</View></Tap>
                <View style={s.doneText}><Txt as="item">{name}</Txt><Txt tone={c.soft} testID={`sn1-result-${n + 1}`}>{resultText(item)}</Txt></View>
                <Link testID={`sn1-row-${n + 1}`} text={edit} label={`${edit}, ${name.toLowerCase()}`} state={{ expanded: open }} pad={false} onPress={() => act({ type: 'row', at: n })} />
              </View>
              {open ? <Fade style={s.editor}><Recorder snack={snack} item={item} /></Fade> : null}
            </View>
          );
        })}
        {all ? null : <Link testID="sn1-all" text={snack.items.length === 2 ? 'I did both' : 'I did all three'} pad={false} onPress={() => act({ type: 'all' })} />}
        {large ? <>{nextLine}{again}</> : null}
        <View style={s.space16} />
      </ScrollView>
      <View style={[s.pageFoot, place.padEnd(edge.bottom)]}>
        {large ? null : nextLine}
        <Main testID="sn1-close" text="Close" onPress={() => act({ type: 'close' })} />
        {large ? null : again}
      </View>
    </Fade>
  );
}
