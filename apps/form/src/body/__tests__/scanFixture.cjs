// Synthetic Body Scan observations with hand-computable geometry. No camera, image or person is involved.
// Coordinates are authored in image-height units centred on x = 0, then normalized into a portrait frame.
//
// Front (height units): nose y .20, shoulders ±.10 @ .30, elbows ±.20, wrists ±.30, hips ±.07 @ .525,
// knees @ .7125, ankles @ .90. Torso .225, leg .375 → torso ÷ leg .600; span .70; hip offset .025.
// Shoulder ÷ hip 1.4286, upper arm ÷ forearm 1.000, wrist span ÷ nose-to-ankle .857, thigh ÷ shin 1.000.

const WIDTH = 1200, HEIGHT = 1600, ASPECT = WIDTH / HEIGHT;
const LEG = 0.375;

function capture(changes = {}) {
  return {
    widthPx: WIDTH, heightPx: HEIGHT, zoomFactor: 1, lensType: 'rear_wide', motion: 'measured',
    pitchDeg: 0.5, rollDeg: -0.5, opticalCenter: { x: 0.5, y: 0.5 }, visionRevision: 1, deviceModel: 'iPhone16,1',
    ...changes,
  };
}

function frontPoints(torso = 0.225) {
  const hip = 0.525, shoulder = hip - torso;
  const points = { nose: [0, 0.2] };
  for (const [side, sign] of [['left', 1], ['right', -1]]) {
    points[side + 'Shoulder'] = [0.1 * sign, shoulder];
    points[side + 'Elbow'] = [0.2 * sign, shoulder];
    points[side + 'Wrist'] = [0.3 * sign, shoulder];
    points[side + 'Hip'] = [0.07 * sign, hip];
    points[side + 'Knee'] = [0.07 * sign, 0.7125];
    points[side + 'Ankle'] = [0.07 * sign, 0.9];
  }
  return points;
}

// Right side faces the camera. The far (left) chain is weaker and nearly coincident, as in a true profile.
function sidePoints(torso = 0.225) {
  const hip = 0.525;
  const points = { nose: [0.03, 0.2] };
  for (const [side, dx] of [['right', 0], ['left', 0.01]]) {
    points[side + 'Shoulder'] = [dx, hip - torso];
    points[side + 'Hip'] = [dx, hip];
    points[side + 'Knee'] = [dx, 0.7125];
    points[side + 'Ankle'] = [dx, 0.9];
  }
  return points;
}

/** One burst frame. */
function observation(view, { score = 0.95, torso = 0.225, mirror = false, capture: captureChanges = {} } = {}) {
  const meta = capture(captureChanges);
  const aspect = meta.widthPx / meta.heightPx;
  const points = view === 'front' ? frontPoints(torso) : sidePoints(torso);
  const joints = {};
  for (const [name, [x, y]] of Object.entries(points)) {
    const far = view === 'side' && name.startsWith('left');
    // The provider keeps anatomical labels when normalizing a mirrored input.
    joints[name] = { x: 0.5 + (mirror ? -x : x) / aspect, y, confidence: far ? 0.6 : score };
  }
  return { stand: 1, personCount: 1, poseCount: 1, personAligned: true, aspectRatio: aspect,
    confidence: 0.9, joints, capture: meta };
}

/** A native analyze() reply for this consent. Side torso length sets front/side disagreement. */
function pair(consent, { score = 0.95, sideScore = score, sideTorso = 0.225, front = {}, side = {} } = {}) {
  return {
    leaseId: consent.leaseId, operationId: consent.operationId,
    front: { frameId: consent.frontFrameId, view: 'front', frames: [observation('front', { score, ...front })] },
    side: consent.sideFrameId === null ? null
      : { frameId: consent.sideFrameId, view: 'side', frames: [observation('side', { score: sideScore, torso: sideTorso, ...side })] },
  };
}

/** Side torso length that yields an exact side torso ÷ leg ratio. */
const sideTorsoFor = ratio => ratio * LEG;
const consent = Object.freeze({ purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: 'synthetic-lease',
  operationId: 'synthetic-operation', frontFrameId: 'synthetic-front', sideFrameId: 'synthetic-side' });

module.exports = { WIDTH, HEIGHT, ASPECT, LEG, capture, observation, pair, sideTorsoFor, consent };
