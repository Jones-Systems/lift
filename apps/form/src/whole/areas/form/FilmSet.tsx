// Filming outside a workout: set the phone up, film the set, and then look now or keep it for later. The steps come once; after that
// it goes straight to the camera.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { fits, mayChoose, whyNot } from '../../core/care';
import { cuesFor, nameOf, timesDone, todays } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Buttons, Empty, Icon, IconButton, Row, Rows, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { Pic } from '../../person';
import { CoachButton } from '../../Shell';
import { Points } from '../account/parts';
import { CameraView, useFilming } from './Camera';
import { addFilm, keptOf, leftOf, SAMPLE_MOVE, useAsk, useKept, withKept, type Film } from './keep';
import { REPS, things, type Part } from './judge';
import { Cost } from './Review';
import { PRIVATE, StepPicture, StepRow, STEPS, useAgree } from './SetUp';
import { sizes } from './tokens';

/** One short dip for each rep, as the set-filmed page shows them. */
function Dips() { const styles = useStyles(); return <View aria-hidden style={styles.dips}>{Array.from({ length: REPS }, (_, i) => <View key={i} style={styles.dip}><Icon name="check" tone="onAction" box={size.iconSmall} /><Txt role="bodyStrong" digits tone="onAction" maxFontSizeMultiplier={1.2}>{`Rep ${i + 1}`}</Txt></View>)}</View>; }

export function FilmSet({ p }: { p: Params }) {
  const { s, set, back, go, change: say } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { roomy, short } = useLook(), [k] = useKept(), ask = useAsk(), [id, setId] = useState(p.id ?? ''), [step, setStep] = useState<'steps' | 'film' | 'done'>(k.agreed ? 'film' : 'steps'), [at, setAt] = useState(0), [film, setFilm] = useState<Film | null>(null);
  const set1 = film?.set ?? 1 + k.films.filter((x) => x.move === id && !x.of && x.is !== 'no').length, part: Part = set1 % 2 ? 1 : 2;
  const filming = useFilming(!!id && step === 'film', part, () => { const made = addFilm(keptOf(s), id, set1, 0); set((f) => withKept(f, addPatch(keptOf(f), made.film))); setFilm(made.film); setStep('done'); });
  const agree = useAgree(() => setStep('film')), last = at === STEPS.length - 1, tight = short && roomy, trying = k.trying?.move === id ? things[k.trying.what].short : undefined;
  const choose = [...new Set([SAMPLE_MOVE, ...(todays(s)?.moves.map((m) => m.id) ?? []), ...s.favorites, ...s.sessions.slice(0, 2).flatMap((x) => x.moves.map((m) => m.id))])].filter((x) => fits(s, x)).slice(0, 6);
  const title = !id ? 'What are you filming?' : step === 'done' ? 'Well done. All four.' : step === 'film' ? nameOf(id) : agree.asking ? 'The camera' : `Film a ${nameOf(id).toLowerCase()}`;
  const body = !id ? <Rows>{choose.map((x) => <Row key={x} testID={`film-${x}`} left={<Pic id={x} />} title={nameOf(x)} sub={timesDone(s, x).length ? undefined : 'New to you'} onPress={() => setId(x)} />)}<Row icon="dumbbell" title="Another movement" sub="Open it, then tap Check my form" onPress={() => { back(); go('library'); }} /></Rows>
    : !mayChoose(s, id) ? <Empty title="Leave this one for now" action="Close" onAction={back}>{s.profile.onHold ? 'Check with a doctor first.' : `${whyNot(s, id)}. It can wait.`}</Empty>
    : step === 'steps' ? agree.asking ? agree.question : <><StepPicture at={at} /><StepRow at={at} /><View style={styles.words}><Txt role="sectionTitle">{STEPS[at].title}</Txt><Txt tone="soft">{STEPS[at].words}</Txt></View>{last ? <Points icon="lock" list={PRIVATE.slice(0, 3)} /> : null}{agree.no ? <Txt tone="care">That’s fine. The camera stays off. You can still learn from the moving pictures and cues.</Txt> : null}</>
    : step === 'done' ? <><Dips /><View style={styles.words}><Txt role="sectionTitle">Your film is ready</Txt><Txt tone="soft">{leftOf(k) ? 'See your form now, or keep it and look later. It costs the same either way.' : 'It’s kept on this phone. Look at it whenever you have a credit.'}</Txt></View></> : null;
  const foot = !id || !mayChoose(s, id) ? null : step === 'steps' ? agree.asking ? null : <><Button testID={last ? 'film-agree' : 'film-next'} icon={last ? 'camera' : undefined} label={last ? 'Turn on the camera' : 'Next'} onPress={last ? agree.go : () => setAt(at + 1)} />{last ? null : <Button kind="plain" small testID="film-skip" label="I’ve done this before" onPress={() => setAt(STEPS.length - 1)} />}</>
    : step === 'film' ? <Button testID="film-stop" kind={filming.step === 'on' ? 'main' : 'quiet'} label={filming.step === 'on' ? 'Finish set' : 'Not yet'} onPress={filming.step === 'on' ? filming.stop : back} />
    : film ? <><Button testID="film-look" label={leftOf(k) ? 'See my form' : 'Add credits'} onPress={() => { if (ask(film.id)) { back(); go('form-review', { id: film.id }); } }} /><Cost /><Buttons><Button fill kind="quiet" testID="film-later" label="Keep for later" onPress={() => { back(); go('form-reviews'); }} /><Button fill kind="quiet" testID="film-another" label="Film another" onPress={() => { setFilm(null); setStep('film'); }} /></Buttons><Button kind="plain" small testID="film-drop" label="Delete this film" onPress={() => { back(); say('Film deleted.', (f) => withKept(f, { films: keptOf(f).films.filter((x) => x.id !== film.id) })); }} /></> : null;
  return <View testID="film" style={[styles.page, { paddingTop: top }]}>
    <View style={styles.bar}><IconButton bare icon={step === 'steps' && at > 0 && !agree.asking ? 'chevron-left' : 'x'} label={step === 'steps' && at > 0 && !agree.asking ? 'Back' : 'Close'} testID="cover-close" onPress={step === 'steps' && at > 0 && !agree.asking ? () => setAt(at - 1) : back} /><CoachButton small /></View>
    <View style={styles.head}><Txt role={step === 'done' ? 'display' : 'pageTitle'} accessibilityRole="header">{title}</Txt></View>
    {id && step === 'film' && mayChoose(s, id) ? <CameraView film={filming} cue={trying ?? cuesFor(s, id).find((x) => !x.hidden)?.text} sample={id !== SAMPLE_MOVE} /> : <ScrollView testID="film-scroll" style={styles.fill} contentContainerStyle={styles.body}>{body}{tight ? <View style={styles.foot}>{foot}</View> : null}</ScrollView>}
    {foot && !(tight && step !== 'film') ? <View style={[styles.foot, styles.footPad, { paddingBottom: bottom }]}>{foot}</View> : <View style={{ height: bottom }} />}
  </View>;
}
const addPatch = (k: ReturnType<typeof keptOf>, film: Film) => ({ films: [film, ...k.films.filter((x) => x.id !== film.id)], next: undefined });
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.stage }, fill: { flex: 1 }, bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.s12, paddingRight: size.gutter }, head: { paddingHorizontal: size.gutter, paddingBottom: short ? space.s8 : space.s16 },
  body: { paddingHorizontal: size.gutter, paddingBottom: space.s20, gap: short ? space.s16 : space.s24 }, words: { gap: space.s4 }, foot: { gap: space.s8, paddingTop: space.s8 }, footPad: { paddingHorizontal: size.gutter },
  dips: { flexDirection: 'row', flexWrap: 'wrap' as const, gap: space.s8 }, dip: { flexGrow: 1, flexBasis: '20%', ...sizes.rep, borderRadius: size.card, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', gap: space.s4 },
}));
