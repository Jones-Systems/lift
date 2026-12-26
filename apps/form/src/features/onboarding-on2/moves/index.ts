// Everything the host can do: gestures, exercises made for this onboarding, and lifts taken from the shared figure engine.
import backSquat from '../../shared/figure3d/exercises/back-squat.json';
import benchPress from '../../shared/figure3d/exercises/bench-press.json';
import bentOverRow from '../../shared/figure3d/exercises/bent-over-row.json';
import bicepsCurl from '../../shared/figure3d/exercises/biceps-curl.json';
import deadlift from '../../shared/figure3d/exercises/deadlift.json';
import lateralRaise from '../../shared/figure3d/exercises/lateral-raise.json';
import overheadPress from '../../shared/figure3d/exercises/overhead-press.json';
import pullUp from '../../shared/figure3d/exercises/pull-up.json';
import pushUp from '../../shared/figure3d/exercises/push-up.json';
import romanianDeadlift from '../../shared/figure3d/exercises/romanian-deadlift.json';
import * as made from './exercises';
import * as gestures from './gestures';

export type MoveId =
  | 'rest' | 'wave' | 'offer' | 'think' | 'heart' | 'stretch' | 'cheer' | 'march' | 'sit' | 'shoulder-roll' | 'proud'
  | 'sit-to-stand' | 'squat' | 'front-squat' | 'hinge' | 'db-hinge' | 'lunge' | 'calf-raise' | 'db-press' | 'reach-press' | 'db-row' | 'band-pull' | 'lift-up' | 'balance'
  | 'back-squat' | 'bench-press' | 'bent-over-row' | 'biceps-curl' | 'deadlift' | 'lateral-raise' | 'overhead-press' | 'pull-up' | 'push-up' | 'romanian-deadlift';
export type Move = {
  id: MoveId; /** Plain name, e.g. "Sit to stand". */ name: string;
  /** The movement file. Only ever read through parseExercise. */ file: unknown;
  kind: 'gesture' | 'exercise'; /** Take only this arm from the file; the rest of the body stays at rest. */ arm?: 'right';
  /** Degrees the figure is best seen from: 0 faces us, positive shows its left side. */ yaw: number;
  /** Rep position 0..1 of the most telling still pose. */ still: number;
  /** Metres: draw a stool this high under it. */ seat?: number; /** Draw a band between the hands. */ band?: boolean; /** Draw an exercise ball between the hands. */ ball?: boolean;
  /** What is in the hands. */ gear: 'bodyweight' | 'dumbbells' | 'barbell' | 'band' | 'bar';
  /** Two or three short, friendly lines on how to do it. Gestures have none. */ cues: readonly string[];
};

type Tempo = { start: number; out: number; end: number; back: number };
/** The middle of the pause at the far end of the rep, where most moves show themselves best. */
const far = (file: { tempo: Tempo }, share = 0.5): number => { const { start, out, end, back } = file.tempo; return (start + out + end * share) / (start + out + end + back); };
const gesture = (id: MoveId, name: string, file: { tempo: Tempo }, yaw: number, more: Partial<Move> = {}): Move => ({ id, name, file, kind: 'gesture', yaw, still: far(file), gear: 'bodyweight', cues: [], ...more });
const exercise = (id: MoveId, file: { name: string; tempo: Tempo; cues: readonly string[] }, gear: Move['gear'], yaw: number, more: Partial<Move> = {}): Move => ({ id, name: file.name, file, kind: 'exercise', yaw, still: far(file), gear, cues: file.cues, ...more });

export const MOVES: Readonly<Record<MoveId, Move>> = {
  rest: gesture('rest', 'Standing easy', gestures.rest, 12, { still: 0 }),
  wave: gesture('wave', 'Hello', gestures.wave, 8, { still: 0.2 }),
  offer: gesture('offer', 'Here you go', gestures.offer, 14),
  think: gesture('think', 'Hmm', gestures.think, 16, { arm: 'right' }),
  heart: gesture('heart', 'From the heart', gestures.heart, 8, { arm: 'right' }),
  stretch: gesture('stretch', 'Big stretch', gestures.stretch, 18),
  cheer: gesture('cheer', 'Hooray', gestures.cheer, 8),
  march: gesture('march', 'Easy walk', gestures.march, 34, { still: 0.34 }),
  sit: gesture('sit', 'Sitting easy', gestures.sit, 38, { seat: 0.45 }),
  'shoulder-roll': gesture('shoulder-roll', 'Shoulder circles', gestures.shoulderRoll, 24, { still: 0.25 }),
  proud: gesture('proud', 'Standing proud', gestures.proud, 14),
  'sit-to-stand': exercise('sit-to-stand', made.sitToStand, 'bodyweight', 58, { seat: 0.45 }),
  squat: exercise('squat', made.squat, 'bodyweight', 48),
  'front-squat': exercise('front-squat', made.frontSquat, 'dumbbells', 40),
  hinge: exercise('hinge', made.hinge, 'bodyweight', 72),
  'db-hinge': exercise('db-hinge', made.dbHinge, 'dumbbells', 66),
  lunge: exercise('lunge', made.lunge, 'bodyweight', 62),
  'calf-raise': exercise('calf-raise', made.calfRaise, 'bodyweight', 68),
  'db-press': exercise('db-press', made.dbPress, 'dumbbells', 22),
  'reach-press': exercise('reach-press', made.reachPress, 'bodyweight', 22),
  'db-row': exercise('db-row', made.dbRow, 'dumbbells', 60),
  'band-pull': exercise('band-pull', made.bandPull, 'band', 20, { band: true }),
  'lift-up': exercise('lift-up', made.liftUp, 'bodyweight', 42, { still: 0, ball: true }),
  balance: exercise('balance', made.balance, 'bodyweight', 24, { still: 0.25 }),
  'back-squat': exercise('back-squat', { ...backSquat, cues: ['Rest the bar across your upper back', 'Knees follow your toes', 'Whole foot stays on the floor'] }, 'barbell', 48, { file: backSquat }),
  'bench-press': exercise('bench-press', { ...benchPress, cues: ['Feet flat, shoulders snug on the bench', 'Lower the bar softly to your chest', 'Press it back up over your shoulders'] }, 'barbell', 62, { file: benchPress }),
  'bent-over-row': exercise('bent-over-row', { ...bentOverRow, cues: ['Lean over with a long back', 'Pull the bar to your belly', 'Lower it with control'] }, 'barbell', 60, { file: bentOverRow }),
  'biceps-curl': exercise('biceps-curl', { ...bicepsCurl, cues: ['Keep your elbows by your sides', 'Curl up without leaning back', 'Lower slowly'] }, bicepsCurl.load.kind === 'barbell' ? 'barbell' : 'dumbbells', 36, { file: bicepsCurl }),
  deadlift: exercise('deadlift', { ...deadlift, cues: ['Stand close, bar over your shoelaces', 'Push the floor away', 'Stand tall, then lower with control'] }, 'barbell', 58, { file: deadlift, still: 0.16 }),
  'lateral-raise': exercise('lateral-raise', { ...lateralRaise, cues: ['Lift your arms out to shoulder height', 'Keep your elbows soft', 'Shoulders stay low and easy'] }, 'dumbbells', 14, { file: lateralRaise }),
  'overhead-press': exercise('overhead-press', { ...overheadPress, cues: ['Start with the bar at your collarbones', 'Press up and let your head move through', 'Finish tall with your ribs down'] }, 'barbell', 30, { file: overheadPress }),
  'pull-up': exercise('pull-up', { ...pullUp, cues: ['Start from long arms', 'Pull your elbows down to your sides', 'Lower all the way with control'] }, 'bar', 32, { file: pullUp }),
  'push-up': exercise('push-up', { ...pushUp, cues: ['Hands just wider than your shoulders', 'Body stays in one long line', 'Lower your chest, then push away'] }, 'bodyweight', 66, { file: pushUp }),
  'romanian-deadlift': exercise('romanian-deadlift', { ...romanianDeadlift, cues: ['Push your hips back, knees soft', 'Bar stays close to your legs', 'Keep your back long'] }, 'barbell', 66, { file: romanianDeadlift }),
};
