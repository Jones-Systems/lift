// 7. Nothing on the page grows. Touch any line: it is shown large at the foot of the screen and read aloud.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { midWork, MOVES, USUAL } from './model';
import { App, todayLines, useNav } from './screens';
import { Toggle } from './kept';
import { k, sp } from './tokens';
import { Btn, Note, Round, Sheet, Sight, useSight, useSize, Words } from './ui';

type Voice = 'ready' | 'none';
/** The browser's own voice. Where there is none, the large words still work and nothing pretends to speak. */
const voice = (): SpeechSynthesis | null => { try { return Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null; } catch { return null; } };
const forEar = (line: string) => line.replace(/\bkg\b/g, 'kilograms');

export function V7({ state }: { state: string | null }) {
  const set = state === 'set' || state === 'cue' || state === 'later', nav = useNav(set ? 'workout' : 'today', set ? midWork() : null), m = MOVES[nav.w.move];
  const today = todayLines(), working = nav.place === 'workout' && nav.going && nav.w.phase !== 'over';
  const lines = working ? (nav.w.phase === 'rest' ? [`Rest. Set ${nav.w.set} of ${m.sets} is next.`, `${m.cues[0]}.`] : [`${m.cues[0]}.`, `${m.cues[1]}.`, `Set ${nav.w.set} of ${m.sets}. Aim for ${m.reps}.`]) : today;
  const [line, setLine] = useState<string | null>(state === 'line' || state === 'no-voice' ? today[2] : state === 'cue' ? `${m.cues[0]}.` : state === 'largest' ? today[3] : null), [playing, setPlaying] = useState(false), [on, setOn] = useState(false), [slow, setSlow] = useState(false), [every, setEvery] = useState(false), [can, setCan] = useState<Voice>(state === 'no-voice' ? 'none' : 'ready'), [told, setTold] = useState<'hint' | 'every' | 'later' | null>(state === null || state === 'start' ? 'hint' : state === 'later' ? 'later' : null);
  const run = useRef(0);
  const hush = useCallback(() => { run.current += 1; voice()?.cancel(); setPlaying(false); }, []);
  const speak = useCallback((text: string, then?: () => void) => {
    const v = voice(), id = ++run.current; if (!v || state === 'no-voice') { setCan('none'); setPlaying(false); return; }
    v.cancel(); const u = new SpeechSynthesisUtterance(forEar(text)); u.rate = slow ? 0.72 : 0.95; u.lang = 'en-US';
    u.onend = () => { if (run.current !== id) return; setPlaying(false); then?.(); }; u.onerror = (e) => { if (run.current !== id) return; setPlaying(false); if (e.error !== 'canceled' && e.error !== 'interrupted') setCan('none'); };
    setPlaying(true); v.speak(u);
    // A phone without any voice never starts. Say so instead of waiting.
    setTimeout(() => { if (run.current === id && !v.speaking && !v.pending) { setPlaying(false); if (v.getVoices().length === 0) setCan('none'); } }, 1500);
  }, [slow, state]);
  useEffect(() => () => { voice()?.cancel(); }, []);
  const at = line === null ? -1 : lines.indexOf(line);
  const show = (next: string, readOn = on) => { setTold(null); setLine(next); reveal(next); speak(next, () => { const i = lines.indexOf(next); if (readOn && i >= 0 && i + 1 < lines.length) show(lines[i + 1], true); }); };
  const go = (by: 1 | -1) => { const i = at + by; if (i >= 0 && i < lines.length) show(lines[i], on); };
  const close = () => { hush(); setOn(false); setLine(null); };
  // Only after it was asked for in this workout, and only when a set is started by hand. Undo stays quiet.
  const phase = nav.w.phase, stage = `${nav.w.move}-${nav.w.set}-${phase}`, was = useRef(stage), rested = useRef('');
  useEffect(() => { if (was.current === stage) return; const waited = rested.current === `${nav.w.move}-${nav.w.set}` || nav.w.set === 1 && was.current.endsWith('next'); rested.current = phase === 'rest' ? `${nav.w.move}-${nav.w.set}` : ''; was.current = stage; setLine(null); if (every && working && phase === 'work' && waited) speak(`Set ${nav.w.set}. ${m.cues[0]}.`); else hush(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stage]);
  const notice = told === 'hint' ? <Note say="Touch any line to see it large and hear it." testID="v7-hint"><Btn label="Got it" tone="plain" onPress={() => setTold(null)} testID="v7-got" /></Note>
    : told === 'every' ? <Note say={every ? 'The cue is said when you start a set.' : 'Cues are quiet again.'} testID="v7-every"><Btn label="Undo" glyph="undo" tone="plain" onPress={() => { setEvery(!every); setTold(null); }} testID="v7-undo" /></Note>
    : told === 'later' ? <Note say="Last time cues were said aloud. Same today?" testID="v7-later"><Btn label="Yes" glyph="voice" tone="panel" onPress={() => { setEvery(true); setTold('every'); }} testID="v7-later-yes" /><Btn label="Stay quiet" tone="plain" onPress={() => setTold(null)} testID="v7-quiet" /></Note> : null;
  return (
    <Sight skin="refined" look={USUAL}>
      <App nav={{ ...nav, go: (p) => { close(); nav.go(p); }, begin: () => { close(); nav.begin(); } }} notice={line === null ? notice : null} onEasier={() => { nav.go('today'); setTold('hint'); }}
        corner={nav.place === 'today' || nav.place === 'workout' ? <Round glyph="voice" spoken={working ? 'Read the cue aloud' : 'Read this page aloud'} onPress={() => { setOn(true); show(lines[0], true); }} testID="cez-open" /> : null}
        today={{ onRead: (l) => { setOn(false); show(l, false); }, lit: line, under: line === null ? null : <Lift /> }} set={{ onRead: (l) => { setOn(false); show(l, false); }, lit: line }}>
        {line !== null ? <Reader line={line} playing={playing} can={can} slow={slow} first={at <= 0} last={at >= lines.length - 1} inSet={working} every={every} onPlay={() => (playing ? hush() : show(line, on))} onGo={go} onSlow={() => { hush(); setSlow(!slow); }} onEvery={(v) => { setEvery(v); close(); setTold('every'); }} onClose={close} /> : null}
      </App>
    </Sight>
  );
}
/** Room under the last line, so any line can rise above the panel. */
function Lift() { const { height } = useSight(); return <View style={{ height: Math.round(height * 0.6) }} />; }
/** Brings the line that is being read to the top of the page, above the panel. */
function reveal(line: string) { if (Platform.OS !== 'web') return; setTimeout(() => { try { document.querySelector(`[aria-label="${line.replace(/"/g, '')}"]`)?.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch { /* The large words are there either way. */ } }, 60); }

function Reader({ line, playing, can, slow, first, last, inSet, every, onPlay, onGo, onSlow, onEvery, onClose }: { line: string; playing: boolean; can: Voice; slow: boolean; first: boolean; last: boolean; inSet: boolean; every: boolean; onPlay: () => void; onGo: (by: 1 | -1) => void; onSlow: () => void; onEvery: (v: boolean) => void; onClose: () => void }) {
  const { height, width, scale, skin } = useSight(), size = useSize(), px = Math.min(58, Math.max(size(40, 'title'), Math.min(width / 7.6, height / 14)));
  return (
    <Sheet testID="v7-reader" high={Math.round(height * 0.74)} foot={
      <View style={s.keys}><Round glyph="back" spoken="The line before" disabled={first} onPress={() => onGo(-1)} testID="v7-back" style={s.key} />
        {can === 'none' ? <Words size={16} grow="control" soft centre style={s.fill}>No voice right now</Words> : <Btn label={playing ? 'Pause' : 'Say it again'} glyph={playing ? 'pause' : 'play'} tone="main" tall={k.log} onPress={onPlay} testID="v7-play" style={s.fill} />}
        <Round glyph="on" spoken="The next line" disabled={last} onPress={() => onGo(1)} testID="v7-next" style={s.key} /></View>}>
      <View style={s.top}><Words size={16} grow="control" soft style={s.fill}>{can === 'none' ? 'This phone has no voice at the moment. The words still work.' : playing ? 'Reading' : 'Touch another line, or go on'}</Words><Round glyph="close" spoken="Close" onPress={onClose} testID="v7-close" /></View>
      <Words title grow="fixed" size={px} lead={1.14} color={skin.ink} testID="v7-line" accessibilityLiveRegion="polite">{line}</Words>
      <View style={s.more}>{can === 'none' ? null : <Btn label={slow ? 'Usual pace' : 'Slower'} tone="quiet" onPress={onSlow} testID="v7-slow" />}</View>
      {inSet && can !== 'none' ? <Toggle label={scale > 1.3 ? 'Say it at each set' : 'Say the cue when I start a set'} on={every} onChange={onEvery} testID="v7-each" /> : null}
    </Sheet>
  );
}
const s = StyleSheet.create({ fill: { flex: 1, minWidth: 0 }, top: { flexDirection: 'row', alignItems: 'center', gap: sp[12] }, more: { flexDirection: 'row' }, keys: { flexDirection: 'row', alignItems: 'center', gap: sp[10] }, key: { width: k.log, height: k.log, borderRadius: k.log / 2 } });
