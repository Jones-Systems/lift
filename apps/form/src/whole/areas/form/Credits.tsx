// Credits: what is left, what things use, adding more, and what happens at zero. Nothing is paid for here, and every amount is a sample.
// Logging, filming and typing to Coach never use them, and the cost is always said before something starts.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { sayDay, shortDate } from '../../core/dates';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Icon, Note, Page, Row, Rows, Section, Stack, Tap, Toggle, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { money } from '../account/facts';
import { PhoneAsks, SheetPage } from '../account/parts';
import { useLiveCoach } from '../people/live';
import { chargeTalk, credits, keptOf, leftOf, MONTHLY, PACKS, RENEWS, sayTalk, TALK_MINUTES, useKept, withKept } from './keep';
import { sizes } from './tokens';

/** How much is left, as a number and a bar. */
export function Balance({ brief }: { brief?: boolean }) {
  const [k] = useKept(), styles = useStyles(), left = leftOf(k), full = Math.max(MONTHLY + k.extra, left);
  return <View testID="balance" accessible accessibilityLabel={`${plural(left, 'credit')} left. ${k.month} from this month${k.extra ? `, ${k.extra} added` : ''}. ${MONTHLY} new ones on ${shortDate(RENEWS)}`} style={styles.balance}>
    <View style={styles.line}><Txt role={brief ? 'value' : 'stat'} digits>{`${left}`}</Txt><Txt role="button" style={styles.left}>{left === 1 ? 'credit left' : 'credits left'}</Txt></View>
    <View style={styles.bar}><View style={[styles.month, { width: `${(k.month / full) * 100}%` }]} />{k.extra ? <View style={[styles.extra, { width: `${(k.extra / full) * 100}%` }]} /> : null}</View>
    <Txt role="meta" digits>{`${k.extra ? `${k.month} from this month, ${k.extra} added. ` : ''}${MONTHLY} new ones on ${shortDate(RENEWS)}.`}</Txt></View>;
}
/** What one credit gives. */
export function Uses() {
  return <Rows><Row icon="camera" title="One form review" sub="Your film with lines, and one thing to try" right="1 credit" /><Row icon="mic" title={`${TALK_MINUTES} minutes talking with your coach`} sub="Out loud, during a workout" right="1 credit" /><Row icon="circle-check" title="Logging, filming and typing to Coach" sub="As much as you like" right="No credits" /></Rows>;
}
export function Credits() {
  const { go } = useForm(), [k] = useKept(), styles = useStyles(), left = leftOf(k);
  return <Page testID="credits" title="Credits">
    <View style={styles.top}><Balance />{left ? <Txt>{`Enough for ${plural(left, 'form review')}, or ${sayTalk(left)} with your coach, or some of each.`}</Txt> : <Txt role="bodyStrong">Your workouts, films and plan all work as normal. Form reviews and talking out loud wait for more credits.</Txt>}<Button testID="add-more" icon="plus" kind={left ? 'quiet' : 'main'} label="Add credits" onPress={() => go('add-credits')} style={left ? styles.onSoft : undefined} /></View>
    <Section title="What they’re for"><Uses /></Section>
    {k.uses.length ? <Section title="Used this month"><Rows>{k.uses.map((x) => <Row key={x.id} title={x.what} sub={x.what.startsWith('Earlier') ? undefined : sayDay(x.date)} right={credits(x.n)} />)}</Rows></Section> : null}
    <Open />
  </Page>;
}
/** Said as open, never as decided. */
const Open = () => <Note icon="info" title="Sample numbers">Still to decide: how many credits come each month, what things cost, and whether added credits run out.</Note>;

/* ---------------- adding ---------------- */

export function AddCredits({ p }: { p: Params }) {
  const { back, go, change, s } = useForm(), [k] = useKept(), styles = useStyles(), { roomy } = useLook(), [n, setN] = useState<number>(PACKS.find((x) => 'best' in x)!.n), [step, setStep] = useState<'pick' | 'phone' | 'no'>('pick'), pack = PACKS.find((x) => x.n === n)!, left = leftOf(k);
  const yes = () => { back(); change(`${n} credits added. You have ${left + n}.`, (f) => withKept(f, { extra: keptOf(f).extra + n })); };
  return <SheetPage testID="add-credits" footer={step === 'phone' ? undefined : <Stack gap="s8">
    <View style={styles.total} testID="add-total" accessible accessibilityLabel={`You have ${left}. Adding ${n}. You will have ${left + n}. Total ${money(pack.price)}, paid once`}><View style={styles.sum}><Txt digits tone="soft">{`${left} now`}</Txt><Icon name="plus" tone="soft" box={size.iconSmall} /><Txt digits tone="soft">{`${n}`}</Txt><Icon name="arrow-right" tone="soft" box={size.iconSmall} /><Txt role="button" digits>{`${left + n} credits`}</Txt></View><Txt role="button" digits>{money(pack.price)}</Txt></View>
    <Button testID="add-pay" label={`Add ${n} credits for ${money(pack.price)}`} onPress={() => setStep('phone')} /></Stack>}>
    {step === 'phone' ? <><Txt>{`${n} credits for ${money(pack.price)}, paid once. It doesn’t change your membership.`}</Txt><PhoneAsks who="Apple" asks={`Add ${n} credits?`} yes="Confirm" no="Not now" onYes={yes} onNo={() => setStep('no')} /></> : <>
      {step === 'no' ? <Note title="Nothing was charged">You can add credits any time.</Note> : p.why && !left ? <Note icon="info" title="You’ve used this month’s credits">{`${p.why === 'coach' ? 'Your coach can talk again' : 'Your film is kept, and you can have it looked at'} when you add some, or on ${shortDate(RENEWS)} when ${MONTHLY} new ones come. Your workout works as normal.`}</Note> : null}
      <View accessibilityRole="radiogroup" accessibilityLabel="How many credits" style={styles.packs}>{PACKS.map((x) => <Tap key={x.n} role="radio" testID={`pack-${x.n}`} chosen={x.n === n} label={`${x.n} credits, ${money(x.price)}. ${x.n} form reviews, or ${sayTalk(x.n)} with your coach`} onPress={() => { setN(x.n); setStep('pick'); }} style={[styles.pack, x.n === n && styles.packOn]}>
        <View style={styles.packHead}><Txt role="sectionTitle" digits>{`${x.n} credits`}</Txt><Txt role="button" digits>{money(x.price)}</Txt></View><Txt role="meta" tone="soft">{roomy ? `${x.n} form reviews or ${sayTalk(x.n)} of talking` : `${x.n} form reviews, or ${sayTalk(x.n)} with your coach, or a mix`}</Txt></Tap>)}</View>
      {p.from === 'credits' ? null : <Button small kind="plain" label="See what credits are for" onPress={() => { back(); if (!s.live) go('credits'); else go('credits'); }} />}
      <Txt role="meta" tone="soft">Sample prices. Whether added credits run out is still to decide.</Txt></>}
  </SheetPage>;
}

/* ---------------- talking with the coach ---------------- */

/** Before talking starts: what it costs and what is left. `walk` goes on to talk someone through a movement. */
export function CoachCost({ p }: { p: Params }) {
  const { back, go } = useForm(), coach = useLiveCoach(), [k, keep] = useKept(), left = leftOf(k);
  const begin = () => { back(); coach.start(); if (p.walk) coach.startWalk(p.walk); };
  return <SheetPage testID="coach-cost" footer={<Stack gap="s8">{left ? <Button testID="coach-go" icon="mic" label="Start talking" onPress={begin} /> : <Button testID="coach-add" label="Add credits" onPress={() => go('add-credits', { why: 'coach' })} />}<Button kind="plain" small label="Not now" onPress={back} /></Stack>}>
    {left ? <><Txt>{`Talking uses 1 credit for every ${TALK_MINUTES} minutes. End it any time, and nothing more is used.`}</Txt><Balance brief /><Txt tone="soft">{`That’s about ${sayTalk(Math.min(12, left))}${left > 12 ? ', the most in one workout' : ''}.`}</Txt></>
      : <><Txt>{`You have no credits left. ${MONTHLY} new ones come on ${shortDate(RENEWS)}, or you can add some.`}</Txt><Note icon="check">The countdowns still show, you can type to Coach, and you can log your whole workout.</Note></>}
    {left ? <Rows><Toggle testID="coach-ask" title="Tell me this every time" on={k.tell} onChange={(tell) => keep({ tell })} /></Rows> : null}
  </SheetPage>;
}
/** The cost is said first, unless someone asked not to hear it again. With none left it always opens the way on. */
/** When it can’t start at all, no cost is named: `over` means the time for this workout is used or there is no internet. */
export function useCoachStart(start: () => void, over = false) {
  const { s, go } = useForm(), k = keptOf(s), free = over || (!k.tell && leftOf(k) > 0);
  return { /** There are credits to talk with. */ able: !over && leftOf(k) > 0, start: (then?: { walk: string }) => { if (free) { start(); return true; } go('coach-cost', then); return false; } };
}
/** Uses credits while the coach talks, and ends it kindly when there are none. */
export function useTalkCredits(on: boolean, used: number, end: () => void) {
  const { s, set, say } = useForm(), block = on ? Math.floor(used / (TALK_MINUTES * 60)) : -1, was = useRef(-1), now = useRef({ used, left: leftOf(keptOf(s)), end, talked: keptOf(s).talk }); now.current = { used, left: leftOf(keptOf(s)), end, talked: keptOf(s).talk };
  useEffect(() => {
    if (block < 0) { was.current = -1; return; } if (block === was.current) return; was.current = block; const { left, talked, used: at, end: stop } = now.current, paid = talked && talked.used <= at ? talked.blocks : 0; if (paid > block) return;
    if (!left) { stop(); say('You’re out of credits, so live coaching ended. Your workout carries on.'); return; } set((f) => chargeTalk(f, at));
  }, [block, set, say]);
}
export const creditIcon: IconName = 'gauge';
/** Credits in one row, for the membership page and More. */
export function CreditsRow() { const { go } = useForm(), [k] = useKept(); return <Row icon={creditIcon} testID="credits-row" title={`${plural(leftOf(k), 'credit')} left`} sub="For form reviews and talking with your coach" onPress={() => go('credits')} />; }
const useStyles = makeStyles(({ c, roomy }) => ({
  top: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, gap: space.s16 }, balance: { gap: space.s8 }, line: { flexDirection: 'row', alignItems: 'baseline' as const, flexWrap: 'wrap' as const, columnGap: space.s8 }, left: { flexShrink: 1 }, bar: { ...sizes.coins, backgroundColor: c.stageDeep, overflow: 'hidden', flexDirection: 'row' }, month: { backgroundColor: c.action }, extra: { backgroundColor: c.soft, borderLeftWidth: space.s2, borderLeftColor: c.panel }, onSoft: { backgroundColor: c.panel },
  packs: { gap: space.s8 }, pack: { ...sizes.pack, borderRadius: size.card, borderWidth: sizes.edge, borderColor: c.line, backgroundColor: c.panel, paddingHorizontal: space.s16, paddingVertical: space.s12, gap: space.s2 }, packOn: { borderColor: c.action, backgroundColor: c.chosen }, packHead: { flexDirection: roomy ? 'column' : 'row', justifyContent: 'space-between', gap: roomy ? 0 : space.s12 },
  total: { flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'center', justifyContent: 'space-between', gap: space.s8, paddingBottom: space.s4 }, sum: { flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'center', gap: space.s4 },
}));
