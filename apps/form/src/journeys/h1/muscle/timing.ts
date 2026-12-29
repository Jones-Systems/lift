// When each muscle works hardest in a rep: a trial for all 12 lifts, kept in the viewer until the look is confirmed.
// A level says how hard a muscle works compared with its own hardest moment in the same rep. One muscle's level says nothing
// about another's. `basis` says where each curve comes from, and the page repeats it.
import type { Exercise } from '../../../features/shared/figure3d/exercise';
import { phaseAt } from '../../../features/shared/figure3d/track';

/** [how high the load is, 0 at the bottom of its travel and 1 at the top; level 0 to 1]. A single point is one average for the whole
 * half: it says nothing about where in the half the muscle peaks or whether it holds, so neither is ever claimed. */
type Curve = readonly (readonly [number, number])[];
type Half = Record<string, Curve>;
/** `measured`: the muscle's electrical activity was recorded through this movement. `calculated`: from the weight, the leverage and
 * computer models. `estimated`: our best reading, pieced together from related movements, muscles that do the same job, models or one person. */
export type Basis = 'measured' | 'calculated' | 'estimated';
export type Timing = {
  lift: Half; lower: Half; /** One for every muscle, or one for each half where they differ. */ basis: Record<string, Basis | Record<'lift' | 'lower', Basis>>; /** Who and what stands behind the curves, in plain words. */ from: string;
  /** Set when the curves are about one leg only. The other leg is then left unmarked. */ side?: 'L' | 'R';
  /** Where the camera starts, or the muscles that matter are out of sight. */ view: [yaw: number, pitch: number, zoom: number, rise: number];
  /** Stills worth stopping at, for people who have asked for less motion: name, half, height. */ moments: [string, 'lift' | 'lower', number][];
  sources: { title: string; url: string }[];
  /** One sentence for each half. It stays up for the whole half, since a name that comes and goes in half a second cannot be read. */ says: { lift: string; lower: string };
};

export const TIMINGS: Record<string, Timing> = {
  // Up: the printed traces of two studies, at 80% of the one-rep maximum and in a six-rep maximum. The first has the chest easing
  // before the triceps and the second has them easing together, so the chest is held until both agree that it falls. Down: the first only.
  'bench-press': {
    lift: {
      pecs: [[0, 0.86], [0.08, 0.93], [0.45, 1], [0.75, 0.92], [0.88, 0.72], [1, 0.5]],
      triceps: [[0, 0.55], [0.12, 0.84], [0.3, 1], [0.75, 0.95], [0.88, 0.78], [1, 0.65]],
      deltFront: [[0, 0.91], [0.08, 1], [0.35, 0.88], [0.52, 0.85], [0.7, 0.58], [0.88, 0.38], [1, 0.3]],
    },
    lower: {
      pecs: [[0, 0.86], [0.05, 0.76], [0.43, 0.72], [0.7, 0.65], [1, 0.39]],
      triceps: [[0, 0.37], [0.05, 0.37], [0.43, 0.47], [0.7, 0.43], [1, 0.34]],
      deltFront: [[0, 0.91], [0.05, 0.79], [0.43, 0.61], [0.7, 0.42], [1, 0.23]],
    },
    basis: { pecs: 'measured', triceps: 'measured', deltFront: 'measured' }, from: 'Trained lifters with heavy weights, in two studies that agree on the shape.',
    view: [2.55, 0.68, 1.25, 0.06], moments: [['Lowering', 'lower', 0.5], ['Off the chest', 'lift', 0.08], ['Half way', 'lift', 0.4], ['Near the top', 'lift', 0.9]],
    sources: [{ title: 'Król and Gołaś 2017, bench press at 70 to 100% of maximum', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5400411/' }, { title: 'Mausehund and others 2022, bench press joint moments and muscle activity', url: 'https://doi.org/10.1519/JSC.0000000000003948' }],
    says: { lift: 'Chest and front delt first, triceps soon after. All ease near the top.', lower: 'Chest and front delt build as the bar comes down.' },
  },
  // Glutes and inner thigh going up: 85% of maximum, with the bar passing the knees at the same place as on this figure.
  // Quads, back and all the lowering: thirds of the bar's travel in a two-rep-maximum set. Going up, the differences between thirds
  // for the back are smaller than the study can tell apart, so it is drawn as what it is: busy all the way.
  // Hamstrings going up: that study and a twelve-rep-maximum one, which reads half as much while the knees are bent past 60 degrees.
  // On this figure that is the first fifth of the way up. After it neither study shows a clear change, so they build and then hold.
  // Inner thigh going down is an estimate: its own way up, at the share the glutes kept.
  'deadlift': {
    lift: {
      gluteMax: [[0, 0.77], [0.09, 0.83], [0.22, 0.92], [0.425, 1], [0.58, 0.95], [0.72, 0.72], [0.86, 0.47], [1, 0.32]],
      hams: [[0, 0.6], [0.1, 0.72], [0.22, 0.92], [0.4, 1], [0.6, 1], [0.83, 0.88], [1, 0.85]],
      erectors: [[0, 1], [1, 1]],
      quads: [[0.17, 1], [0.5, 0.49], [0.83, 0.49]],
      adductors: [[0, 0.91], [0.09, 1], [0.22, 1], [0.425, 0.82], [0.58, 0.55], [0.72, 0.41], [0.86, 0.29], [1, 0.2]],
    },
    lower: {
      gluteMax: [[0.17, 0.42], [0.5, 0.36], [0.83, 0.36]],
      hams: [[0.17, 0.4], [0.5, 0.5], [0.83, 0.5]],
      erectors: [[0.17, 0.8], [0.5, 0.82], [0.83, 0.67]],
      quads: [[0.17, 0.66], [0.5, 0.37], [0.83, 0.46]],
      adductors: [[0, 0.4], [0.22, 0.42], [0.425, 0.35], [0.58, 0.25], [0.72, 0.2], [0.86, 0.15], [1, 0.12]],
    },
    basis: { gluteMax: 'measured', hams: 'measured', erectors: 'measured', quads: 'measured', adductors: { lift: 'measured', lower: 'estimated' } }, from: 'Trained lifters with heavy weights. The glutes and inner thigh rest on one study. The inner thigh going down is our estimate from the way up.',
    view: [2.36, 0.3, 1, 0.09], moments: [['Off the floor', 'lift', 0.1], ['Past the knees', 'lift', 0.47], ['Near the top', 'lift', 0.92], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Hanen and others 2025, conventional and sumo deadlift', url: 'https://doi.org/10.3389/fbioe.2025.1597209' }, { title: 'Andersen and others 2019, deadlift with constant and variable resistance', url: 'https://doi.org/10.1371/journal.pone.0211021' }, { title: 'Escamilla and others 2002, sumo and conventional deadlift', url: 'https://doi.org/10.1097/00005768-200204000-00019' }],
    says: { lift: 'Quads and inner thigh off the floor, then glutes around the knees.', lower: 'All work less on the way down. Quads pick up near the floor.' },
  },
  // Front delt and triceps: five men, recorded through ordinary push-ups. The study gives the bend of the elbow, so the height of the chest is
  // worked out from that: twice the arm's length times the cosine of half the bend. Chest and serratus: one person's trace, placed by the
  // same elbow, and kept because two groups of 13 and 19 also have both muscles easing towards the top. The groups differ on where the peak lies.
  'push-up': {
    lift: {
      pecs: [[0, 0.71], [0.21, 0.91], [0.65, 1], [0.94, 0.4], [1, 0.2]],
      triceps: [[0, 0.72], [0.12, 0.95], [0.48, 1], [0.65, 0.95], [0.8, 0.87], [0.91, 0.77], [0.97, 0.62], [1, 0.36]],
      deltFront: [[0, 0.9], [0.12, 1], [0.31, 0.94], [0.48, 0.88], [0.65, 0.8], [0.8, 0.7], [0.91, 0.54], [0.97, 0.39], [1, 0.2]],
      serratus: [[0, 0.65], [0.21, 1], [0.65, 0.85], [0.94, 0.54], [1, 0.42]],
    },
    lower: {
      pecs: [[0, 0.71], [0.22, 0.57], [0.65, 0.41], [0.95, 0.25], [1, 0.2]],
      triceps: [[0, 0.72], [0.07, 0.67], [0.28, 0.64], [0.46, 0.64], [0.65, 0.6], [0.81, 0.55], [0.92, 0.46], [1, 0.36]],
      deltFront: [[0, 0.9], [0.07, 0.8], [0.15, 0.71], [0.28, 0.68], [0.46, 0.62], [0.65, 0.54], [0.81, 0.45], [0.92, 0.35], [1, 0.2]],
      serratus: [[0, 0.65], [0.22, 0.46], [0.65, 0.42], [0.95, 0.35], [1, 0.31]],
    },
    basis: { triceps: 'measured', deltFront: 'measured', pecs: 'estimated', serratus: 'estimated' }, from: 'Five men doing ordinary push-ups. Chest and serratus follow one person, and two larger groups agree that both ease near the top.',
    view: [0.62, -0.2, 1.2, 0.06], moments: [['Lowering', 'lower', 0.5], ['Off the floor', 'lift', 0.12], ['Half way', 'lift', 0.5], ['Near the top', 'lift', 0.95]],
    sources: [{ title: 'Runciman 1993, shoulder muscles in the push-up', url: 'https://doi.org/10.48730/wdwz-4p49' }, { title: 'Marcolin and others 2015, push-up variants', url: 'https://doi.org/10.4085/1062-6050-50.9.09' }, { title: 'Fan and others 2025, muscle patterns in push-ups', url: 'https://doi.org/10.22514/jomh.2025.106' }, { title: 'Lin and others 2026, push-ups on stable and unstable surfaces', url: 'https://doi.org/10.1186/s13102-026-01582-3' }],
    says: { lift: 'All four push hardest from the floor to past half way, then ease.', lower: 'All build as you go down, but work less than on the way up.' },
  },
  // Delts and triceps: effort at the shoulder and elbow in a seated eight-rep-maximum press, by height. A delt needs more activity for the
  // same effort the higher the arm is, so the shoulder's effort is weighted by that. The result dips a little at a fifth of the way up, which is
  // finer than the method can tell, so it is drawn level. The side delt shares the front delt's curve. Lowering: the same shape at the share a
  // group kept on the way down. Traps and serratus: raising the arms to the same angles against resistance, with no press.
  'overhead-press': {
    lift: {
      deltFront: [[0, 0.95], [0.2, 0.95], [0.46, 1], [0.63, 0.97], [0.81, 0.71], [1, 0.3]],
      deltSide: [[0, 0.95], [0.2, 0.95], [0.46, 1], [0.63, 0.97], [0.81, 0.71], [1, 0.3]],
      triceps: [[0, 0.56], [0.2, 0.69], [0.46, 0.83], [0.63, 1], [0.81, 1], [1, 0.71]],
      trapUpper: [[0, 0.62], [0.25, 0.8], [0.5, 1], [0.75, 0.99], [1, 0.94]],
      trapLower: [[0, 0.77], [0.25, 0.8], [0.5, 0.85], [0.75, 0.92], [1, 1]],
      serratus: [[0, 0.45], [0.25, 0.67], [0.5, 0.86], [0.75, 0.96], [1, 1]],
    },
    lower: {
      deltFront: [[0, 0.58], [0.2, 0.58], [0.46, 0.61], [0.63, 0.59], [0.81, 0.43], [1, 0.2]],
      deltSide: [[0, 0.48], [0.2, 0.48], [0.46, 0.51], [0.63, 0.49], [0.81, 0.36], [1, 0.2]],
      triceps: [[0, 0.29], [0.2, 0.35], [0.46, 0.42], [0.63, 0.51], [0.81, 0.51], [1, 0.36]],
      trapUpper: [[0, 0.36], [0.25, 0.42], [0.5, 0.55], [0.75, 0.64], [1, 0.76]],
      trapLower: [[0, 0.42], [0.25, 0.47], [0.5, 0.6], [0.75, 0.75], [1, 0.8]],
      serratus: [[0, 0.4], [0.25, 0.46], [0.5, 0.58], [0.75, 0.71], [1, 0.88]],
    },
    basis: { deltFront: 'calculated', deltSide: 'calculated', triceps: 'calculated', trapUpper: 'estimated', trapLower: 'estimated', serratus: 'estimated' }, from: 'Effort at the shoulder and elbow of 11 trained men pressing while seated. Traps and serratus come from raising the arms, not from a press.',
    view: [0.55, 0.1, 0.95, 0], moments: [['Off the shoulders', 'lift', 0.05], ['Half way', 'lift', 0.5], ['Near the top', 'lift', 0.85], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Gundersen and others 2025, grip width in the shoulder press', url: 'https://doi.org/10.1080/14763141.2025.2590028' }, { title: 'Padovan and others 2025, front and back overhead press', url: 'https://doi.org/10.5114/jhk/205466' }, { title: 'Ebaugh and others 2005, shoulder muscles when raising the arm', url: 'https://doi.org/10.1016/j.clinbiomech.2005.03.008' }, { title: 'Wochatz and others 2017, shoulder blade muscles by arm angle', url: 'https://doi.org/10.1080/23335432.2017.1364668' }, { title: 'Sungkue and others 2024, shoulder blade muscles when raising the arm', url: 'https://doi.org/10.5114/jhk/186972' }],
    says: { lift: 'Delts from the shoulders to past half way. Triceps through the top half.', lower: 'All work less on the way down.' },
  },
  // 13 climbers doing full pull-ups on a deep flat hold, with the body's height recorded alongside. No study gives the same for a bar, only when each
  // muscle peaks: lower traps early, then biceps and lats, both about three quarters of the way up. The climbers' biceps ease from half way, so
  // the biceps are held until both agree that they fall. Rear delt: a front pulldown, split where the upper arm is level. Rhomboids are an
  // estimate: early with the lower traps, which steady the same shoulder blade, then a steady middle level as in the one model there is.
  'pull-up': {
    lift: {
      lats: [[0, 0.3], [0.09, 0.53], [0.29, 0.83], [0.67, 0.9], [0.97, 1], [1, 0.83]],
      biceps: [[0, 0.35], [0.09, 0.65], [0.29, 1], [0.45, 1], [0.76, 0.86], [0.9, 0.5], [1, 0.13]],
      trapLower: [[0, 0.81], [0.04, 1], [0.18, 0.86], [0.45, 0.59], [0.82, 0.54], [1, 0.54]],
      deltRear: [[0.25, 0.76], [0.75, 1]],
      rhomboids: [[0, 0.85], [0.06, 1], [0.25, 0.75], [0.5, 0.78], [0.75, 0.7], [1, 0.5]],
    },
    lower: {
      lats: [[0, 0.08], [0.12, 0.2], [0.28, 0.3], [0.5, 0.45], [0.76, 0.66], [1, 0.83]],
      biceps: [[0, 0.13], [0.05, 0.31], [0.34, 0.49], [0.5, 0.44], [0.84, 0.27], [1, 0.13]],
      trapLower: [[0, 0.76], [0.12, 0.81], [0.28, 0.81], [0.5, 0.76], [0.76, 0.65], [1, 0.54]],
      deltRear: [[0.25, 0.33], [0.75, 0.48]],
      rhomboids: [[0, 0.6], [0.3, 0.5], [0.75, 0.45], [1, 0.45]],
    },
    basis: { lats: 'measured', biceps: 'measured', trapLower: 'measured', deltRear: 'estimated', rhomboids: 'estimated' }, from: '13 climbers on a deep climbing hold, checked against 25 people on a bar. The two disagree on when the biceps ease. Rear shoulders come from a pulldown. Rhomboids are our estimate from a computer model and the lower traps.',
    view: [2.2, 0.1, 1.05, 0.04], moments: [['Leaving the hang', 'lift', 0.08], ['Half way', 'lift', 0.5], ['Near the bar', 'lift', 0.95], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Alpsoy 2024, climbers doing pull-ups on different holds', url: 'https://openaccess.hacettepe.edu.tr/items/56593e91-58c7-4318-84d4-0ac69d03e07d' }, { title: 'Youdas and others 2010, muscle activity in the pull-up', url: 'https://doi.org/10.1519/JSC.0b013e3181f1598c' }, { title: 'Pugh 2003, front and rear lat pulldown', url: 'https://ufdcimages.uflib.ufl.edu/uf/e0/00/07/72/00001/pugh_g.pdf' }, { title: 'Urbanczyk and others 2020, computer model of the pull-up', url: 'https://doi.org/10.1111/sms.13780' }],
    says: { lift: 'Lower traps first, then biceps and lats. The biceps ease near the bar.', lower: 'Lats ease as you lower. Lower traps stay on.' },
  },
  // The front leg only. Going up: the mean of the measured effort at the joint and two computer models of a split squat, each against its own top.
  // They agree that the bottom is hardest and differ on how fast the quads ease. Going down: the same shape at the share a group kept on the way down in a
  // loaded forward lunge (quads 0.6, glutes 0.5, hamstrings 0.9), meeting the way up at the bottom, where the pose is the same.
  // Side glutes: one model, and as busy down as up in that group, but at no known height. Inner thigh is an estimate: bent
  // this deep it helps the glutes straighten the hip, so it follows the effort at the hip, and goes down at the share the glutes kept.
  'reverse-lunge': {
    side: 'L',
    lift: {
      quads: [[0, 1], [0.1, 0.97], [0.2, 0.89], [0.32, 0.78], [0.44, 0.67], [0.6, 0.46], [0.78, 0.2]],
      gluteMax: [[0, 1], [0.1, 0.93], [0.2, 0.84], [0.32, 0.7], [0.44, 0.57], [0.6, 0.4], [0.78, 0.28]],
      hams: [[0, 1], [0.1, 0.86], [0.2, 0.72], [0.32, 0.59], [0.44, 0.51], [0.6, 0.49], [0.78, 0.6]],
      gluteMed: [[0, 0.71], [0.24, 0.85], [0.44, 0.94], [0.62, 0.91], [0.78, 1]],
      adductors: [[0, 1], [0.16, 0.97], [0.24, 0.9], [0.39, 0.72], [0.51, 0.57], [0.61, 0.45], [0.78, 0.3]],
    },
    lower: {
      quads: [[0, 1], [0.1, 0.79], [0.2, 0.56], [0.32, 0.34], [0.44, 0.29], [0.6, 0.2], [0.78, 0.09]],
      gluteMax: [[0, 1], [0.1, 0.71], [0.2, 0.44], [0.32, 0.2], [0.44, 0.16], [0.6, 0.11], [0.78, 0.08]],
      hams: [[0, 1], [0.1, 0.81], [0.2, 0.64], [0.32, 0.49], [0.44, 0.42], [0.6, 0.41], [0.78, 0.5]],
      gluteMed: [[0.5, 0.88]],
      adductors: [[0, 1], [0.1, 0.75], [0.24, 0.5], [0.39, 0.37], [0.51, 0.29], [0.61, 0.23], [0.78, 0.15]],
    },
    basis: { quads: 'calculated', gluteMax: 'calculated', hams: 'calculated', gluteMed: 'calculated', adductors: 'estimated' }, from: 'The front leg only. From the leverage and computer models of a split squat with a barbell, not a recorded reverse lunge. Inner thigh is our estimate from the effort at the hip.',
    view: [1.9, 0.12, 1.15, 0.06], moments: [['Lowering', 'lower', 0.5], ['Out of the bottom', 'lift', 0.05], ['Half way', 'lift', 0.5], ['Near the top', 'lift', 0.85]],
    sources: [{ title: 'Song and others 2023, split squat step length', url: 'https://doi.org/10.3389/fbioe.2023.1277493' }, { title: 'Schellenberg and others 2017, muscle forces in split squats', url: 'https://doi.org/10.1186/s13102-017-0077-x' }, { title: 'Jaeggi and others 2024, muscle forces in split squats', url: 'https://doi.org/10.3390/jfmk9020068' }, { title: 'Escamilla and others 2025, muscle activity in forward lunges', url: 'https://doi.org/10.3390/jfmk10010042' }],
    says: { lift: 'Quads, glutes and hamstrings drive you out of the bottom, then ease.', lower: 'The bottom is the hardest part.' },
  },
  // 14 men at 80% of their maximum. The study gives ten moments with the bend of the knee at each, and the knee gives the height. Quads: the two
  // outer heads. The third, which also crosses the hip, is busiest around the turn. Inner thigh is an estimate, half way
  // between models of its largest muscle and one recording of a smaller one that hardly changes. It goes down at the share the glutes kept.
  'back-squat': {
    lift: {
      quads: [[0, 0.84], [0.1, 0.89], [0.21, 1], [0.45, 0.92], [0.74, 0.66], [0.94, 0.59]],
      gluteMax: [[0, 0.5], [0.1, 0.59], [0.21, 0.83], [0.45, 1], [0.74, 0.74], [0.94, 0.5]],
      erectors: [[0, 0.89], [0.1, 1], [0.21, 0.96], [0.45, 0.81], [0.74, 0.56], [0.94, 0.51]],
      adductors: [[0, 0.95], [0.25, 1], [0.58, 0.9], [0.75, 0.7], [1, 0.35]],
    },
    lower: {
      quads: [[0, 0.84], [0.16, 0.79], [0.37, 0.75], [0.63, 0.74], [0.86, 0.61], [0.98, 0.6]],
      gluteMax: [[0, 0.5], [0.16, 0.43], [0.63, 0.43], [0.86, 0.39], [0.98, 0.43]],
      erectors: [[0, 0.89], [0.16, 0.77], [0.37, 0.67], [0.63, 0.6], [0.86, 0.53], [0.98, 0.53]],
      adductors: [[0, 0.95], [0.16, 0.72], [0.37, 0.58], [0.63, 0.5], [0.86, 0.32], [1, 0.3]],
    },
    basis: { quads: 'measured', gluteMax: 'measured', erectors: 'measured', adductors: 'estimated' }, from: '14 men at 80% of their maximum, and 18 people with a heavier weight who agree on the order. Inner thigh is our estimate from computer models and one recording.',
    view: [2.2, 0.2, 1.05, 0.02], moments: [['Lowering', 'lower', 0.5], ['Out of the bottom', 'lift', 0.12], ['Half way', 'lift', 0.48], ['Near the top', 'lift', 0.9]],
    sources: [{ title: 'Yavuz and Erdag 2017, back squat at 80 to 100% of maximum', url: 'https://doi.org/10.1155/2017/9084725' }, { title: 'Larsen and others 2021, back squat with different bar and foot positions', url: 'https://doi.org/10.3389/fspor.2021.719013' }, { title: 'Vigotsky and Bryanton 2016, model of the hip muscles in the squat', url: 'https://andrewvigotsky.com/abstracts/Vigotsky_2016_ASB_squat_model.pdf' }, { title: 'Pürzel and others 2025, muscle forces in the squat', url: 'https://doi.org/10.1111/sms.70058' }],
    says: { lift: 'Quads and low back drive you out of the bottom, then glutes around half way.', lower: 'Quads and low back build as you go down.' },
  },
  // Hamstrings: 11 men, one head only. The study draws the angle of the hip above the muscle, so both are read at the same moment and the hip
  // gives the height. The rest are estimates. Glutes and back have one measured average for each half, which sets how much less they do going down.
  // The glutes' shape is half way between the effort at the hip and their recording above the knees in a deadlift. The back eases a little as the
  // chest comes up. Inner thigh follows the effort at the hip.
  'romanian-deadlift': {
    lift: {
      hams: [[0, 0.77], [0.1, 0.96], [0.21, 1], [0.4, 0.96], [0.62, 0.88], [0.8, 0.78], [0.9, 0.67], [1, 0.45]],
      gluteMax: [[0, 0.97], [0.18, 1], [0.4, 0.94], [0.6, 0.77], [0.8, 0.55], [1, 0.26]],
      erectors: [[0, 1], [0.5, 0.9], [1, 0.7]],
      adductors: [[0.21, 1], [0.52, 0.88], [0.76, 0.69], [0.93, 0.43], [0.99, 0.21]],
    },
    lower: {
      hams: [[0, 0.77], [0.1, 0.62], [0.27, 0.53], [0.6, 0.5], [0.9, 0.45], [1, 0.42]],
      gluteMax: [[0, 0.85], [0.18, 0.8], [0.4, 0.75], [0.6, 0.62], [0.8, 0.44], [1, 0.24]],
      erectors: [[0, 0.8], [0.5, 0.67], [1, 0.55]],
      adductors: [[0, 0.88], [0.21, 0.8], [0.52, 0.7], [0.76, 0.55], [0.93, 0.35], [1, 0.2]],
    },
    basis: { hams: 'measured', gluteMax: 'estimated', erectors: 'estimated', adductors: 'estimated' }, from: '11 men for the hamstrings. For glutes and back, 10 bodybuilders show how much less they do going down. Where they peak is our estimate from the leverage and the deadlift, and so is the inner thigh.',
    view: [2.36, 0.18, 1, 0.03], moments: [['Lowering', 'lower', 0.5], ['Out of the bottom', 'lift', 0.15], ['Half way', 'lift', 0.5], ['Near the top', 'lift', 0.95]],
    sources: [{ title: 'Li and Liu 2023, hamstrings in the Romanian deadlift', url: 'https://doi.org/10.1016/j.jelekin.2023.102812' }, { title: 'Coratella and others 2022, Romanian and other deadlifts', url: 'https://doi.org/10.3390/ijerph19031903' }],
    says: { lift: 'Hamstrings are busiest just after the turn, then ease towards the top.', lower: 'Hamstrings do about half as much on the way down, until you near the bottom.' },
  },
  // Eight trained men, thirds by the bend of the elbow. The first two thirds are over by half way up, so the last covers the whole upper half and no
  // study can say what the squeeze at the top adds. The rest are estimates. Rhomboids: the middle traps' curve, since both pull the shoulder blades
  // together. Rear delt: builds with the row, and goes down at the share it kept in a seated row, which has one average for each half.
  'bent-over-row': {
    lift: { lats: [[0.05, 0.58], [0.26, 1], [0.68, 0.98]], trapMid: [[0.05, 1], [0.26, 0.94], [0.68, 0.83]], rhomboids: [[0.05, 1], [0.26, 0.94], [0.68, 0.83]], deltRear: [[0.05, 0.6], [0.3, 0.85], [0.7, 1]], biceps: [[0.05, 0.78], [0.26, 1], [0.68, 0.92]], trapLower: [[0.05, 1], [0.26, 0.89], [0.68, 0.73]] },
    lower: { lats: [[0.05, 0.33], [0.26, 0.35], [0.68, 0.6], [1, 0.79]], trapMid: [[0.05, 0.46], [0.26, 0.46], [0.68, 0.63], [1, 0.73]], rhomboids: [[0.05, 0.46], [0.26, 0.46], [0.68, 0.63], [1, 0.73]], deltRear: [[0.05, 0.24], [0.3, 0.3], [0.7, 0.4], [1, 0.6]], biceps: [[0.05, 0.33], [0.26, 0.44], [0.68, 0.7], [1, 0.81]], trapLower: [[0.05, 0.79], [0.26, 0.43], [0.68, 0.49], [1, 0.61]] },
    basis: { lats: 'measured', trapMid: 'measured', biceps: 'measured', trapLower: 'measured', rhomboids: 'estimated', deltRear: 'estimated' }, from: 'Eight trained men. Rhomboids are our estimate from the middle traps, which do the same job. Rear shoulders are our estimate from a seated row.',
    view: [2.3, 0.42, 1.2, 0.02], moments: [['Off the hang', 'lift', 0.06], ['Half way', 'lift', 0.5], ['At the belly', 'lift', 0.97], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Handa and others 2005, rows and pulldowns', url: 'https://doi.org/10.7600/jspfsm.54.159' }, { title: 'Padovan and others 2026, narrow and wide seated row', url: 'https://doi.org/10.5114/jhk/209550' }],
    says: { lift: 'Middle and lower traps first. Lats and biceps soon join.', lower: 'All work less on the way down. Lower traps pick up near the bottom.' },
  },
  // Biceps: 22 trained men, thirds by the bend of the elbow, with a light weight and slowly. The weight is hardest to hold half way up, yet the biceps
  // are busiest above that, where they are short. Forearm: the muscle on its thumb side only, bending the arm with no weight. Its lowering is
  // the biceps' shape at the share it kept in a curl where the palm turns.
  'biceps-curl': {
    lift: { biceps: [[0.18, 0.57], [0.53, 0.72], [0.84, 1]], forearm: [[0, 0.57], [0.18, 0.7], [0.53, 0.89], [0.84, 1]] },
    lower: { biceps: [[0.18, 0.45], [0.53, 0.5], [0.84, 0.58], [1, 0.79]], forearm: [[0.18, 0.37], [0.53, 0.41], [0.84, 0.47], [1, 0.74]] },
    basis: { biceps: 'measured', forearm: 'estimated' }, from: '22 trained men curling a light weight slowly. Forearm is the thumb side only, from bending the arm without a weight.',
    view: [0.7, 0.12, 1.45, -0.14], moments: [['Off the thighs', 'lift', 0.1], ['Half way', 'lift', 0.5], ['Near the top', 'lift', 0.9], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Oliveira and others 2009, three dumbbell curls', url: 'https://www.jssm.org/volume08/iss1/cap/jssm-08-24.pdf' }, { title: 'Kleiber and others 2015, biceps and forearm by elbow angle', url: 'https://doi.org/10.3389/fphys.2015.00215' }, { title: 'Marcolin and others 2018, biceps and forearm in three curls', url: 'https://doi.org/10.7717/peerj.5165' }],
    says: { lift: 'Both build as the weight comes up. The top third is hardest on the biceps.', lower: 'Both do about half as much on the way down.' },
  },
  // Ten people raising a light dumbbell at a slant in front, straight arm, thumb out, on past shoulder height. Its arcs either side of the top of this
  // lift place the last point. The cuff is the mean of two of its muscles. Front delt: 13 men raising the bare arm, with the lowering set to the
  // share a group kept in a lateral raise. Close to this lift but not this lift, so all of it is marked as estimated.
  'lateral-raise': {
    lift: {
      deltSide: [[0.04, 0.28], [0.41, 0.51], [0.82, 0.84], [1, 1]],
      deltFront: [[0.04, 0.6], [0.41, 0.79], [0.82, 0.95], [1, 1]],
      trapUpper: [[0.04, 0.56], [0.41, 0.8], [0.82, 0.97], [1, 1]],
      serratus: [[0.04, 0.4], [0.41, 0.69], [0.82, 0.97], [1, 1]],
      cuff: [[0.04, 0.48], [0.41, 0.77], [0.82, 0.98], [1, 1]],
    },
    lower: {
      deltSide: [[0.04, 0.15], [0.41, 0.31], [0.82, 0.49], [1, 0.82]],
      deltFront: [[0.04, 0.51], [0.41, 0.72], [0.82, 0.83], [1, 0.84]],
      trapUpper: [[0.04, 0.19], [0.41, 0.39], [0.82, 0.53], [1, 0.82]],
      serratus: [[0.04, 0.08], [0.41, 0.23], [0.82, 0.48], [1, 0.82]],
      cuff: [[0.04, 0.25], [0.41, 0.45], [0.82, 0.6], [1, 0.82]],
    },
    basis: { deltSide: 'estimated', deltFront: 'estimated', trapUpper: 'estimated', serratus: 'estimated', cuff: 'estimated' }, from: 'Ten people raising light dumbbells at a slant in front and past shoulder height. Front shoulders come from raising the bare arm.',
    view: [2.2, 0.16, 1.4, -0.1], moments: [['Off the sides', 'lift', 0.08], ['Half way', 'lift', 0.5], ['Shoulder height', 'lift', 0.97], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Sciascia and others 2012, shoulder muscles in four exercises', url: 'https://doi.org/10.1155/2012/783824' }, { title: 'Schwartz and others 2017, raising and lowering the arm', url: 'https://doi.org/10.1016/j.jelekin.2017.08.005' }, { title: 'Coratella and others 2020, lateral raise variations', url: 'https://doi.org/10.3390/ijerph17176015' }],
    says: { lift: 'All of them build together. Shoulder height is the hardest part.', lower: 'All ease on the way down. The front delt eases least.' },
  },
  // 18 people rising on both feet with no extra weight: the mean of the two calf muscles, one of which eases a little before the top while the other still
  // builds. The study goes by time. A smooth rise and its one drawn ankle place the same moments differently, so each point sits between the two.
  // Lowering is an estimate from a drawing of one person. A second group found no clear difference between moments.
  'calf-raise': {
    lift: { calves: [[0.04, 0.55], [0.27, 0.87], [0.5, 0.96], [0.72, 1], [0.9, 0.92]] }, lower: { calves: [[0, 0.25], [0.3, 0.35], [0.65, 0.55], [0.9, 0.6], [1, 0.75]] },
    basis: { calves: { lift: 'measured', lower: 'estimated' } }, from: '18 people using only their own weight on the way up. The way down is our estimate from one person.',
    view: [2.5, 0.08, 1.6, 0.4], moments: [['Off the floor', 'lift', 0.05], ['Half way', 'lift', 0.5], ['At the top', 'lift', 0.97], ['Lowering', 'lower', 0.5]],
    sources: [{ title: 'Takasaki and others 2025, calf muscles through a heel raise', url: 'https://doi.org/10.1589/rika.40.68' }],
    says: { lift: 'Calves build fast and stay on to the top.', lower: 'Calves ease as the heels come down.' },
  },
};

export const STEPS = 240;
/** Seconds over which one level gives way to the next. Slow enough never to flicker, quick enough to stay with the bar. */
const EASE = 0.08;
/** From this level up a muscle is named as at its peak. At the bottom of a bench press the chest reads 0.86 and the front shoulder
 * 0.91, too close to name one and not the other. */
const NEAR = 0.85;
/** A pause may end hard work but never start it: a bar that rests on the floor is not pushed yet. Until it moves, a muscle stays below this. */
const REST = 0.78;
/** A muscle that gets this busy in the first third of a half, and stays so to its end, holds. That is worth saying, and not a peak. */
const BUSY = 0.8;
/** A curve that changes less than this has no peak to speak of. */
const FLAT = 0.15;
export type Levels = {
  muscles: string[]; /** One row per muscle: STEPS levels, evenly spaced over the rep. */ level: Float32Array[];
  /** Per step and muscle: whether to name it as near its peak. */ near: Uint8Array[];
  /** Per half: the muscles that get busy early and stay busy to its end. */ steady: Record<'lift' | 'lower', string[]>; /** Per step: 1 for the lift, 0 for the lowering. A pause belongs to the half it leads into. */ up: Uint8Array;
};

/** Which curve each muscle of the figure follows. Where the curves are about one leg, the same muscle of the other leg gets -1: it stays unmarked. */
export const slotsOf = (labels: readonly { group: string; side: string; over?: string }[], muscles: readonly string[], timing: Timing): [label: number, curve: number][] => labels.flatMap((l, i) => {
  const own = muscles.indexOf(l.group), k = own < 0 && l.over ? muscles.indexOf(l.over) : own;
  return k < 0 ? [] : [[i, timing.side && l.side && l.side !== timing.side ? -1 : k] as [number, number]];
});
/** What a muscle's curve rests on in one half. */
export const basisIn = (t: Timing, m: string, half: 'lift' | 'lower'): Basis => { const b = t.basis[m]; return typeof b === 'string' ? b : b[half]; };
const at = (c: Curve, h: number): number => {
  if (h <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i += 1) if (h <= c[i][0]) { const [a, b] = [c[i - 1], c[i]]; return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]); }
  return c[c.length - 1][1];
};
const holds = (t: Timing, half: 'lift' | 'lower', m: string): boolean => {
  const c = t[half][m]; if (c.length < 2) return false;
  // How far through the half, from its own start: lowering begins at the top.
  const order = c.map(([h, v]) => [half === 'lift' ? h : 1 - h, v]).sort((a, b) => a[0] - b[0]), i = order.findIndex((p) => p[1] >= BUSY);
  return i >= 0 && order[i][0] <= 1 / 3 && order.slice(i).every((p) => p[1] >= BUSY);
};
/** Works the whole rep out once. The rep is a loop, so its end runs on into its start. */
export function levelsOf(e: Exercise, timing: Timing): Levels {
  const { first, start, out, end, back } = e.tempo, seconds = start + out + end + back, muscles = [...e.muscles.primary, ...e.muscles.secondary];
  const steps = Array.from({ length: STEPS }, (_, i) => {
    const p = phaseAt(e, i / STEPS), h = first === 'lift' ? p.depth : 1 - p.depth;
    if (p.phase === 'lift' || p.phase === 'lower') return { h, from: p.phase, to: p.phase, x: 0 };
    // A pause runs from the end of one half to the start of the next.
    const from: 'lift' | 'lower' = (p.phase === 'end') === (first === 'lift') ? 'lift' : 'lower'; return { h, from, to: from === 'lift' ? 'lower' as const : 'lift' as const, x: p.x };
  });
  const smooth = (time: number, f: (i: number) => number) => { const spread = time / seconds * STEPS, reach = Math.ceil(spread * 3); return Float32Array.from({ length: STEPS }, (_, i) => { let s = 0, n = 0; for (let k = -reach; k <= reach; k += 1) { const w = Math.exp(-k * k / (2 * spread * spread)); s += w * f((i + k + STEPS) % STEPS); n += w; } return s / n; }); };
  const level = muscles.map((m) => { const row = steps.map((s) => { const was = at(timing[s.from][m], s.h), v = was * (1 - s.x) + at(timing[s.to][m], s.h) * s.x; return s.from !== s.to && was < NEAR ? Math.min(v, REST) : v; }); return smooth(EASE, (i) => row[i]); });
  const peaks = (half: 'lift' | 'lower', m: string) => { const v = timing[half][m].map((p) => p[1]); return Math.max(...v) - Math.min(...v) >= FLAT && !holds(timing, half, m); };
  // A pause can carry a peak from one half into the next, but never start one: a bar resting on the floor is nobody's peak.
  const near = muscles.map((m, k) => Uint8Array.from(steps, (s, i) => level[k][i] >= NEAR && [s.from, s.to].every((half) => peaks(half, m) && (s.from === s.to || at(timing[half][m], s.h) >= NEAR - 0.03)) ? 1 : 0));
  const busy = (half: 'lift' | 'lower') => muscles.filter((m) => holds(timing, half, m));
  return { muscles, level, near, steady: { lift: busy('lift'), lower: busy('lower') }, up: Uint8Array.from(steps, (s) => s.to === 'lift' ? 1 : 0) };
}
/** Reads a row at a moment of the rep, between two steps. */
export function readAt(row: Float32Array, t: number): number { const x = ((t % 1) + 1) % 1 * STEPS, i = Math.floor(x), f = x - i; return row[i % STEPS] * (1 - f) + row[(i + 1) % STEPS] * f; }
/** The moment of the rep when the load passes a height in one half. */
export function momentOf(e: Exercise, half: 'lift' | 'lower', height: number): number {
  let best = 0, gap = 9; for (let i = 0; i < STEPS; i += 1) { const p = phaseAt(e, i / STEPS), d = Math.abs((e.tempo.first === 'lift' ? p.depth : 1 - p.depth) - height); if (p.phase === half && d < gap) { gap = d; best = i / STEPS; } } return best;
}
