import CoreGraphics
import Foundation

// Deterministic, streaming per-frame movement evaluation. No model, network or randomness: the same pose and
// bar-path frames always produce the same angles, phases, reps and summaries. Shared by clip and live analysis.

/// Rep phase. `ready` is the rest position: standing for lower-first lifts, the floor or rack for lift-first ones.
enum MovementPhase: String {
  case noPose = "no_pose"
  case ready
  case eccentric
  case concentric
}

/// Geometry for the native HUD. Coordinates are normalized to the upright frame with a top-left origin.
struct MovementOverlay {
  /// Skeleton bones as joint pairs; only joints above the evaluation confidence are included.
  var bones: [(CGPoint, CGPoint)] = []
  var joints: [CGPoint] = []
  var inTargetZone = false
  /// Horizontal target line (for example knee height for a squat).
  var targetLineY: Double?
  /// Vertical plumb line through the mid-foot or shoulder.
  var plumbX: Double?
  /// The current filtered bar position, when the plate is tracked.
  var bar: CGPoint?
  var phase = MovementPhase.noPose
  var timestampSec = 0.0
}

/// Angles in degrees for the chosen (most visible) body side. Nil when a joint is missing.
struct MovementAngles {
  var kneeDeg: Double?
  var hipDeg: Double?
  /// Hip-to-knee segment above horizontal: positive when the hip is above the knee, 0 at parallel.
  var thighDeg: Double?
  /// Shoulder-to-hip segment from vertical: 0 upright, 90 horizontal.
  var torsoLeanDeg: Double?
  var elbowDeg: Double?
}

/// Per-rep record. Durations are seconds; metric values exist only with a calibrated plate.
struct MovementRepSummary {
  let index: Int
  let startSec: Double
  let turnaroundSec: Double
  let endSec: Double
  let eccentricSec: Double
  let concentricSec: Double
  let reachedTargetZone: Bool
  let minKneeDeg: Double?
  let minHipDeg: Double?
  let maxHipDeg: Double?
  let minThighDeg: Double?
  let maxTorsoLeanDeg: Double?
  let expectedMaxTorsoLeanDeg: Double?
  let minElbowDeg: Double?
  let maxElbowDeg: Double?
  /// Range of motion as a fraction of the body-segment scale (scale independent).
  let rangeOfMotionScaled: Double
  // Compare cycles in the same image coordinates. Projected limb lengths
  // vary between starts, especially when there is no rest between pulls.
  let travelInFrameHeights: Double
  let rangeOfMotionM: Double?
  /// Largest horizontal bar departure from its start position, as a fraction of frame width.
  let barDriftMaxNorm: Double?
  let barDriftMaxM: Double?
  let meanConcentricVelocityMps: Double?
  let meanPoseConfidence: Double

  var dictionary: [String: Any] {
    [
      "index": index,
      "startSec": movementRound(startSec), "turnaroundSec": movementRound(turnaroundSec), "endSec": movementRound(endSec),
      "eccentricSec": movementRound(eccentricSec), "concentricSec": movementRound(concentricSec),
      "reachedTargetZone": reachedTargetZone,
      "minKneeDeg": movementRounded(minKneeDeg, 1), "minHipDeg": movementRounded(minHipDeg, 1),
      "maxHipDeg": movementRounded(maxHipDeg, 1), "minThighDeg": movementRounded(minThighDeg, 1),
      "maxTorsoLeanDeg": movementRounded(maxTorsoLeanDeg, 1),
      "expectedMaxTorsoLeanDeg": movementRounded(expectedMaxTorsoLeanDeg, 1),
      "minElbowDeg": movementRounded(minElbowDeg, 1), "maxElbowDeg": movementRounded(maxElbowDeg, 1),
      "rangeOfMotionScaled": movementRound(rangeOfMotionScaled), "rangeOfMotionM": movementRounded(rangeOfMotionM),
      "barDriftMaxNorm": movementRounded(barDriftMaxNorm, 4), "barDriftMaxM": movementRounded(barDriftMaxM, 3),
      "meanConcentricVelocityMps": movementRounded(meanConcentricVelocityMps, 3),
      "meanPoseConfidence": movementRound(meanPoseConfidence),
    ]
  }
}

/// Compact state for one evaluated frame.
struct MovementFrameSummary {
  let timestampSec: Double
  let phase: MovementPhase
  let repCount: Int
  let inTargetZone: Bool
  let angles: MovementAngles
  let side: String?
  let poseConfidence: Double
  let barSource: BarTrackSource?
  let barDriftNorm: Double?
  let barDriftM: Double?

  var dictionary: [String: Any] {
    [
      "timestampSec": movementRound(timestampSec), "phase": phase.rawValue, "repCount": repCount,
      "inTargetZone": inTargetZone,
      "kneeDeg": movementRounded(angles.kneeDeg, 1), "hipDeg": movementRounded(angles.hipDeg, 1),
      "thighDeg": movementRounded(angles.thighDeg, 1), "torsoLeanDeg": movementRounded(angles.torsoLeanDeg, 1),
      "elbowDeg": movementRounded(angles.elbowDeg, 1),
      "side": side.map { $0 as Any } ?? NSNull(), "poseConfidence": movementRound(poseConfidence),
      "barSource": barSource.map { $0.rawValue as Any } ?? NSNull(),
      "barDriftNorm": movementRounded(barDriftNorm, 4), "barDriftM": movementRounded(barDriftM, 3),
    ]
  }
}

/// Exercise-specific targets and expectations, optionally adjusted by saved Body Scan ratios. Proportions only
/// shift expectations such as normal torso lean; they never relax a depth or lockout criterion.
struct MovementExpectations {
  let kind: MovementExerciseKind
  let proportions: BodyProportionsHint?

  /// Body Scan cut points, matching the app's structural notes.
  static let shortTorsoBelow = 0.58
  static let longThighAbove = 1.15
  static let longShinBelow = 0.95

  var expectedMaxTorsoLeanDeg: Double? {
    let base: Double
    switch kind {
    case .squat: base = 45
    case .hackSquat: base = 25
    case .overheadPress: base = 15
    case .rdl, .deadlift, .benchPress: return nil
    }
    guard kind == .squat || kind == .hackSquat else { return base }
    var adjusted = base
    if let torsoToLeg = proportions?.torsoToLeg, torsoToLeg < Self.shortTorsoBelow { adjusted += 8 }
    if let femurToTibia = proportions?.femurToTibia {
      if femurToTibia > Self.longThighAbove { adjusted += 7 } else if femurToTibia < Self.longShinBelow { adjusted -= 5 }
    }
    return adjusted
  }

  func inTargetZone(_ angles: MovementAngles, joints: MovementSideJoints) -> Bool {
    switch kind {
    case .squat, .hackSquat:
      // Hip crease at or below the top of the knee: the thigh is at or below parallel.
      guard let thigh = angles.thighDeg else { return false }
      return thigh <= 0
    case .rdl:
      guard let hip = angles.hipDeg else { return false }
      return hip <= 105
    case .deadlift:
      guard let hip = angles.hipDeg, let knee = angles.kneeDeg else { return false }
      return hip >= 165 && knee >= 160
    case .benchPress:
      guard let elbow = angles.elbowDeg else { return false }
      return elbow <= 95
    case .overheadPress:
      guard let elbow = angles.elbowDeg, let wrist = joints.wrist, let head = joints.head ?? joints.shoulder else { return false }
      return elbow >= 160 && wrist.y < head.y
    }
  }

  func targetLineY(_ joints: MovementSideJoints) -> Double? {
    switch kind {
    case .squat, .hackSquat, .rdl: return joints.knee.map { Double($0.y) }
    case .deadlift: return joints.hip.map { Double($0.y) }
    case .benchPress: return joints.shoulder.map { Double($0.y) }
    case .overheadPress: return (joints.head ?? joints.shoulder).map { Double($0.y) }
    }
  }

  func plumbX(_ joints: MovementSideJoints) -> Double? {
    switch kind {
    case .benchPress: return joints.shoulder.map { Double($0.x) }
    default: return (joints.ankle ?? joints.hip).map { Double($0.x) }
    }
  }
}

/// Joints for one body side in normalized upright coordinates.
struct MovementSideJoints {
  var shoulder: CGPoint?
  var elbow: CGPoint?
  var wrist: CGPoint?
  var hip: CGPoint?
  var knee: CGPoint?
  var ankle: CGPoint?
  var head: CGPoint?
}

/// Streaming evaluator. Feed frames in timestamp order from one queue; read reps and the final summary after.
final class LiveKinematicsEngine {
  static let jointConfidence = 0.3
  /// Excursion (in body-segment scales) that starts a rep, ends it, and the minimum counted range.
  static let startExcursion = 0.06
  static let turnaroundRetreat = 0.04
  static let minimumRange = 0.12
  static let minimumJointRange = 0.3
  static let edgeShare = 0.15
  static let turnToleranceSec = 0.2
  static let plateauShare = 0.02
  static let minimumRepeatShare = 0.8
  static let completionBand = 0.1
  static let minimumPhaseSec = 0.15
  private static let frameLimit = 36_000
  static let startWindowSec = 0.5
  static let restBand = 0.02
  static let abandonAfterSec = 12.0

  static let bones: [(String, String)] = [
    ("leftShoulder", "rightShoulder"), ("leftHip", "rightHip"), ("leftShoulder", "leftHip"), ("rightShoulder", "rightHip"),
    ("leftShoulder", "leftElbow"), ("leftElbow", "leftWrist"), ("rightShoulder", "rightElbow"), ("rightElbow", "rightWrist"),
    ("leftHip", "leftKnee"), ("leftKnee", "leftAnkle"), ("rightHip", "rightKnee"), ("rightKnee", "rightAnkle"),
    ("neck", "nose"),
  ]

  let kind: MovementExerciseKind
  let expectations: MovementExpectations
  private(set) var calibration: PlateCalibration
  /// Upright frame width / height; normalized coordinates are scaled by it before measuring angles.
  private var aspect = 1.0

  private(set) var reps: [MovementRepSummary] = []
  private(set) var phase = MovementPhase.noPose
  private(set) var framesEvaluated = 0
  private(set) var framesWithPose = 0
  private var frameIntervals: [Double] = []
  private var firstTimestamp: Double?
  private var lastTimestamp = 0.0

  private var leftScore = 0.0
  private var rightScore = 0.0
  private var smoothedSignal: Double?
  private var lastSignalTime: Double?
  private var bodyScale: Double?
  private var restSignal: Double?
  private var lastRestTime: Double?
  private var rep: RepAccumulator?
  private var barStartX: Double?
  private var lastTravelInFrameHeights: Double?
  private var sightings = Sightings()
  private var abandonedAttempt = false
  private var changedSource = false
  private var bodyCounter: LiveKinematicsEngine?

  /// Lower-first lifts move down (larger y) away from rest; lift-first lifts move up.
  private var direction: Double { kind.startsWithEccentric ? 1 : -1 }

  init(kind: MovementExerciseKind, proportions: BodyProportionsHint?, calibration: PlateCalibration = .none) {
    self.kind = kind
    expectations = MovementExpectations(kind: kind, proportions: proportions)
    self.calibration = calibration
  }

  func updateCalibration(_ calibration: PlateCalibration) { self.calibration = calibration }

  /// Drops any rep in progress and the rest reference. Call when the load source changes (a plate is anchored
  /// or cleared mid-session) so a jump between joint and plate positions is never read as movement.
  func resetLoadSignal() {
    if framesEvaluated > 0 { changedSource = true }
    clearAttempt()
  }

  private func clearAttempt() {
    smoothedSignal = nil
    lastSignalTime = nil
    restSignal = nil
    lastRestTime = nil
    rep = nil
    barStartX = nil
    lastTravelInFrameHeights = nil
    phase = framesWithPose > 0 ? .ready : .noPose
  }

  /// Evaluates one frame. `bar` is nil when no plate is being tracked.
  @discardableResult
  func evaluate(_ frame: MovementPoseFrame, bar: BarTrackPoint?, uprightSize: CGSize,
    onRep: ((MovementRepSummary) -> Void)? = nil) -> (summary: MovementFrameSummary, overlay: MovementOverlay) {
    if framesEvaluated > 0 && framesEvaluated < Self.frameLimit && frame.timestampSec > lastTimestamp {
      frameIntervals.append(frame.timestampSec - lastTimestamp)
    }
    framesEvaluated += 1
    if firstTimestamp == nil { firstTimestamp = frame.timestampSec }
    lastTimestamp = frame.timestampSec
    if uprightSize.height > 0 { aspect = Double(uprightSize.width / uprightSize.height) }

    let usable = frame.joints.filter { $0.value.confidence >= Self.jointConfidence }
    if !usable.isEmpty { framesWithPose += 1 }
    let side = chooseSide(usable)
    let joints = sideJoints(usable, side: side)
    let angles = measure(joints)
    let inZone = !usable.isEmpty && expectations.inTargetZone(angles, joints: joints)

    var overlay = MovementOverlay()
    overlay.timestampSec = frame.timestampSec
    for (a, b) in Self.bones {
      guard let first = usable[a], let second = usable[b] else { continue }
      overlay.bones.append((CGPoint(x: first.x, y: first.y), CGPoint(x: second.x, y: second.y)))
    }
    overlay.joints = usable.values.map { CGPoint(x: $0.x, y: $0.y) }
    overlay.inTargetZone = inZone
    overlay.targetLineY = expectations.targetLineY(joints)
    overlay.plumbX = expectations.plumbX(joints)
    overlay.bar = bar?.location

    // Freeze both streams and their provisional events at ten minutes
    // of 60 Hz input. Geometry and the camera overlay can still update.
    if framesEvaluated <= Self.frameLimit {
      updateScale(joints)
      // Share geometry, never the rest position, smoothing or rep state. The
      // second counter receives no bar or callback, so cannot emit duplicate events.
      if bar != nil {
        if bodyCounter == nil {
          if framesEvaluated > 1 { changedSource = true }
          bodyCounter = LiveKinematicsEngine(kind: kind, proportions: expectations.proportions)
        }
        if let body = bodyCounter {
          body.bodyScale = bodyScale
          let joint = loadSignal(joints, bar: nil)
          body.sightings.observe(joint, at: frame.timestampSec)
          body.advance(signal: joint, timestampSec: frame.timestampSec, angles: angles, inZone: inZone, bar: nil,
            poseConfidence: frame.confidence, hasPose: !usable.isEmpty, onRep: nil)
        }
      } else if bodyCounter != nil {
        changedSource = true
      }
      let signal = loadSignal(joints, bar: bar)
      sightings.observe(bar?.source == .interpolated ? nil : signal, at: frame.timestampSec)
      advance(signal: signal, timestampSec: frame.timestampSec, angles: angles, inZone: inZone, bar: bar,
        poseConfidence: frame.confidence, hasPose: !usable.isEmpty, onRep: onRep)
    }
    overlay.phase = phase

    var driftNorm: Double?
    if let barX = bar?.x, let start = barStartX ?? (phase == .ready ? barX : nil) {
      driftNorm = barX - start
    }
    let summary = MovementFrameSummary(timestampSec: frame.timestampSec, phase: phase, repCount: reps.count,
      inTargetZone: inZone, angles: angles, side: usable.isEmpty ? nil : side, poseConfidence: frame.confidence,
      barSource: bar?.source, barDriftNorm: driftNorm, barDriftM: driftNorm.flatMap { horizontalMeters($0) })
    return (summary, overlay)
  }

  // The frame events describe observed cycles. The set decision is separate:
  // two partial histories cannot be concatenated into a trusted total.
  private struct Sightings {
    var first: (time: Double, y: Double)?
    var last: (time: Double, y: Double)?
    var hidden = false
    var low = Double.infinity
    var high = -Double.infinity
    var times: [Double] = []
    var positions: [Double] = []
    var completeHistory = true
    var validTiming = true

    mutating func observe(_ y: Double?, at t: Double) {
      guard let y else { return }
      // Duplicate timestamps invalidate durations, not the observed path.
      if !y.isFinite { completeHistory = false }
      if !completeHistory || !t.isFinite || t < 0 || (times.last.map { t <= $0 } ?? false) {
        validTiming = false
      }
      if completeHistory {
        times.append(t)
        positions.append(y)
      }
      if let last, t - last.time > PlateTracker.maximumGapSec + 1e-6 { hidden = true }
      if first == nil { first = (t, y) }
      last = (t, y)
      low = min(low, y)
      high = max(high, y)
    }
  }

  private enum Failure: String {
    case hidden = "hidden_interval", start = "start_cut", end = "end_cut"
    case incomplete = "incomplete_cycles"
    case partial = "first_partial", disagreement, empty = "no_reps", changed = "source_changed"

    var coverage: String {
      switch self {
      case .hidden, .start, .end: return "no"
      default: return "not_sure"
      }
    }
  }

  private func countFailure(from start: Double, to end: Double) -> Failure? {
    guard let first = sightings.first, let last = sightings.last else { return .hidden }
    if first.time - start > PlateTracker.maximumGapSec { return .start }
    if end - last.time > PlateTracker.maximumGapSec { return .end }
    if sightings.hidden { return .hidden }
    let travel = sightings.high - sightings.low
    if let scale = bodyScale, travel >= scale * Self.minimumRange {
      let rest = direction > 0 ? sightings.low : sightings.high
      if direction * (first.y - rest) > travel * Self.edgeShare { return .start }
      if direction * (last.y - rest) > travel * Self.edgeShare { return .end }
    }
    guard let firstRep = reps.first else { return .empty }
    if firstRep.rangeOfMotionScaled < Self.minimumJointRange ||
        reps.contains(where: { firstRep.travelInFrameHeights < $0.travelInFrameHeights * Self.minimumRepeatShare }) {
      return .partial
    }
    return nil
  }

  // Refine only the selected timeline when the set closes. Keep the live
  // callback, count and agreement independent of these experimental ranges.
  private struct Edge {
    let entry: Int
    let near: Int
    var time: Double
    let error: Double
  }

  private static let timingGap = 0.15

  private static func timeRange(_ estimate: Double, _ error: Double) -> [String: Double] {
    ["estimate": estimate, "lower": max(0, estimate - error), "upper": estimate + error]
  }

  private static func duration(_ start: Edge, _ end: Edge) -> [String: Double]? {
    let error = max(turnToleranceSec / 2, start.error + end.error)
    guard error <= turnToleranceSec + 1e-6 else { return nil }
    return timeRange(max(0, end.time - start.time), min(error, turnToleranceSec))
  }

  // Same boundary convention as liftReview.repTiming. Neighbouring event
  // timestamps bound each search, so the total work is linear in set length.
  private func repTiming() -> [Any] {
    guard sightings.validTiming else { return reps.map { _ in NSNull() } }
    let t = sightings.times
    let variation = restVariation()
    let y = sightings.positions.map { direction * $0 }
    var cursor = 0
    let pivots = reps.map { cycle in
      while cursor < t.count && t[cursor] < movementRound(cycle.turnaroundSec) { cursor += 1 }
      return cursor
    }
    return pivots.enumerated().map { index, pivot -> Any in
      guard pivot < t.count else { return NSNull() }
      var left = pivot, right = pivot
      let lower = index > 0 ? pivots[index - 1] : -1
      let upper = index + 1 < pivots.count ? pivots[index + 1] : t.count
      for j in stride(from: pivot - 1, to: lower, by: -1) where y[j] < y[left] { left = j }
      for j in stride(from: pivot + 1, to: upper, by: 1) where y[j] < y[right] { right = j }
      var peak = left
      for j in left...right where y[j] > y[peak] { peak = j }
      let travel = y[peak] - max(y[left], y[right])
      guard travel > 0, left < pivot, pivot < right, y[pivot] >= y[peak] - travel / 4 else { return NSNull() }
      let band = Self.plateauShare * travel

      // Bracket the inner crossing and allow another band transit for
      // deceleration, using actual sample gaps on both sides of the hold.
      func edge(_ from: Int, _ to: Int) -> Edge {
        let step = to > from ? 1 : -1
        var entry = from
        while abs(y[entry] - y[to]) > band { entry += step }
        var near = entry
        while abs(y[near] - y[to]) > band / 4 { near += step }
        let before = t[near - step]
        let spread = abs(t[near] - t[entry])
        return Edge(entry: entry, near: near, time: (t[near] + before + Double(step) * spread) / 2,
          error: (abs(t[near] - before) + spread) / 2)
      }
      var arrival = edge(left, peak), departure = edge(right, peak)
      if arrival.time > departure.time {
        arrival.time = (arrival.time + departure.time) / 2
        departure.time = arrival.time
      }
      // A near peak followed by a dip, stall or renewed effort is not a
      // bounded arrival. Require the first observed endpoint in the interval.
      var approach = arrival.entry
      var high = y[left]
      for j in (left + 1)...peak {
        high = max(high, y[j])
        if high < y[peak] - travel * Self.completionBand { continue }
        approach = min(approach, j)
        if high - y[j] > band || t[j] - t[j - 1] > Self.timingGap { return NSNull() }
      }
      guard t[arrival.entry] - t[approach] <= 2 * Self.turnToleranceSec,
        t[arrival.near] - t[arrival.entry] <= Self.turnToleranceSec else { return NSNull() }
      var near = arrival.entry
      while near < peak && y[near] < y[peak] - band / 2 { near += 1 }
      // A later sample during a hold may be higher only by sensor jitter.
      // With no observed jitter the actual maximum must be in the bracket.
      var endpoint = arrival.near
      while endpoint < peak && y[peak] - y[endpoint] > variation { endpoint += 1 }
      guard t[endpoint] <= t[near] + Self.turnToleranceSec else { return NSNull() }
      let turn = ["turn": Self.timeRange(t[near], Self.turnToleranceSec)]
      let start = edge(peak, left), end = edge(peak, right)
      guard start.near > 0, end.near < t.count - 1, y[start.near - 1] <= y[left] + band,
        y[end.near + 1] <= y[right] + band, abs(y[left] - y[right]) <= band,
        abs(t[near] - arrival.time) <= Self.turnToleranceSec else { return turn }
      for j in (start.near + 1)...end.near {
        if t[j] - t[j - 1] > Self.timingGap || (j <= peak ? 1.0 : -1.0) * (y[j - 1] - y[j]) > band { return turn }
      }
      guard let away = Self.duration(start, arrival), let back = Self.duration(departure, end),
        let pause = Self.duration(arrival, departure) else { return turn }
      var result = turn
      result["pause"] = pause
      result["lifting"] = kind.startsWithEccentric ? back : away
      result["lowering"] = kind.startsWithEccentric ? away : back
      return result
    }
  }

  // Both endpoints can move by the observed rest spread. The completion
  // and timing checks independently cap that allowance at their own bands.
  private func restVariation() -> Double {
    guard let start = sightings.first else { return 0 }
    var low = start.y, high = start.y
    for (time, y) in zip(sightings.times, sightings.positions) {
      if time - start.time > Self.startWindowSec { break }
      low = min(low, y)
      high = max(high, y)
    }
    return 2 * (high - low)
  }

  // A fast cycle may be missing from the speed estimate. Conversely,
  // unequal heights across a gap do not rule out an extra turn.
  private func hasHiddenCycle(from start: Double, to end: Double, intervals: [Double]) -> Bool {
    gapShapeCanHideCycle(from: start, to: end) ||
      speedAllowsExtraCycle(from: start, to: end, intervals: intervals)
  }

  // Use only actual sightings, even if a tracker filled in the gap. A
  // full cycle needs two phases. A shorter gap can still hide the return
  // between cycles if travel reverses without reaching the rest band.
  private func gapShapeCanHideCycle(from start: Double, to end: Double) -> Bool {
    let t = sightings.times, y = sightings.positions
    let cycle = 2 * Self.minimumPhaseSec - 1e-6
    guard let first = t.first, let last = t.last else { return true }
    if first - start >= cycle || end - last >= cycle { return true }
    let travel = sightings.high - sightings.low
    let rest = direction > 0 ? sightings.low : sightings.high
    let band = travel * Self.completionBand
    func distance(_ i: Int) -> Double { direction * (y[i] - rest) }
    for i in 1..<t.count {
      let gap = t[i] - t[i - 1]
      let a = distance(i - 1), b = distance(i)
      // A cycle returns to its starting height. Preserve ordinary
      // losses during a continuous phase with a clear change in height.
      if gap >= cycle, max(a, b) <= travel * Self.edgeShare || abs(a - b) <= band { return true }
      guard i >= 2, i + 1 < t.count, min(a, b) > band, min(a, b) < travel - band else { continue }
      let cadence = max(t[i - 1] - t[i - 2], t[i + 1] - t[i])
      if (gap > Self.minimumPhaseSec || gap > 1.5 * cadence),
         distance(i - 2) > a, distance(i + 1) > b { return true }
    }
    return false
  }

  // Compare alternating visits to the two ends of travel with and without
  // a possible hidden turn. Match liftReview.speedAllowsExtraCycle.
  private func speedAllowsExtraCycle(from start: Double, to end: Double, intervals: [Double]) -> Bool {
    let t = sightings.times, y = sightings.positions
    let periods = intervals.sorted()
    guard !periods.isEmpty, !t.isEmpty else { return true }
    let step = (periods[(periods.count - 1) / 2] + periods[periods.count / 2]) / 2
    let clean = 1.5 * step
    let travel = sightings.high - sightings.low
    let rest = direction > 0 ? sightings.low : sightings.high
    let span = travel * (1 - Self.completionBand - Self.plateauShare)
    guard span > 0 else { return true }

    // Use only runs of at least three consecutive sightings. A 0.4 s
    // cycle can traverse 5 ranges/s unseen among 1.1 s cosine phases
    // sampled at a peak of 1.38 ranges/s. Round that ratio up to 3.75.
    var peak = 0.0, previous = -1.0
    for i in 1..<t.count {
      let dt = t[i] - t[i - 1]
      let speed = dt > 0 && dt <= clean ? abs(y[i] - y[i - 1]) / dt : -1
      if speed >= 0 && previous >= 0 { peak = max(peak, previous, speed) }
      previous = speed
    }
    let speed = 3.75 * peak
    func leg(_ a: Double, _ b: Double) -> Double {
      max(abs(a - b) / speed, abs(a - b) == span ? Self.minimumPhaseSec : 0)
    }
    // Virtual rest at the clip bounds covers hidden first and last cycles.
    var path: [(t: Double, x: Double)] = [(start, 0)]
    for i in t.indices {
      let away = direction * (y[i] - rest) - travel * Self.completionBand
      path.append((t[i], min(span, max(0, away))))
    }
    path.append((end, 0))
    func gap(_ i: Int) -> Bool {
      path[i].t - path[i - 1].t > (i == 1 || i == path.count - 1 ? step / 2 : clean)
    }
    func next(_ visits: Int) -> Double { visits.isMultiple(of: 2) ? span : 0 }
    // Carry visits across gaps, but each sighting fixes the position
    // and time between them. Unused travel time cannot carry over.
    var observed = 0, possible = 0
    for i in 1..<path.count {
      if gap(i) {
        guard speed > 0 else { return true }
        let left = path[i - 1], right = path[i]
        var x = left.x, budget = right.t - left.t + 1e-6
        // Visit the next end as early as possible while reserving enough
        // time to reach the next actual sighting.
        while leg(x, next(possible)) + leg(next(possible), right.x) <= budget {
          budget -= leg(x, next(possible))
          x = next(possible)
          possible += 1
        }
      }
      if path[i].x == next(observed) { observed += 1 }
      if path[i].x == next(possible) { possible += 1 }
      possible = max(observed, possible)
    }
    return possible > observed
  }

  // Check the complete observed path even if just one event survived.
  // A second attempt must reach the same endpoint within observed rest
  // variation. Crossing a fraction of another rep is not proof of completion.
  private func confirmsRepeatedTravel() -> Bool {
    guard !abandonedAttempt, sightings.completeHistory else { return false }
    let travel = sightings.high - sightings.low
    let rest = direction > 0 ? sightings.low : sightings.high
    let uncertainty = min(restVariation(), travel * Self.plateauShare)
    // A single can start or end inside the edge allowance. Repeats must
    // still return to the narrower rest band between attempts.
    let single = reps.count == 1
    let restBand = travel * (single ? Self.edgeShare : Self.completionBand)
    var lastRest: Double?, peak = 0.0, complete = 0
    for (time, y) in zip(sightings.times, sightings.positions) {
      let distance = direction * (y - rest)
      if distance <= restBand {
        if let lastRest, peak > travel / 2 + uncertainty {
          // A one-frame joint jump cannot be two observable phases.
          if !single || time - lastRest >= 2 * Self.minimumPhaseSec {
            guard single || travel - peak <= uncertainty else { return false }
            complete += 1
          }
        }
        lastRest = time
        peak = 0
      } else if lastRest != nil {
        peak = max(peak, distance)
      }
    }
    return peak <= travel / 2 + uncertainty && complete == reps.count
  }

  private func countAssessment() -> [String: Any] {
    func withheld(_ failure: Failure) -> [String: Any] {
      ["count": NSNull(), "wholeSetSeen": failure.coverage, "confidence": "low", "source": NSNull(),
       "reason": failure.rawValue, "turnaroundsSec": [Double]()]
    }
    guard let start = firstTimestamp else { return withheld(.empty) }
    func accepted(_ engine: LiveKinematicsEngine, source: String, reason: String) -> [String: Any] {
      if engine.hasHiddenCycle(from: start, to: lastTimestamp, intervals: frameIntervals) { return withheld(.hidden) }
      guard engine.confirmsRepeatedTravel() else { return withheld(.incomplete) }
      return ["count": engine.reps.count, "wholeSetSeen": "yes", "confidence": reason == "agreement" ? "high" : "medium",
       "source": source, "reason": reason, "turnaroundsSec": engine.reps.map { movementRound($0.turnaroundSec) },
       "timing": engine.repTiming()]
    }
    if framesEvaluated > Self.frameLimit { return withheld(.hidden) }
    if changedSource { return withheld(.changed) }
    let primaryFailure = countFailure(from: start, to: lastTimestamp)
    guard let body = bodyCounter else {
      if let primaryFailure { return withheld(primaryFailure) }
      return accepted(self, source: "body", reason: "body_only")
    }
    let bodyFailure = body.countFailure(from: start, to: lastTimestamp)
    if let primaryFailure {
      let lost = sightings.hidden || sightings.first == nil ||
        (sightings.first?.time ?? start) - start > PlateTracker.maximumGapSec ||
        lastTimestamp - (sightings.last?.time ?? lastTimestamp) > PlateTracker.maximumGapSec
      let still = sightings.high - sightings.low < (bodyScale ?? 0) * Self.minimumJointRange
      if bodyFailure == nil && (lost || still) {
        return accepted(body, source: "body", reason: lost ? "bar_lost" : "bar_still")
      }
      return withheld(primaryFailure)
    }
    if bodyFailure == nil && reps.count != body.reps.count { return withheld(.disagreement) }
    let agree = bodyFailure == nil && zip(reps, body.reps).allSatisfy {
      abs($0.turnaroundSec - $1.turnaroundSec) <= Self.turnToleranceSec
    }
    return accepted(self, source: "bar", reason: agree ? "agreement" : "bar_only")
  }

  /// Count observed movement cycles, not quality or physical completion.
  /// A return up to 10% short of rest can separate two cycles. Only
  /// countAssessment answers whether the entire set was observed.
  func finalSummary() -> [String: Any] {
    let eccentric = reps.map(\.eccentricSec)
    let concentric = reps.map(\.concentricSec)
    let drifts = reps.compactMap(\.barDriftMaxNorm)
    let velocities = reps.compactMap(\.meanConcentricVelocityMps)
    let duration = firstTimestamp.map { max(lastTimestamp - $0, 0) } ?? 0
    var velocityLoss: Double?
    if let first = velocities.first, let last = velocities.last, velocities.count >= 2, first > 0 {
      velocityLoss = (first - last) / first
    }
    return [
      "exerciseKind": kind.rawValue,
      "countAssessment": countAssessment(),
      "repCount": reps.count,
      "reps": reps.map(\.dictionary),
      "repsInTargetZone": reps.filter(\.reachedTargetZone).count,
      "meanEccentricSec": movementRounded(Self.mean(eccentric)),
      "meanConcentricSec": movementRounded(Self.mean(concentric)),
      "concentricSecStdDev": movementRounded(Self.standardDeviation(concentric)),
      "maxBarDriftNorm": movementRounded(drifts.map(abs).max(), 4),
      "maxBarDriftM": movementRounded(reps.compactMap(\.barDriftMaxM).map(abs).max(), 3),
      "meanConcentricVelocityMps": movementRounded(Self.mean(velocities), 3),
      "velocityLossFraction": movementRounded(velocityLoss),
      "expectedMaxTorsoLeanDeg": movementRounded(expectations.expectedMaxTorsoLeanDeg, 1),
      "durationSec": movementRound(duration),
      "framesEvaluated": framesEvaluated,
      "framesWithPose": framesWithPose,
      "calibration": calibration.dictionary,
    ]
  }

  // MARK: - Geometry

  private func chooseSide(_ joints: [String: MovementJoint]) -> String {
    func score(_ prefix: String) -> Double {
      ["Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle"].reduce(0) { $0 + (joints[prefix + $1]?.confidence ?? 0) }
    }
    // Smoothed per-side visibility keeps the evaluated side from flickering between frames.
    leftScore = leftScore * 0.8 + score("left") * 0.2
    rightScore = rightScore * 0.8 + score("right") * 0.2
    return leftScore >= rightScore ? "left" : "right"
  }

  private func sideJoints(_ joints: [String: MovementJoint], side: String) -> MovementSideJoints {
    func point(_ name: String) -> CGPoint? { joints[side + name].map { CGPoint(x: $0.x, y: $0.y) } }
    let head = (joints["nose"] ?? joints[side + "Ear"]).map { CGPoint(x: $0.x, y: $0.y) }
    return MovementSideJoints(shoulder: point("Shoulder"), elbow: point("Elbow"), wrist: point("Wrist"),
      hip: point("Hip"), knee: point("Knee"), ankle: point("Ankle"), head: head)
  }

  /// Converts a normalized point to isotropic units (frame heights) so angles are true angles.
  private func iso(_ point: CGPoint) -> (x: Double, y: Double) { (Double(point.x) * aspect, Double(point.y)) }

  private func angle(at vertex: CGPoint?, _ a: CGPoint?, _ b: CGPoint?) -> Double? {
    guard let vertex, let a, let b else { return nil }
    let v = iso(vertex), p = iso(a), q = iso(b)
    let ux = p.x - v.x, uy = p.y - v.y, wx = q.x - v.x, wy = q.y - v.y
    let lengths = hypot(ux, uy) * hypot(wx, wy)
    guard lengths > 1e-9 else { return nil }
    return acos(min(max((ux * wx + uy * wy) / lengths, -1), 1)) * 180 / .pi
  }

  private func distance(_ a: CGPoint?, _ b: CGPoint?) -> Double? {
    guard let a, let b else { return nil }
    let p = iso(a), q = iso(b)
    return hypot(p.x - q.x, p.y - q.y)
  }

  private func measure(_ joints: MovementSideJoints) -> MovementAngles {
    var angles = MovementAngles()
    angles.kneeDeg = angle(at: joints.knee, joints.hip, joints.ankle)
    angles.hipDeg = angle(at: joints.hip, joints.shoulder, joints.knee)
    angles.elbowDeg = angle(at: joints.elbow, joints.shoulder, joints.wrist)
    if let hip = joints.hip, let knee = joints.knee {
      let h = iso(hip), k = iso(knee)
      // Top-left origin: a hip above the knee has a smaller y, which is a positive thigh angle.
      angles.thighDeg = atan2(k.y - h.y, abs(k.x - h.x)) * 180 / .pi
    }
    if let shoulder = joints.shoulder, let hip = joints.hip {
      let s = iso(shoulder), h = iso(hip)
      angles.torsoLeanDeg = atan2(abs(s.x - h.x), h.y - s.y) * 180 / .pi
    }
    return angles
  }

  private func updateScale(_ joints: MovementSideJoints) {
    let segments: [Double?]
    switch kind {
    case .benchPress, .overheadPress: segments = [distance(joints.shoulder, joints.elbow), distance(joints.elbow, joints.wrist)]
    default: segments = [distance(joints.shoulder, joints.hip), distance(joints.hip, joints.knee)]
    }
    let present = segments.compactMap { $0 }
    guard present.count == segments.count else { return }
    let scale = present.reduce(0, +)
    guard scale > 0.02 else { return }
    // Slow smoothing: segment length is a body constant, so per-frame noise should barely move it.
    bodyScale = bodyScale.map { $0 * 0.95 + scale * 0.05 } ?? scale
  }

  /// Vertical position of the load (normalized y, larger is lower). A tracked plate wins over joints; an occluded
  /// plate holds the previous value rather than switching sources mid-rep.
  private func loadSignal(_ joints: MovementSideJoints, bar: BarTrackPoint?) -> Double? {
    if let bar { return bar.y }
    switch kind {
    case .squat, .hackSquat: return joints.hip.map { Double($0.y) }
    case .rdl, .deadlift, .benchPress, .overheadPress: return joints.wrist.map { Double($0.y) }
    }
  }

  private func horizontalMeters(_ normalized: Double) -> Double? {
    guard calibration.calibrated, let ppm = calibration.pixelsPerMeter, let size = calibration.referenceSize, ppm > 0 else {
      return nil
    }
    return normalized * Double(size.width) / ppm
  }

  private func verticalMeters(_ normalized: Double) -> Double? {
    guard calibration.calibrated, let ppm = calibration.pixelsPerMeter, let size = calibration.referenceSize, ppm > 0 else {
      return nil
    }
    return normalized * Double(size.height) / ppm
  }

  // MARK: - Rep state machine

  private struct RepAccumulator {
    let startSec: Double
    // Keep the scale fixed during a cycle. A changing projection of a
    // limb during a hold must not look like a higher peak.
    let scale: Double
    var peakExcursion = 0.0
    var peakSec: Double
    var turnExcursion = 0.0
    var returning = false
    var lastHoldSample: Double?
    var observedHold = 0.0
    var reachedZone = false
    var minKnee: Double?, minHip: Double?, maxHip: Double?, minThigh: Double?, maxTorso: Double?
    var minElbow: Double?, maxElbow: Double?
    var barStartX: Double?
    var maxDrift: Double?
    var confidenceTotal = 0.0
    var frames = 0

    init(startSec: Double, scale: Double) {
      self.scale = scale
      self.startSec = startSec
      peakSec = startSec
    }

    mutating func absorb(_ angles: MovementAngles, inZone: Bool, barX: Double?, confidence: Double) {
      reachedZone = reachedZone || inZone
      minKnee = Self.lower(minKnee, angles.kneeDeg)
      minHip = Self.lower(minHip, angles.hipDeg)
      maxHip = Self.higher(maxHip, angles.hipDeg)
      minThigh = Self.lower(minThigh, angles.thighDeg)
      maxTorso = Self.higher(maxTorso, angles.torsoLeanDeg)
      minElbow = Self.lower(minElbow, angles.elbowDeg)
      maxElbow = Self.higher(maxElbow, angles.elbowDeg)
      if let barX {
        if barStartX == nil { barStartX = barX }
        if let start = barStartX {
          let drift = barX - start
          if abs(drift) > abs(maxDrift ?? 0) { maxDrift = drift }
        }
      }
      confidenceTotal += confidence
      frames += 1
    }

    static func lower(_ a: Double?, _ b: Double?) -> Double? { guard let b else { return a }; return min(a ?? b, b) }
    static func higher(_ a: Double?, _ b: Double?) -> Double? { guard let b else { return a }; return max(a ?? b, b) }
  }

  private func advance(signal raw: Double?, timestampSec t: Double, angles: MovementAngles, inZone: Bool,
    bar: BarTrackPoint?, poseConfidence: Double, hasPose: Bool, onRep: ((MovementRepSummary) -> Void)?) {
    if bar != nil, let previous = lastSignalTime, t - previous > PlateTracker.maximumGapSec + 1e-6 {
      // Drop the open rep and stale smoothing. Keep only the resting height so
      // a return partway through a lift cannot start a new rep until we see rest.
      let rest = restSignal
      clearAttempt()
      restSignal = rest
    }
    if let raw {
      // Exponential smoothing with a ~60 ms time constant, independent of the sampling rate.
      let dt = lastSignalTime.map { max(t - $0, 0) } ?? 0
      let alpha = dt > 0 ? 1 - exp(-dt / 0.06) : 1
      smoothedSignal = smoothedSignal.map { $0 + (raw - $0) * alpha } ?? raw
      lastSignalTime = t
    }
    guard let signal = smoothedSignal, let scale = rep?.scale ?? bodyScale else {
      phase = hasPose ? .ready : .noPose
      return
    }
    if !hasPose && rep == nil {
      phase = .noPose
      return
    }

    guard var current = rep else {
      phase = .ready
      // Track the rest position: the highest point for lower-first lifts, the lowest for lift-first ones.
      let rest = restSignal ?? signal
      let excursion = direction * (signal - rest) / scale
      if excursion < 0 || excursion <= Self.restBand {
        restSignal = excursion < 0 ? signal : rest * 0.9 + signal * 0.1
        lastRestTime = t
        if let barX = bar?.x { barStartX = barX }
      } else if excursion >= Self.startExcursion, let lastRestTime {
        var started = RepAccumulator(startSec: lastRestTime, scale: scale)
        started.barStartX = barStartX
        rep = started
        phase = kind.startsWithEccentric ? .eccentric : .concentric
        advance(signal: nil, timestampSec: t, angles: angles, inZone: inZone, bar: bar, poseConfidence: poseConfidence,
          hasPose: hasPose, onRep: onRep)
      }
      return
    }

    let rest = restSignal ?? signal
    let excursion = direction * (signal - rest) / scale
    current.absorb(angles, inZone: inZone, barX: bar?.x, confidence: poseConfidence)
    // A visible hold at the far end is part of the attempt. Credit only
    // adjacent observations, never a prediction or a gap. Keep a hard cap
    // even when the camera follows something stationary.
    if let raw, bar?.source != .interpolated, current.peakExcursion >= Self.minimumJointRange,
       abs(direction * (raw - rest) / scale - current.peakExcursion) <= current.peakExcursion * Self.plateauShare {
      if let previous = current.lastHoldSample, t > previous, t - previous <= Self.timingGap {
        current.observedHold = min(Self.abandonAfterSec, current.observedHold + (t - previous))
      }
      current.lastHoldSample = t
    } else {
      current.lastHoldSample = nil
    }
    if t - current.startSec - current.observedHold > Self.abandonAfterSec {
      // Keep the active state bounded without forgetting an unresolved
      // cycle when a later event becomes the only one in the list.
      abandonedAttempt = true
      rep = nil
      restSignal = signal
      lastRestTime = t
      phase = .ready
      return
    }
    if excursion > current.peakExcursion {
      // A brief reversal can precede a higher peak. On a pause, keep the
      // arrival time even as the filter settles closer to the same height.
      current.returning = false
      current.peakExcursion = excursion
      if current.turnExcursion < excursion * (1 - Self.plateauShare) {
        current.turnExcursion = excursion
        current.peakSec = t
      }
    } else if current.peakExcursion - excursion >= Self.turnaroundRetreat {
      current.returning = true
    }
    let firstPhase: MovementPhase = kind.startsWithEccentric ? .eccentric : .concentric
    let secondPhase: MovementPhase = kind.startsWithEccentric ? .concentric : .eccentric
    phase = current.returning ? secondPhase : firstPhase

    // A recording can stop immediately at set-down, before smoothing catches up.
    let returnBand = max(Self.restBand * 2, current.peakExcursion * Self.completionBand)
    let atRest = raw.map { direction * ($0 - rest) / scale <= returnBand } ?? false
    let finished = current.returning && (excursion <= returnBand || (atRest && excursion <= 2 * returnBand))
    guard finished else {
      rep = current
      return
    }
    rep = nil
    restSignal = raw ?? signal
    lastRestTime = t
    phase = .ready
    // A short bounce or a partial repeat must not redefine the set's range.
    let minimum = bar == nil ? Self.minimumJointRange : Self.minimumRange
    let romNormalized = current.peakExcursion * scale
    guard current.peakExcursion >= minimum,
      romNormalized >= (lastTravelInFrameHeights ?? 0) * Self.minimumRepeatShare else { return }

    let away = max(current.peakSec - current.startSec, 0)
    let back = max(t - current.peakSec, 0)
    guard min(away, back) >= Self.minimumPhaseSec else { return }
    lastTravelInFrameHeights = romNormalized
    let eccentric = kind.startsWithEccentric ? away : back
    let concentric = kind.startsWithEccentric ? back : away
    let romMeters = bar != nil ? verticalMeters(romNormalized) : nil
    let velocity = romMeters.flatMap { meters in concentric > 0.05 ? meters / concentric : nil }
    let summary = MovementRepSummary(index: reps.count + 1, startSec: current.startSec, turnaroundSec: current.peakSec,
      endSec: t, eccentricSec: eccentric, concentricSec: concentric, reachedTargetZone: current.reachedZone,
      minKneeDeg: current.minKnee, minHipDeg: current.minHip, maxHipDeg: current.maxHip, minThighDeg: current.minThigh,
      maxTorsoLeanDeg: current.maxTorso, expectedMaxTorsoLeanDeg: expectations.expectedMaxTorsoLeanDeg,
      minElbowDeg: current.minElbow, maxElbowDeg: current.maxElbow, rangeOfMotionScaled: current.peakExcursion,
      travelInFrameHeights: romNormalized, rangeOfMotionM: romMeters, barDriftMaxNorm: current.maxDrift, barDriftMaxM: current.maxDrift.flatMap { horizontalMeters($0) },
      meanConcentricVelocityMps: velocity,
      meanPoseConfidence: current.frames > 0 ? current.confidenceTotal / Double(current.frames) : 0)
    reps.append(summary)
    barStartX = bar?.x ?? barStartX
    onRep?(summary)
  }

  // MARK: - Statistics

  static func mean(_ values: [Double]) -> Double? {
    values.isEmpty ? nil : values.reduce(0, +) / Double(values.count)
  }

  static func standardDeviation(_ values: [Double]) -> Double? {
    guard values.count >= 2, let mean = mean(values) else { return nil }
    return sqrt(values.reduce(0) { $0 + ($1 - mean) * ($1 - mean) } / Double(values.count - 1))
  }
}
