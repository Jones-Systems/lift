import { useState } from 'react';
import { View } from 'react-native';
import { clock, useApp, useTheme } from '../app';
import { loadText, moves, number } from '../data/sample';
import { doneIn, doneSets, elapsed, liftedSoFar, nextOpen, ornamentOf, totalSets, type Live } from '../data/state';
import { Figure } from '../parts/Figure';
import { Icon, type IconName } from '../parts/Icon';
import { Ornament } from '../parts/Ornament';
import { gradient, shadow } from '../parts/paint';
import { Button, Page, Sheet, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { pausePage as s, wk } from './workout.tokens';
import { Bar, Nothing, say, useRoom, useTones } from './workoutParts';
import { lighter, lighterLoad, setsLeft, shorter, swap } from './workoutHelp';

type Open = 'unwell' | 'change' | 'finish' | 'erase' | null;

export function Pause() {
  const { state: { live } } = useApp();
  if (!live) return <Nothing title="No workout is open" text="There is nothing to pause. Look over today’s workout whenever you like." />;
  return <Paused live={live} />;
}

function Paused({ live }: { live: Live }) {
  const { state: { settings }, send, go, back, canBack } = useApp();
  const { c, composed, shape, space } = useTheme();
  const room = useRoom(), tones = useTones();
  const [open, show] = useState<Open>(null);
  const done = doneSets(live), all = totalSets(live.workout);
  const resume = () => { send({ type: 'resume' }); if (canBack) back(); else go('set', undefined, 'back'); };
  const finish = () => { if (done) { send({ type: 'finish' }); go('finish'); } else { send({ type: 'leave' }); go('today'); } };
  const ask = () => { if (settings.confirm && done < all) show('finish'); else finish(); };
  const erase = () => { send({ type: 'leave' }); go('today', undefined, 'back'); };
  return <View style={base.fill}>
    <Page header={false} scroll={false} style={wk.bare}>
      <Bar live={live} still />
      <Page header={false} style={{ paddingHorizontal: space.gutter }} footer={<>
        <Button label="Resume the workout" icon="play" onPress={resume} testID="resume" />
        <Button kind="quiet" label={done === all ? 'Finish the workout' : 'Finish early'} onPress={ask} testID="finish-early" /></>}>
        <View style={room.tight ? s.headTight : s.head}>
          {!room.tight && <View style={s.ornament}><Ornament of={ornamentOf(live)} size={s.size} tones={tones} /></View>}
          <T role={room.tight ? 'title' : 'hero'} accessibilityRole="header">{composed ? 'Take your time' : 'Take a breather'}</T>
          <T tone="soft">The clock has stopped at {clock(elapsed(live))}. {done ? 'Your ' + say.count(done, 'set') + (done === 1 ? ' is' : ' are') + ' safe.' : 'Nothing is lost.'}</T>
        </View>
        <View style={s.help}>
          <Tap onPress={() => show('unwell')} style={[s.first, shape.panel, { backgroundColor: c.accentWash }, composed && shadow('0 1px 0 #FFF9EC66 inset')]} label="I’m not feeling well. What to do now." testID="unwell">
            <View style={base.grow}><T role="subheading">I’m not feeling well</T><T role="note">What to do first, and when to get help</T></View>
            <Icon name="next" color={c.ink} size={22} />
          </Tap>
          <View style={s.pair}>
            <Help icon="swap" title="This isn’t working for me" onPress={() => show('change')} testID="change" />
            <Help icon="coach" title="Ask the coach" onPress={() => go('coach', undefined, 'rise')} testID="ask-coach" />
          </View>
        </View>
      </Page>
    </Page>
    {open === 'unwell' && <Unwell onClose={() => show(null)} done={done} onEnd={finish} />}
    {open === 'change' && <Change live={live} onClose={() => show(null)} />}
    {open === 'finish' && <Sheet title={done ? 'Finish here?' : 'Close this workout?'} onClose={() => show(null)}>
      <View style={s.sheet}>
        <T>{done ? 'You have done ' + done + ' of ' + all + ' sets in ' + say.count(Math.max(1, Math.round(elapsed(live) / 60000)), 'minute') + (liftedSoFar(live) ? ', and lifted ' + number(liftedSoFar(live)) + ' lb' : '') + '. It all goes into your history.'
          : 'Nothing is logged yet, so nothing will be lost.'}</T>
        <View style={s.buttons}>
          <Button label={done ? 'Finish and keep ' + say.count(done, 'set') : 'Close the workout'} onPress={finish} testID="confirm-finish" />
          <Button kind="soft" label="Keep going" onPress={() => show(null)} />
          {done > 0 && <Button kind="quiet" label="Leave without saving" onPress={() => show('erase')} testID="leave-unsaved" />}
        </View>
      </View></Sheet>}
    {open === 'erase' && <Sheet title="Erase this workout?" onClose={() => show(null)}>
      <View style={s.sheet}><T>The {say.count(done, 'set')} you logged today will be gone for good. Your plan stays as it is.</T>
        <View style={s.buttons}><Button label="Keep my sets" onPress={() => show('finish')} /><Button kind="soft" label="Erase and leave" onPress={erase} testID="erase" /></View></View></Sheet>}
  </View>;
}

function Help({ icon, title, onPress, testID }: { icon: IconName; title: string; onPress: () => void; testID: string }) {
  const { c, shape, shadow: lift } = useTheme();
  return <View style={wk.half}><Tap onPress={onPress} label={title} testID={testID} style={[s.second, shape.small, { backgroundColor: c.raised }, shadow(lift.raised)]}>
    <View style={[s.mark, { backgroundColor: c.sunk }]}><Icon name={icon} color={c.accentInk} size={25} /></View><T role="label">{title}</T></Tap></View>;
}

/** What matters most comes first, in plain words. */
function Unwell({ onClose, onEnd, done }: { onClose: () => void; onEnd: () => void; done: number }) {
  const { c, composed, shape } = useTheme();
  return <Sheet title="Stop, and sit down" onClose={onClose}><View style={s.sheet}>
    <View style={[s.urgent, shape.panel, { backgroundColor: composed ? c.deep : c.action }, composed && gradient(`linear-gradient(160deg, ${c.deepHi} 0%, ${c.deep} 60%)`)]}>
      <T role="subheading" color={composed ? c.onDeep : c.onAction}>Call your local emergency number now if you have</T>
      <T color={composed ? c.onDeep : c.onAction}>chest pain or tightness, trouble breathing, faintness, or pain spreading to an arm, your neck or your jaw.</T>
    </View>
    <T>Otherwise, sit or lie down, loosen anything tight and take small sips of water. Let your breathing settle by itself. If you can, tell someone nearby how you feel.</T>
    <T tone="soft">There is no need to finish today. If it does not pass, or it worries you, speak to a doctor before you train again.</T>
    <View style={s.buttons}><Button label={done ? 'End here and keep ' + say.count(done, 'set') : 'End the workout'} onPress={onEnd} testID="unwell-end" />
      <Button kind="soft" label="Stay paused" onPress={onClose} /></View>
  </View></Sheet>;
}

/** Three real changes to the workout under way: another movement, less weight, or fewer sets. */
function Change({ live, onClose }: { live: Live; onClose: () => void }) {
  const { send, go } = useApp();
  const { c, shape } = useTheme();
  const at = nextOpen(live, live.at);
  if (!at) return <Sheet title="Every set is done" onClose={onClose}><View style={s.sheet}><T>There is nothing left to change. You can finish whenever you like.</T><Button label="Back" onPress={onClose} /></View></Sheet>;
  const now = live.workout.moves[at.move], set = now.sets[at.set], name = moves[now.move].name.toLowerCase();
  const apply = (patch: ReturnType<typeof lighter>) => { send({ type: 'live-edit', patch: { ...patch, rest: null } }); send({ type: 'resume' }); go('set'); };
  const short = shorter(live), before = setsLeft(live.workout.moves, live), after = setsLeft(short.workout!.moves, live);
  const light = lighterLoad(now.move, set.load), canLighten = live.workout.moves.some((m, i) => doneIn(live, i) < m.sets.length && m.sets.some(x => x.load && lighterLoad(m.move, x.load) < x.load));
  const option = (icon: IconName, title: string, text: string, patch: ReturnType<typeof lighter>, id: string) => <Tap onPress={() => apply(patch)} label={title + '. ' + text} testID={id} style={[s.option, shape.small, { backgroundColor: c.sunk }]}>
    <Icon name={icon} color={c.accentInk} size={25} /><View style={base.grow}><T role="label">{title}</T><T role="note" tone="soft">{text}</T></View></Tap>;
  return <Sheet title="Let’s change it" onClose={onClose}><View style={s.sheet}>
    <T tone="soft">In place of the {name}</T>
    <View style={s.swaps}>{moves[now.move].swaps.slice(0, 2).map(to => <View key={to} style={wk.half}>
      <Tap onPress={() => apply(swap(live, at.move, to))} label={'Do ' + moves[to].name.toLowerCase() + ' in its place'} testID={'swap-' + to} style={[s.swap, shape.small, { backgroundColor: c.sunk }]}>
        <Figure move={to} size={s.swapFigure} still edge={c.sunk} /><T role="label" center>{moves[to].name}</T></Tap></View>)}</View>
    {canLighten && option('down', 'Lighter weights', set.load && light < set.load ? loadText(now.move, set.load) + ' becomes ' + loadText(now.move, light) + ', and the rest follows' : 'About a fifth less for the sets still to do', lighter(live), 'lighter')}
    {after < before && option('clock', 'A shorter workout', before + ' sets to go becomes ' + after, short, 'shorter')}
  </View></Sheet>;
}
