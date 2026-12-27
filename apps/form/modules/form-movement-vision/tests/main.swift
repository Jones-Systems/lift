// Compile with MovementTypes, PlateTracker and LiveKinematicsEngine. Camera buffers and poses are synthetic.
import CoreVideo
import Foundation
import Vision

var failures = [String]()
func check(_ condition: Bool, _ description: String) {
  if !condition { failures.append(description) }
}

// The sleeve is smaller than the fallback region. The high-contrast rack behind it never moves.
func frame(_ y: Int?, inverted: Bool = false, rotated: Bool = false, light: Int = 0, rack: Bool = true,
  angle: Double? = nil) -> CVPixelBuffer {
  var result: CVPixelBuffer?
  let width = rotated ? 480 : 320, height = rotated ? 320 : 480
  CVPixelBufferCreate(nil, width, height, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange,
    [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary, &result)
  let buffer = result!
  CVPixelBufferLockBaseAddress(buffer, [])
  defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
  memset(CVPixelBufferGetBaseAddressOfPlane(buffer, 1), 128, CVPixelBufferGetBytesPerRowOfPlane(buffer, 1) * height / 2)
  let pixels = CVPixelBufferGetBaseAddressOfPlane(buffer, 0)!.assumingMemoryBound(to: UInt8.self)
  let stride = CVPixelBufferGetBytesPerRowOfPlane(buffer, 0)
  let markX = Int(10 * cos(angle ?? 0)), markY = Int(10 * sin(angle ?? 0))
  for row in 0..<height {
    for col in 0..<width {
      let x = (rotated ? 319 - row : col) - 160
      let v = rotated ? col : row
      let dy = v - (y ?? -100)
      let r2 = x * x + dy * dy
      var value = rack && abs(x) > 20 && v % 24 < 12 ? 240 : 40
      if r2 < 21 * 21 {
        value = r2 < 7 * 7 || (r2 > 13 * 13 && r2 < 17 * 17) ? 220 : 70
        if angle != nil && (x - markX) * (x - markX) + (dy - markY) * (dy - markY) < 9 { value = 165 }
        if inverted { value = 255 - value }
      }
      pixels[row * stride + col] = UInt8(clamping: value + light)
    }
  }
  return buffer
}

for rotated in [false, true] {
  let orientation: CGImagePropertyOrientation = rotated ? .right : .up
  let tracker = PlateTracker(anchor: PlateAnchor(x: 0.5, y: 0.75, diameterMm: nil), trackingLevel: .accurate)
  _ = tracker.start(frame(360, rotated: rotated), orientation: orientation, timestampSec: 0)
  check(!tracker.calibration.calibrated, "a tap alone cannot set scale")
  var time = 0.0
  func next(_ y: Int?, inverted: Bool = false, step: Double = 1 / 30.0) -> BarTrackPoint {
    time += step
    return tracker.track(frame(y, inverted: inverted, rotated: rotated, light: 10),
      orientation: orientation, timestampSec: time)
  }
  func follows(_ point: BarTrackPoint, _ y: Int) -> Bool {
    guard let p = point.location else { return false }
    return point.source == .tracked && hypot(p.x * 320 - 160, p.y * 480 - Double(y)) < 4
  }
  for i in 1...20 {
    if i == 11 { tracker.trackingLevel = .fast }
    let y = 360 - min(i, 10) * 6 - max(0, i - 10) * 12
    check(follows(next(y, step: i <= 10 ? 1 / 30.0 : 1 / 15.0), y), "lost ascent at sample \(i)")
  }
  for _ in 0..<5 { _ = next(180) }
  let before = next(180)
  let gap = next(nil)
  check(gap.source == .occluded && gap.location == nil, "rack is not the plate")
  let recovered = next(181)
  check(follows(recovered, 181), "original plate returns")
  let path = PlateTracker.fillingShortGaps([before, gap, recovered])
  check(path[1].source == .interpolated, "only recorded playback bridges a short loss")
  for _ in 0..<25 { check(next(181, inverted: true).source == .occluded, "relocked onto a different sleeve") }
  check(next(181).source == .occluded, "a match away from the starting position cannot restart tracking")
  for _ in 0..<3 { check(next(360).source == .occluded, "a glimpse must not restart tracking") }
  check(next(nil).source == .occluded, "another obstruction interrupts confirmation")
  for _ in 0..<3 { check(next(360).source == .occluded, "need consecutive matches after the interruption") }
  check(follows(next(360), 360), "a stable return to the tap should start a fresh track")
  tracker.finish()
}
// A plate near the floor can be partially outside the frame. Keep the visible part of the seed.
let cropped = PlateTracker(anchor: PlateAnchor(x: 0.5, y: 472.0 / 480, diameterMm: nil), trackingLevel: .accurate)
_ = cropped.start(frame(472, rack: false), orientation: .up, timestampSec: 0)
for i in 1...10 {
  let y = 472 - 4 * i
  let sample = cropped.track(frame(y, rack: false), orientation: .up, timestampSec: Double(i) / 30)
  check(abs((sample.y ?? 0) * 480 - Double(y)) < 4, "clipped start at frame \(i)")
}

let flat = PlateTracker(anchor: PlateAnchor(x: 0.5, y: 0.75, diameterMm: nil), trackingLevel: .accurate)
check(flat.start(frame(nil, rack: false), orientation: .up, timestampSec: 0).source == .occluded, "blank tap")
check(flat.track(frame(360), orientation: .up, timestampSec: 0.05).source == .occluded, "no seed to recover")

// After loss, several equally good matches along repeated rack bars cannot establish identity.
let repeated = PlateTracker(anchor: PlateAnchor(x: 0.75, y: 0.75, diameterMm: nil), trackingLevel: .accurate)
check(repeated.start(frame(nil), orientation: .up, timestampSec: 0).source == .tracked, "textured seed")
check(repeated.track(frame(nil), orientation: .up, timestampSec: 0.02).source == .occluded, "ambiguous match")
_ = repeated.track(frame(nil, rack: false), orientation: .up, timestampSec: 0.04)
check(repeated.track(frame(nil), orientation: .up, timestampSec: 0.08).source == .occluded, "ambiguous recovery")

for i in 1...24 {
  check(repeated.track(frame(nil), orientation: .up, timestampSec: 0.08 + Double(i) / 30).source == .occluded,
    "a long absence cannot make repeated edges distinct")
}

// Six reps with floor and top pauses, a rotating mark and gradual exposure changes. Block rep three.
func checkSet(blocked: Range<Int>) {
  let tracker = PlateTracker(anchor: PlateAnchor(x: 0.5, y: 0.75, diameterMm: nil), trackingLevel: .accurate)
  let cycle = 132
  var raw = [BarTrackPoint]()
  for i in 0..<(6 * cycle) {
    let phase = i % cycle
    let progress = min(max(min(phase - 24, 114 - phase), 0), 36)
    let y = Int((270 + 90 * cos(Double.pi * Double(progress) / 36)).rounded())
    let pixels = frame(blocked.contains(i) ? nil : y, light: i / 30, angle: Double(i) * 0.006)
    let point = i == 0 ? tracker.start(pixels, orientation: .up, timestampSec: 0)
      : tracker.track(pixels, orientation: .up, timestampSec: Double(i) / 30)
    raw.append(point)
    if blocked.contains(i) { check(point.source == .occluded, "reported an invisible plate") }
    if let p = point.location {
      check(hypot(p.x * 320 - 160, p.y * 480 - Double(y)) <= 0.08 * 180, "wrong plate in set")
    } else if (i / cycle != 2) && (24...114).contains(phase) {
      check(false, "lost a visible rep before or after the blockage")
    }
  }
  let filled = PlateTracker.fillingShortGaps(raw)
  check(blocked.allSatisfy { filled[$0].source == .occluded }, "interpolated across a long loss")
  tracker.finish()
}
for (phase, length) in [(4, 21), (42, 45), (60, 90)] {
  let start = 2 * 132 + phase
  checkSet(blocked: start..<(start + length))
}

// Simulate three deadlifts. Keep the wrist visible even when the plate disappears.
func liveReps(hidden: Range<Int>, jointOnly: Bool = false, dropFrames: Bool = false) -> [MovementRepSummary] {
  let engine = LiveKinematicsEngine(kind: .deadlift, proportions: nil)
  for i in 0..<396 {
    if dropFrames && hidden.contains(i) { continue }
    let t = Double(i) / 30
    let phase = i % 132
    let progress = min(max(min(phase - 24, 114 - phase), 0), 36)
    let y = 0.6 + 0.2 * cos(Double.pi * Double(progress) / 36)
    func joint(_ y: Double) -> MovementJoint { MovementJoint(x: 0.5, y: y, confidence: 1) }
    let pose = MovementPoseFrame(timestampSec: t, joints: [
      "leftShoulder": joint(0.2), "leftHip": joint(0.4), "leftKnee": joint(0.6), "leftWrist": joint(y)
    ], confidence: 1)
    let point = BarTrackPoint(timestampSec: t, x: 0.5, y: y, confidence: 1, source: .tracked)
    let bar = hidden.contains(i) ? BarTrackPoint.occluded(t) : point
    engine.evaluate(pose, bar: jointOnly ? nil : bar, uprightSize: CGSize(width: 320, height: 480))
  }
  return engine.reps
}
let uninterrupted = liveReps(hidden: 0..<0)
check(uninterrupted.count == 3, "uninterrupted live set")
check(liveReps(hidden: 194..<203).count == 3, "short loss should not split the rep")
check(liveReps(hidden: 185..<211, jointOnly: true, dropFrames: true).count == 3, "joint-only set changed")
for dropped in [false, true] {
  for hidden in [160..<179, 185..<211, 201..<238] {
    let reps = liveReps(hidden: hidden, dropFrames: dropped)
    check(reps.count == 2 && reps.first?.endSec == uninterrupted.first?.endSec &&
      (reps.last?.startSec ?? 0) >= 264.0 / 30, "counted part of an interrupted rep")
  }
}

// A pause starts on arrival at the turn. A small bounce and a shorter
// attempt between full cycles must not advance the counter.
for fps in [15, 30] {
  for kind in [MovementExerciseKind.squat, .benchPress, .deadlift, .overheadPress] {
    let engine = LiveKinematicsEngine(kind: kind, proportions: nil)
    var frame = 0
    var turns = [Double]()
    func move(_ from: Double, _ to: Double, seconds: Double) {
      let count = Int((seconds * Double(fps)).rounded())
      for i in 1...count {
        frame += 1
        if frame.isMultiple(of: 7) { continue }
        let time = Double(frame) / Double(fps)
        let progress = from + (to - from) * (1 - cos(.pi * Double(i) / Double(count))) / 2
        let y = kind.startsWithEccentric ? 0.3 + progress * 0.32 : 0.7 - progress * 0.32
        func joint(_ y: Double) -> MovementJoint { MovementJoint(x: 0.5, y: y, confidence: 1) }
        let pose = MovementPoseFrame(timestampSec: time, joints: [
          "leftShoulder": joint(0.2), "leftHip": joint(0.4), "leftKnee": joint(0.6),
          "leftElbow": joint(0.4), "leftWrist": joint(y)
        ], confidence: 1)
        let bar = BarTrackPoint(timestampSec: time, x: 0.5, y: y, confidence: 1, source: .tracked)
        engine.evaluate(pose, bar: bar, uprightSize: CGSize(width: 320, height: 480))
      }
    }
    move(0, 0, seconds: 0.5)
    for i in 0..<7 {
      move(0, 1, seconds: i.isMultiple(of: 2) ? 1.2 : 0.8)
      turns.append(Double(frame) / Double(fps))
      move(1, 1, seconds: 0.8)
      move(1, 0, seconds: 1)
      move(0, 0, seconds: 0.4)
      for height in [0.2, 0.7] {
        move(0, height, seconds: 0.6)
        move(height, 0, seconds: 0.6)
        move(0, 0, seconds: 0.4)
      }
      check(engine.reps.count == i + 1, "partial or missing cycle")
    }
    for (rep, turn) in zip(engine.reps, turns) {
      check(abs(rep.turnaroundSec - turn) <= 0.2, "late turn during a pause")
    }
    move(0, 1, seconds: 1)
    move(1, 0.25, seconds: 1)
    check(engine.reps.count == turns.count, "counted an incomplete return")
  }
}
// Keep the provisional event stream separate from the whole-set answer.
func countDecision(_ mode: String) -> [String: Any] {
  let engine = LiveKinematicsEngine(kind: .deadlift, proportions: nil)
  var events = 0
  for i in 0..<396 {
    let cycle = i / 132, phase = i % 132
    if mode == "start" && i < 60 || mode == "end" && i > 330 { continue }
    if mode == "retap" && i == 132 { engine.resetLoadSignal() }
    let progress = min(max(min(phase - 24, 114 - phase), 0), 36)
    let height = mode == "partial" && cycle == 0 ? 0.6 : 1.0
    let y = 0.8 - height * 0.2 * (1 - cos(.pi * Double(progress) / 36))
    let t = Double(mode == "duplicate" && i == 18 ? i - 1 : i) / 30
    let lost = mode == "terminal" && cycle == 2 || (mode == "both" || mode == "plate") && cycle == 1
    func joint(_ y: Double) -> MovementJoint { MovementJoint(x: 0.5, y: y, confidence: 1) }
    let pose = lost && mode == "both" ? MovementPoseFrame.empty(t) : MovementPoseFrame(timestampSec: t, joints: [
      "leftShoulder": joint(0.2), "leftHip": joint(0.4), "leftKnee": joint(0.6), "leftWrist": joint(y)
    ], confidence: 1)
    let still = mode == "still" || mode == "disagree" && cycle == 1
    let point = BarTrackPoint(timestampSec: t, x: 0.5, y: still ? 0.8 : y, confidence: 1,
      source: mode == "gap" && (31...39).contains(i) ? .interpolated : .tracked)
    engine.evaluate(pose, bar: lost ? .occluded(t) : point, uprightSize: CGSize(width: 320, height: 480)) { _ in events += 1 }
  }
  let summary = engine.finalSummary()
  check(events == engine.reps.count, "body fallback duplicated live events")
  return summary["countAssessment"] as! [String: Any]
}

let agreement = countDecision("clear")
check(agreement["confidence"] as? String == "high" && agreement["count"] as? Int == 3, "whole-set agreement")
typealias Ranges = [String: [String: Double]]
if let timing = agreement["timing"] as? [Ranges], timing.count == 3 {
  for (i, cycle) in timing.enumerated() {
    for (key, target) in [("turn", 2.0 + 4.4 * Double(i)), ("lifting", 1.2), ("lowering", 1.2), ("pause", 0.6)] {
      let range = cycle[key] ?? [:]
      check(abs((range["estimate"] ?? -1) - target) <= 0.2, "incorrect timed phase: \(key)")
      check((range["upper"] ?? 1) - (range["lower"] ?? 0) <= 0.400001, "wide timing: \(key)")
    }
  }
} else { check(false, "missing bounded timing") }
let interrupted = countDecision("gap")
check(interrupted["count"] as? Int == 3, "timing gap changed count")
check((interrupted["timing"] as? [Ranges])?.first?["lifting"] == nil, "timed an interpolated phase")
check((countDecision("duplicate")["timing"] as? [NSNull])?.count == 3, "duplicate timestamps gave a time")
for mode in ["plate", "terminal", "still"] {
  let result = countDecision(mode)
  check(result["source"] as? String == "body" && result["confidence"] as? String == "medium"
    && result["wholeSetSeen"] as? String == "yes" && result["count"] as? Int == 3
    && (result["turnaroundsSec"] as? [Double]) == (agreement["turnaroundsSec"] as? [Double]), "body fallback: \(mode)")
}
for (mode, reason, visibility) in [("both", "hidden_interval", "no"), ("disagree", "disagreement", "not_sure"),
  ("partial", "first_partial", "not_sure"), ("start", "start_cut", "no"), ("end", "end_cut", "no"),
  ("retap", "source_changed", "not_sure")] {
  let result = countDecision(mode)
  check(result["count"] is NSNull && result["confidence"] as? String == "low"
    && result["wholeSetSeen"] as? String == visibility && result["reason"] as? String == reason, "uncertain count: \(mode)")
}

// The projected torso changes during a pull. A full return without a rest
// and an observed pause beyond the active-motion timeout still make a cycle.
func repeatedPulls(fps: Int, count: Int, hold: Int, failed: Bool = false) -> [String: Any] {
  let engine = LiveKinematicsEngine(kind: .deadlift, proportions: nil)
  var frame = 0
  func move(_ from: Double, _ to: Double, frames: Int) {
    for i in 0..<frames {
      let t = Double(frame) / Double(fps)
      frame += 1
      let u = from + (to - from) * (1 - cos(.pi * Double(i + 1) / Double(frames))) / 2
      let y = 0.75 - 0.32 * u
      func joint(_ v: Double) -> MovementJoint { MovementJoint(x: 0.5, y: v, confidence: 1) }
      let pose = MovementPoseFrame(timestampSec: t, joints: [
        "leftShoulder": joint(0.43 - 0.23 * u), "leftHip": joint(0.55 - 0.11 * u),
        "leftKnee": joint(0.65), "leftWrist": joint(y)
      ], confidence: 1)
      let bar = BarTrackPoint(timestampSec: t, x: 0.5, y: y, confidence: 1, source: .tracked)
      engine.evaluate(pose, bar: bar, uprightSize: CGSize(width: 320, height: 480))
    }
  }
  move(0, 0, frames: fps)
  for rep in 0..<count {
    move(0, 1, frames: fps)
    if rep == count / 2 { move(1, 1, frames: hold * fps) }
    move(1, 0, frames: fps)
  }
  if failed {
    move(0, 0.84, frames: fps)
    move(0.84, 0, frames: fps)
  }
  move(0, 0, frames: fps)
  return engine.finalSummary()["countAssessment"] as! [String: Any]
}

for fps in [15, 30] {
  for count in [2, 5, 6, 15] {
    for hold in [0, 13] {
      let result = repeatedPulls(fps: fps, count: count, hold: hold)
      check(result["count"] as? Int == count, "lost repeated pull: \(fps)/\(count)/\(hold)")
    }
  }
  let failed = repeatedPulls(fps: fps, count: 5, hold: 0, failed: true)
  check(failed["count"] is NSNull && failed["reason"] as? String == "incomplete_cycles", "accepted short final pull")
}

// Exercise both starts, with the timeout before and after a complete rep.
// The truth clock is the final arrival, including renewed effort after a dip.
func challenge(_ kind: MovementExerciseKind, _ fps: Int, _ mode: String,
  position: Int = 0, height: Double = 1, hold: Double = 0) -> [String: Any] {
  let engine = LiveKinematicsEngine(kind: kind, proportions: nil)
  var frame = 0
  var turns: [Double] = []
  func move(_ seconds: Double, _ from: Double, _ to: Double) {
    let count = Int((seconds * Double(fps)).rounded())
    for i in 0..<count {
      let t = Double(frame) / Double(fps)
      frame += 1
      let u = from + (to - from) * (1 - cos(.pi * Double(i + 1) / Double(count))) / 2
      let y = kind.startsWithEccentric ? 0.29 + 0.32 * u : 0.74 - 0.32 * u
      func joint(_ y: Double) -> MovementJoint { MovementJoint(x: 0.5, y: y, confidence: 1) }
      let hip = kind == .squat ? 0.45 + 0.27 * u : 0.56 - 0.1 * u
      let shoulder = kind == .squat ? hip - 0.2 : 0.43 - 0.23 * u
      let pose = MovementPoseFrame(timestampSec: t, joints: [
        "leftHip": joint(hip), "leftShoulder": joint(shoulder), "leftElbow": joint(0.44),
        "leftKnee": joint(mode == "variable" && turns.count == 1 ? 0.83 : 0.68), "leftWrist": joint(y)
      ], confidence: 1)
      let bar = BarTrackPoint(timestampSec: t, x: 0.5, y: y, confidence: 1, source: .tracked)
      engine.evaluate(pose, bar: bar, uprightSize: CGSize(width: 1, height: 1))
    }
  }
  move(0.7, 0, 0)
  let quick = mode == "quickTouch"
  for rep in 0..<(mode == "short" ? 3 : 2) {
    let test = rep == position
    let h = test ? height : 1
    switch test ? mode : "" {
    case "dip": move(1, 0, 0.99); move(0.35, 0.99, 0.72); move(0.6, 0.72, 1)
    case "stall", "creep":
      let stalled = mode == "stall" ? 0.985 : 0.999
      move(1, 0, stalled); move(1.5, stalled, stalled); move(0.5, stalled, 1)
    case "rise": move(0.6, 0, 0.5); move(hold, 0.5, 0.5); move(0.6, 0.5, 1)
    default: move(quick ? 0.38 : mode == "slow" ? 6 : 1.2, 0, h)
    }
    if h == 1 { turns.append(Double(frame - 1) / Double(fps)) }
    if !quick { move(test && mode == "peak" ? hold : 0.25, h, h) }
    if test && mode == "return" {
      move(0.5, 1, 0.5); move(hold, 0.5, 0.5); move(0.5, 0.5, 0)
    } else { move(quick ? 0.38 : mode == "slow" ? 5 : 1, h, 0) }
    if !quick { move(test && mode == "rest" ? hold : 0.4, 0, 0) }
  }
  move(0.7, 0, 0)
  let result = engine.finalSummary()["countAssessment"] as! [String: Any]
  let label = "\(kind) \(fps) \(mode) \(position) \(height) \(hold)"
  if let count = result["count"] as? Int {
    check(count == turns.count, "incorrect total: " + label)
    for (item, truth) in zip(result["timing"] as? [Any] ?? [], turns) {
      if let turn = (item as? Ranges)?["turn"] {
        check((turn["lower"] ?? .infinity) <= truth + 1e-9 && (turn["upper"] ?? 0) >= truth - 1e-9,
          "excluded final turn: " + label)
      }
    }
  }
  return result
}

for fps in [15, 30] {
  for kind in [MovementExerciseKind.deadlift, .squat, .rdl, .benchPress] {
    for position in 0..<2 {
      let pair = challenge(kind, fps, "pair", position: position, height: 0.78)
      check(pair["count"] is NSNull, "certified a short attempt next to one completed rep")
      for mode in ["rise", "peak", "return", "rest"] {
        for seconds in [13.0, 25.0] {
          let decision = challenge(kind, fps, mode, position: position, hold: seconds)
          if mode == "rest" || mode == "peak" && seconds == 13 {
            check(decision["count"] as? Int == 2, "lost a visible hold or rest")
          } else if seconds == 25 {
            check(decision["count"] is NSNull, "certified a timed-out set")
          }
        }
      }
    }
    for mode in ["quickTouch", "variable", "dip", "stall", "creep", "slow"] {
      let result = challenge(kind, fps, mode)
      check(result["count"] as? Int == 2, "lost count: " + mode)
      if mode == "dip" || mode == "stall" || mode == "creep" {
        check((result["timing"] as? [Any])?.first is NSNull, "timed competing arrivals")
      }
    }
    for position in 0...2 {
      for h in [0.7, 0.78, 0.84, 0.9, 0.95, 0.99, 0.999] {
        let result = challenge(kind, fps, "short", position: position, height: h)
        check(result["count"] is NSNull, "certified an unequal attempt")
      }
    }
  }
}
// Two presses with no intervening pause. At 30 Hz, removing frames
// 47...53 erases the return but leaves both far-end arrivals visible.
func pressSet(_ fps: Int, missing: Double = 0, fast: Int? = nil, shortReturn: Double = 0) -> [String: Any] {
  let engine = LiveKinematicsEngine(kind: .benchPress, proportions: nil)
  var frame = 0, centre = -1.0
  func move(_ seconds: Double, _ from: Double, _ to: Double) {
    let n = Int((seconds * Double(fps)).rounded())
    for i in 0..<n {
      let t = Double(frame) / Double(fps)
      frame += 1
      if abs(t - centre) < missing / 2 { continue }
      let u = from + (to - from) * (1 - cos(.pi * Double(i + 1) / Double(n))) / 2
      let y = 0.25 + 0.32 * u
      func joint(_ y: Double) -> MovementJoint { MovementJoint(x: 0.5, y: y, confidence: 1) }
      let pose = MovementPoseFrame(timestampSec: t, joints: [
        "leftHip": joint(0.4), "leftShoulder": joint(0.2), "leftElbow": joint(0.4), "leftWrist": joint(y)
      ], confidence: 1)
      let bar = BarTrackPoint(timestampSec: t, x: 0.5, y: y, confidence: 1, source: .tracked)
      engine.evaluate(pose, bar: bar, uprightSize: CGSize(width: 1, height: 1))
    }
  }
  move(0.7, 0, 0)
  for i in 0..<(fast == nil ? 2 : 3) {
    if fast == i { centre = Double(frame - 1) / Double(fps) + 0.2 }
    if fast == nil && i == 0 { centre = Double(frame - 1) / Double(fps) + 1 }
    let seconds = fast == i ? 0.2 : fast == nil ? 0.4 : 1.1
    move(seconds, i == 1 ? shortReturn : 0, 1)
    if fast != i { move(0.2, 1, 1) }
    move(seconds, 1, i == 0 ? shortReturn : 0)
    if fast != nil { move(0.45, 0, 0) }
    if shortReturn > 0 && i == 0 { move(0.45, shortReturn, shortReturn) }
  }
  move(0.75, 0, 0)
  return engine.finalSummary()["countAssessment"] as! [String: Any]
}

for fps in [15, 30] {
  check(pressSet(fps)["count"] as? Int == 2, "lost two visible presses")
  check(pressSet(fps, missing: 0.23)["reason"] as? String == "hidden_interval", "joined presses across a gap")
  check(pressSet(fps, shortReturn: 0.09)["count"] as? Int == 2, "lost a visible cycle with a short return")
  for i in 0..<3 {
    check(pressSet(fps, missing: 0.37, fast: i)["count"] is NSNull, "missed hidden fast cycle")
  }
}

// Same three bench cycles with and without the missing frames. The last
// cycle can be much faster than either of the two we still see.
func benchGap(lastFast: Bool, missing: ClosedRange<Int>? = nil) -> [String: Any] {
  var travel = Array(repeating: 0.0, count: lastFast ? 8 : 21)
  func ramp(_ frames: Int, _ from: Double, _ to: Double) {
    for i in 1...frames {
      travel.append(from + (to - from) * (1 - cos(.pi * Double(i) / Double(frames))) / 2)
    }
  }
  if lastFast {
    for _ in 0..<2 {
      ramp(32, 0, 1); ramp(2, 1, 1); ramp(32, 1, 0); ramp(4, 0, 0)
    }
    ramp(3, 0, 1); ramp(3, 1, 0)
  } else {
    for hold in [6, 0, 6] {
      ramp(6, 0, 1)
      if hold > 0 { ramp(hold, 1, 1) }
      ramp(6, 1, 0)
    }
    ramp(23, 0, 0)
  }
  let engine = LiveKinematicsEngine(kind: .benchPress, proportions: nil)
  let x = lastFast ? 0.51 : 0.5
  func joint(_ y: Double) -> MovementJoint { MovementJoint(x: x, y: y, confidence: 1) }
  for (i, u) in travel.enumerated() where missing?.contains(i) != true {
    let offset = lastFast && i > 0 && i < travel.count - 1 ? 0.21 * sin(1.93 * Double(i) + 0.37) : 0
    let t = (Double(i) + offset) / (lastFast ? 15 : 30)
    let y = (lastFast ? 0.22 : 0.25) + 0.32 * u
    var joints = ["leftHip": joint(lastFast ? 0.49 : 0.4), "leftKnee": joint(lastFast ? 0.69 : 0.65),
      "leftShoulder": joint(lastFast ? 0.24 : 0.2), "leftElbow": joint(lastFast ? 0.37 : 0.4), "leftWrist": joint(y)]
    if lastFast { joints["leftAnkle"] = joint(0.89) }
    let pose = MovementPoseFrame(timestampSec: t, joints: joints, confidence: 1)
    let bar = BarTrackPoint(timestampSec: t, x: x, y: y, confidence: 1, source: .tracked)
    engine.evaluate(pose, bar: bar, uprightSize: CGSize(width: 1, height: 1))
  }
  return engine.finalSummary()["countAssessment"] as! [String: Any]
}

for (lastFast, gap) in [(true, 148...152), (false, 37...49)] {
  check(benchGap(lastFast: lastFast)["count"] as? Int == 3, "lost a visible bench cycle")
  let masked = benchGap(lastFast: lastFast, missing: gap)
  check(masked["count"] is NSNull && masked["reason"] as? String == "hidden_interval",
    "accepted two of three bench cycles with frames \(gap) missing")
}

// Keep callbacks, in-memory history and the serialized payload bounded.
let capped = LiveKinematicsEngine(kind: .deadlift, proportions: nil)
var events = 0
for i in 0..<72_000 {
  let t = Double(i) / 30, step = Double(i % 90)
  let u = step < 10 || step > 80 ? 0 : (1 - cos((step - 10) * .pi / 35)) / 2
  func joint(_ y: Double) -> MovementJoint { MovementJoint(x: 0.5, y: y, confidence: 1) }
  let y = 0.75 - 0.32 * u
  let pose = MovementPoseFrame(timestampSec: t, joints: ["leftHip": joint(0.56 - 0.1 * u),
    "leftKnee": joint(0.68), "leftShoulder": joint(0.43 - 0.23 * u), "leftWrist": joint(y)], confidence: 1)
  capped.evaluate(pose, bar: BarTrackPoint(timestampSec: t, x: 0.5, y: y, confidence: 1, source: .tracked),
    uprightSize: CGSize(width: 1, height: 1)) { _ in events += 1 }
  if i == 35_999 || i == 36_000 || i == 71_999 {
    let summary = capped.finalSummary()
    let decision = summary["countAssessment"] as! [String: Any]
    check(events == 400 && capped.reps.count == 400 && (summary["reps"] as? [Any])?.count == 400, "unbounded events")
    check(i == 35_999 ? decision["count"] as? Int == 400 : decision["count"] is NSNull, "frame limit")
  }
}

let exactTime = 283.0 / 30
check(BarTrackPoint.occluded(exactTime).dictionary["timestampSec"] as? Double == exactTime &&
  MovementPoseFrame.empty(exactTime).dictionary["timestampSec"] as? Double == exactTime, "rounded frame time")

if !failures.isEmpty {
  print(Set(failures).sorted().joined(separator: "\n"))
  exit(1)
}
