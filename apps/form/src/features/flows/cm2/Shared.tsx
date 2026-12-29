// The three things a message can carry: an exercise, a workout or a question. Each one works from where it was said.
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { quietArt } from './art';
import { ME, MOVES, setsOf, type Exercise, type Message, type Question, type Workout } from './data';
import { itemsOf, setsDone, setsPlanned, type Flow } from './model';
import type { Go, Send } from './nav';
import { PlanLine } from './PlanLine';
import { color, radius, size, space, stroke } from './tokens';
import { Arrive, Button, Link, T, useScale } from './ui';

const names = (list: readonly string[]): string => {
  const sorted = [...list].sort((a, b) => Number(b === ME) - Number(a === ME));
  return sorted.length < 3 ? sorted.join(', ') : `${sorted[0]}, ${sorted[1]} +${sorted.length - 2}`;
};
type Common = { m: Message; s: Flow; send: Send; go: Go; onTell: () => void };

/** What you did with it: kept on the card, seen by nobody else. */
function Mine({ m, s, send, go, onTell }: Common) {
  const t = s.attempts[m.id], add = s.added[m.id], done = setsDone(t), cleared = !done && !!s.cleared[m.id];
  if (!add && !done && !cleared) return null;
  return (
    <View style={c.mine}>
      {t && done ? (
        <Arrive>
          <T as="small" live>{t.done ? `You did ${done === 1 ? '1 set' : `${done} sets`} today. Only you can see this.` : `Paused after ${done} of ${setsPlanned(t)} sets.`}</T>
          <View style={c.links}>
            {t.done && m.from !== ME ? <Link testID={`tell-${m.id}`} label={`Tell ${m.from}`} icon="message-square" onPress={onTell} /> : null}
            {t.done ? null : <Link testID={`over-${m.id}`} label="Clear and start over" onPress={() => send({ do: 'forget', id: m.id })} />}
          </View>
        </Arrive>
      ) : null}
      {cleared ? <Arrive style={c.cleared}><T as="small" live style={c.optionWord}>Your sets were cleared.</T><Link testID={`restore-${m.id}`} label="Undo" icon="undo-2" onPress={() => send({ do: 'restore', id: m.id })} /></Arrive> : null}
      {add ? <PlanLine day={add.day} onDay={() => go({ at: 'day', day: add.day, from: { at: 'chat' } })} onChange={(day) => send({ do: 'add', id: m.id, day })} onUndo={() => send({ do: 'unadd', id: m.id })} /> : null}
    </View>
  );
}
function PlanButton({ m, s, send, go }: Omit<Common, 'onTell'>) {
  const add = s.added[m.id];
  return <Button testID={`add-${m.id}`} kind="plain" icon={add ? 'check' : undefined} label={add ? 'In your plan' : 'Add to plan'} onPress={() => (add ? go({ at: 'day', day: add.day, from: { at: 'chat' } }) : send({ do: 'add', id: m.id }))} style={c.act} />;
}

export function ExerciseCard({ a, ...common }: Common & { a: Exercise }) {
  const { m, s, send, go } = common, info = MOVES[a.move], t = s.attempts[m.id], { large } = useScale();
  return (
    <View style={c.panel}>
      <Pressable testID={`open-${m.id}`} accessibilityRole="button" accessibilityLabel={`${info.name}, ${setsOf(a)}. See how it's done`} onPress={() => go({ at: 'exercise', id: m.id })} style={({ pressed }) => [c.top, large && c.topLarge, pressed && c.pressed]}>
        <Image source={quietArt[a.move]} resizeMode="contain" style={c.art} accessible={false} />
        <View style={c.words}>
          <T as="head">{info.name}</T><T>{setsOf(a)}</T>
          {a.tip ? <T as="small" tone="soft">{a.tip}</T> : null}
        </View>
      </Pressable>
      <View style={c.acts}>
        <Button testID={`try-${m.id}`} label={t && !t.done && setsDone(t) ? 'Continue' : t?.done ? 'Do it again' : 'Try it'} onPress={() => { send({ do: 'start', id: m.id }); go({ at: 'train', id: m.id }); }} style={c.act} />
        <PlanButton m={m} s={s} send={send} go={go} />
      </View>
      <Mine {...common} />
    </View>
  );
}

export function WorkoutCard({ a, ...common }: Common & { a: Workout }) {
  const { m, s, send, go } = common, t = s.attempts[m.id], items = itemsOf(s, m.id), paused = !!t && !t.done && setsDone(t) > 0;
  return (
    <View style={c.panel}>
      <View style={c.words}>
        <T as="head">{a.name}</T><T>{`About ${a.minutes} minutes, ${items.length} ${items.length === 1 ? 'exercise' : 'exercises'}`}</T>
        <T as="small" tone="soft">{items.map((i) => MOVES[i.move].name).join(', ')}</T>
      </View>
      <View style={c.acts}>
        <Button testID={`open-${m.id}`} label={paused ? 'Continue' : 'Open'} onPress={() => go(paused ? { at: 'train', id: m.id } : { at: 'workout', id: m.id })} style={c.act} />
        <PlanButton m={m} s={s} send={send} go={go} />
      </View>
      <Mine {...common} />
    </View>
  );
}

export function QuestionCard({ a, ...common }: Common & { a: Question }) {
  const { m, send, onTell } = common, mine = a.answers[ME], about = a.about;
  if (!a.options.length && !about) return null;
  return (
    <View style={c.options}>
      {a.options.length ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={m.text} style={c.options}>
          {a.options.map((option, i) => {
            const on = mine === i, who = Object.keys(a.answers).filter((p) => a.answers[p] === i);
            return (
              <Pressable key={option} testID={`answer-${m.id}-${i}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${option}. ${who.length ? `Chosen by ${who.join(', ')}` : 'Nobody yet'}`} onPress={() => send({ do: 'answer', id: m.id, option: i })}
                style={({ pressed }) => [c.option, on && c.optionOn, pressed && c.pressed]}>
                <T as={on ? 'strong' : 'body'} style={c.optionWord}>{option}</T>
                <T as="small" tone="soft">{names(who)}</T>
                {on ? <Icon name="check" size={size.iconSmall} color={color.green} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {mine !== undefined && m.from !== ME ? <Arrive><View style={c.links}><Link testID={`why-${m.id}`} label="Say why" icon="message-square" onPress={onTell} /><Link testID={`clear-${m.id}`} label="Take my answer back" onPress={() => send({ do: 'answer', id: m.id, option: mine })} /></View></Arrive> : null}
      {about ? <Mine {...common} /> : null}
    </View>
  );
}

const c = StyleSheet.create({
  panel: { backgroundColor: color.quiet, borderRadius: radius.panel, padding: space.m, gap: space.m },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.m, borderRadius: radius.control }, topLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  art: { width: size.art, height: size.artTall }, words: { flexShrink: 1, gap: space.hair },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s }, act: { flexGrow: 1, flexBasis: size.half },
  mine: { gap: space.xs }, cleared: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xl }, links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  options: { gap: space.s },
  option: { minHeight: size.target, borderRadius: radius.control, borderWidth: stroke.chosen, borderColor: color.quiet, backgroundColor: color.quiet, paddingHorizontal: space.m, paddingVertical: space.s, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s },
  optionOn: { borderColor: color.green }, optionWord: { flexGrow: 1 }, pressed: { backgroundColor: color.quietDown },
});
