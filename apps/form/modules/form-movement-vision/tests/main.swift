// Compile with MovementTypes.swift and PlateTracker.swift. All inputs are generated 420f camera buffers.
import CoreVideo
import Foundation
import Vision

var failures = [String]()
func check(_ condition: Bool, _ description: String) {
  if !condition { failures.append(description) }
}

// The sleeve is smaller than the fallback region. The high-contrast rack behind it never moves.
func frame(_ y: Int?, inverted: Bool = false, rotated: Bool = false, light: Int = 0, rack: Bool = true) -> CVPixelBuffer {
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
  for row in 0..<height {
    for col in 0..<width {
      let x = (rotated ? 319 - row : col) - 160
      let v = rotated ? col : row
      let dy = v - (y ?? -100)
      let r2 = x * x + dy * dy
      var value = rack && abs(x) > 20 && v % 24 < 12 ? 240 : 40
      if r2 < 21 * 21 {
        value = r2 < 7 * 7 || (r2 > 13 * 13 && r2 < 17 * 17) ? 220 : 70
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
  check(next(181).source == .occluded, "after prolonged loss a new tap is required")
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

if !failures.isEmpty {
  print(Set(failures).sorted().joined(separator: "\n"))
  exit(1)
}
