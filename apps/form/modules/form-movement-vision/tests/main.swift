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

// A tap just beyond the rim lands on the static background. A partial ring can
// guide the search, but it cannot establish scale even with a known diameter.
for rotated in [false, true] {
  let orientation: CGImagePropertyOrientation = rotated ? .right : .up
  let tracker = PlateTracker(anchor: PlateAnchor(x: 186.0 / 320, y: 0.75, diameterMm: 450), trackingLevel: .accurate)
  let first = tracker.start(frame(360, rotated: rotated), orientation: orientation, timestampSec: 0)
  check(abs((first.x ?? 0) * 320 - 160) < 4 && abs((first.y ?? 0) * 480 - 360) < 4, "off-rim tap")
  check(!tracker.calibration.calibrated && tracker.calibration.pixelsPerMeter == nil, "estimated rim cannot set scale")
  for i in 1...10 {
    let y = 360 - 6 * i
    let point = tracker.track(frame(y, rotated: rotated), orientation: orientation, timestampSec: Double(i) / 30)
    check(abs((point.y ?? 0) * 480 - Double(y)) < 4, "follow corrected tap at frame \(i)")
  }
}

// The wrist signal is opt-in. A long floor pause, an interrupted observation
// and a low-confidence excursion cannot disqualify a stationary plate.
do {
  let tracker = PlateTracker(anchor: PlateAnchor(x: 0.5, y: 0.75, diameterMm: nil), trackingLevel: .accurate)
  let pixels = frame(360)
  _ = tracker.start(pixels, orientation: .up, timestampSec: 0)
  var index = 0
  func sample(_ y: Double, confidence: Double = 1, lag: Double = 0) -> BarTrackPoint {
    index += 1
    let time = Double(index) / 30
    let wrist = MovementJoint(x: 0.4, y: y, confidence: confidence)
    let pose = MovementPoseFrame(timestampSec: time - lag, joints: ["leftWrist": wrist], confidence: 1)
    return tracker.track(pixels, orientation: .up, timestampSec: time, pose: pose)
  }
  for _ in 1...60 { check(sample(0.72).source == .tracked, "wrist pause") }
  for _ in 1...4 { check(sample(0.52, confidence: 0.3).source == .tracked, "weak wrist") }
  for _ in 1...4 { check(sample(0.72).source == .tracked, "wrist visible") }
  for _ in 1...4 { check(sample(0.52, lag: 0.1).source == .tracked, "stale wrist") }
  for _ in 1...4 { check(sample(0.72).source == .tracked, "wrist before rise") }
  for _ in 1...2 { check(sample(0.63).source == .tracked, "unconfirmed wrist rise") }
  check(sample(0.61).source == .occluded && tracker.rejectedByWrist, "stationary lock despite wrist rise")
  check(sample(0.72).source == .occluded, "rejected lock cannot resume")

  index = 0
  _ = tracker.start(pixels, orientation: .up, timestampSec: 0)
  check(!tracker.rejectedByWrist, "a fresh tap clears the wrist rejection")
  for _ in 1...4 { check(sample(0.72).source == .tracked, "pause after a fresh tap") }
  for i in 1...12 {
    index += 1
    let time = Double(index) / 30
    let wrist = MovementJoint(x: 0.4, y: 0.72 - Double(i) / 80, confidence: 1)
    let pose = MovementPoseFrame(timestampSec: time, joints: ["leftWrist": wrist], confidence: 1)
    let point = tracker.track(frame(360 - i * 6), orientation: .up, timestampSec: time, pose: pose)
    check(point.source == .tracked && !tracker.rejectedByWrist, "wrist and plate rise together")
  }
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

if !failures.isEmpty {
  print(Set(failures).sorted().joined(separator: "\n"))
  exit(1)
}
