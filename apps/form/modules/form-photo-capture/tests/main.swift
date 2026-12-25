// Runs the frame pipeline and the Vision reader on a Mac with drawn images and made-up detections. No camera and no
// person is involved. src/body/capture/__tests__/native.test.cjs compiles this with ../ios and reads the last line.
import CoreGraphics
import CoreVideo
import Foundation
import ImageIO

var failures: [String] = []
func check(_ pass: Bool, _ message: String, line: Int = #line) { if !pass { failures.append("line \(line): \(message)") } }
func close(_ a: Double, _ b: Double, _ within: Double = 1e-6) -> Bool { abs(a - b) <= within }

func buffer(_ width: Int, _ height: Int, _ format: OSType) -> CVPixelBuffer {
  var made: CVPixelBuffer?
  CVPixelBufferCreate(nil, width, height, format, [kCVPixelBufferIOSurfacePropertiesKey: [String: Any]()] as CFDictionary, &made)
  return made!
}

/// Answers as if it saw one person at a known place in a 1440 × 1920 upright frame.
final class FakeReader: PhotoFrameReader {
  var nose = CGPoint(x: 720, y: 600), ankle = 1300.0, bystanders = 0
  var during: (() -> Void)?
  var wholeReads = 0, reads = 0
  /// In the dark the wrists score this much, or are not found at all, until the shadows are lifted.
  var dark: Double?, darkWhole = false, brighter = 0.6
  private(set) var copies: [CVPixelBuffer] = []
  func found(_ crop: PhotoCrop) -> PhotoDetection {
    var result = PhotoDetection(people: 1, poses: 1, aligned: true, confidence: 0.9)
    func put(_ name: String, _ x: Double, _ y: Double) {
      let u = (x - Double(crop.x)) / Double(crop.width), v = (y - Double(crop.y)) / Double(crop.height)
      if (0...1).contains(u), (0...1).contains(v) { result.joints[name] = PhotoPoint(x: u, y: v, confidence: 0.6) }
    }
    put("nose", nose.x, nose.y)
    for (side, dx) in [("left", 60.0), ("right", -60.0)] {
      put("\(side)Shoulder", nose.x + dx, nose.y + 90); put("\(side)Hip", nose.x + dx * 0.7, (nose.y + ankle) / 2)
      put("\(side)Knee", nose.x + dx * 0.7, nose.y + (ankle - nose.y) * 0.75); put("\(side)Ankle", nose.x + dx * 0.7, ankle)
      put("\(side)Elbow", nose.x + dx * 3, nose.y + 90); put("\(side)Wrist", nose.x + dx * 5, nose.y + 90)
    }
    return result
  }
  func detect(_ image: CVPixelBuffer, crop: PhotoCrop, view: String) throws -> PhotoDetection {
    let whole = crop == .whole(1440, 1920), bright = copies.contains { $0 === image }
    reads += 1
    if whole { wholeReads += 1 } else { during?() }
    var result = found(crop)
    if whole { result.people += bystanders }
    if whole, darkWhole, !bright { return PhotoDetection() }
    if let dark {
      for name in ["leftWrist", "rightWrist"] {
        result.joints[name] = result.joints[name].flatMap {
          let score = bright ? brighter : dark
          return score > 0 ? PhotoPoint(x: $0.x, y: $0.y, confidence: score) : nil
        }
      }
    }
    return result
  }
  func lifted(_ image: CVPixelBuffer) -> CVPixelBuffer? {
    let copy = buffer(CVPixelBufferGetWidth(image), CVPixelBufferGetHeight(image), kCVPixelFormatType_420YpCbCr8BiPlanarFullRange)
    copies.append(copy); return copy
  }
  func detect(_ frame: PhotoLeasedFrame) throws -> PhotoDetection { PhotoDetection() }
  func render(_ input: PhotoInput, crop: PhotoCrop, width: Int, height: Int) -> CVPixelBuffer? {
    buffer(width, height, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange)
  }
  func picture(_ image: CVPixelBuffer) -> CGImage? { nil }
}

let level: [String: Any] = ["motion": "measured", "pitchDeg": 0.5, "rollDeg": -0.5, "zoomFactor": 1.0, "lensType": "rear_wide", "deviceModel": "iPhone16,1"]
// The camera delivers landscape buffers; `.right` turns them upright.
let camera = buffer(1920, 1440, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange)
let lens = PhotoIntrinsics(fx: 1400, fy: 1410, cx: 950, cy: 730)
func input(_ time: Double, depth: CVPixelBuffer? = nil) -> PhotoInput {
  PhotoInput(pixels: camera, orientation: .right, intrinsics: lens.turnedUpright(bufferHeight: 1440), capture: level, time: time, depth: depth)
}

// Framing: a square with the body at the agreed share, inside the frame, never enlarged.
do {
  let crop = PhotoFraming.crop(nose: CGPoint(x: 720, y: 600), ankleY: 1300, centerX: 700, sourceWidth: 1440, sourceHeight: 1920)!
  check(crop.width == crop.height, "square: \(crop)")
  check(close(700 / Double(crop.height), PhotoFraming.bodyShare, 0.002), "body share")
  check(close(Double(crop.y) + Double(crop.height) / 2, 950, 2), "centred between head and ankles")
  let edge = PhotoFraming.crop(nose: CGPoint(x: 100, y: 1000), ankleY: 1880, centerX: 90, sourceWidth: 1440, sourceHeight: 1920)!
  check(edge.x == 0 && edge.y + edge.height == 1920, "kept inside the frame: \(edge)")
  let near = PhotoFraming.crop(nose: CGPoint(x: 720, y: 200), ankleY: 1700, centerX: 720, sourceWidth: 1440, sourceHeight: 1920)!
  check(near.width == 1440 && near.height == 1920, "someone near gets the whole frame: \(near)")
  let far = PhotoFraming.crop(nose: CGPoint(x: 720, y: 900), ankleY: 1100, centerX: 720, sourceWidth: 1440, sourceHeight: 1920)!
  check(far.width == PhotoFraming.shortEdge, "nobody is enlarged to fill the image: \(far)")
  check(PhotoFraming.crop(nose: CGPoint(x: 0, y: 900), ankleY: 800, centerX: 0, sourceWidth: 1440, sourceHeight: 1920) == nil, "upside down")
  for crop in [crop, edge, near, far] {
    let size = PhotoFraming.analyzedSize(crop)
    check(size.width <= crop.width && size.height <= crop.height && max(size.width, size.height) <= PhotoFraming.analyzedLongEdge, "analyzed size")
    check(min(size.width, size.height) >= PhotoFraming.shortEdge && size.width % 2 == 0 && size.height % 2 == 0, "analyzed sides \(size)")
    check(close(Double(size.width) / Double(size.height), Double(crop.width) / Double(crop.height), 0.002), "not stretched")
  }
}

// Lens data: turning, cropping and shrinking the picture must leave every viewing direction as it was.
do {
  let crop = PhotoCrop(x: 120, y: 400, width: 1200, height: 1200)
  let small = lens.turnedUpright(bufferHeight: 1440).within(crop, analyzedWidth: 1000, analyzedHeight: 1000)
  let column = 900.0, row = 300.0
  let upright = (x: 1440 - row, y: column)
  let analyzed = (x: (upright.x - 120) / 1.2, y: (upright.y - 400) / 1.2)
  check(close((analyzed.x - small.cx) / small.fx, -(row - lens.cy) / lens.fy), "across")
  check(close((analyzed.y - small.cy) / small.fy, (column - lens.cx) / lens.fx), "down")
}

// Live checks: ten a second, in order, only for the watched view, and at once silent when stopped.
var sample: [String: Any] = [:]
do {
  let reader = FakeReader(), pipeline = PhotoFramePipeline()
  pipeline.begin(reader: reader)
  var seen: [PhotoFramePipeline.Reading] = []
  pipeline.ingest(input(0))
  check(reader.wholeReads == 0, "nothing is read before anyone asks")
  pipeline.watch("front") { seen.append($0) }
  for frame in 1...60 { pipeline.ingest(input(Double(frame) / 30)) }
  check((18...21).contains(seen.count), "ten checks a second: \(seen.count) in 2 s")
  check(zip(seen, seen.dropFirst()).allSatisfy { $0.sequence < $1.sequence }, "in order")
  check(seen.allSatisfy { !$0.held && $0.view == "front" }, "nothing held")
  sample = seen.last!.observation
  // Someone at the edge of the room, outside the crop, is still noticed.
  reader.bystanders = 1
  for frame in 61...100 { pipeline.ingest(input(Double(frame) / 30)) }
  check(seen.last!.observation["personCount"] as? Int == 2 && seen.last!.observation["joints"] == nil, "a bystander is noticed")
  let before = seen.count
  pipeline.stopWatching()
  for frame in 101...120 { pipeline.ingest(input(Double(frame) / 30)) }
  check(seen.count == before, "silent after stop")
  // Stopping while a frame is being read also stops that frame.
  pipeline.watch("front") { seen.append($0) }
  reader.during = { pipeline.stopWatching() }
  pipeline.ingest(input(10))
  check(seen.count == before, "a frame in progress is dropped")
  // A frame read for an earlier request never answers a newer one.
  var newer = 0
  pipeline.watch("front") { seen.append($0) }
  reader.during = { pipeline.watch("front") { _ in newer += 1 } }
  pipeline.ingest(input(11))
  check(seen.count == before && newer == 0, "a frame in progress is not handed to a new listener")
}

// Bursts: the asked number of frames, each also reported live, within the memory limit, and gone once cancelled.
do {
  let reader = FakeReader(), pipeline = PhotoFramePipeline()
  pipeline.begin(reader: reader)
  var held = 0, taken: [PhotoLeasedFrame] = [], finished = 0
  pipeline.watch("side") { if $0.held { held += 1 } }
  func plan(_ count: Int, _ bytes: Int) -> PhotoFramePipeline.Burst {
    PhotoFramePipeline.Burst(view: "side", count: count, maxBytes: bytes) { taken = $0; finished += 1 }
  }
  check(pipeline.collect(plan(PhotoLimits.burstFrames, PhotoLimits.maxHeldBytes)), "starts")
  check(!pipeline.collect(plan(1, 1)), "one burst at a time")
  var clock = 0.0
  func run(_ seconds: Double) { let end = clock + seconds; while clock < end { clock += 1.0 / 30; pipeline.ingest(input(clock)) } }
  run(3)
  check(finished == 1 && taken.count == PhotoLimits.burstFrames && held == taken.count, "a full burst: \(taken.count) held \(held)")
  check(taken.allSatisfy { $0.view == "side" }, "for this view")
  // Even the largest scan allowed fits: two views of the most stands, with depth.
  let most = 2 * PhotoLimits.maxStands * PhotoLimits.burstFrames
  let biggest = CVPixelBufferGetDataSize(buffer(PhotoFraming.analyzedLongEdge, PhotoFraming.analyzedLongEdge, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange))
  check(most * biggest <= PhotoLimits.maxHeldBytes, "\(most) frames of \(biggest) bytes fit in \(PhotoLimits.maxHeldBytes)")
  let one = taken[0].bytes
  taken = []; check(pipeline.collect(plan(10, one * 3 + 1)), "again"); run(3)
  check(finished == 2 && taken.count == 3, "stops at the memory limit: \(taken.count)")
  taken = []; check(pipeline.collect(plan(10, 10)), "no room"); run(1)
  check(finished == 3 && taken.isEmpty, "no room means no frames, not a hang")
  check(pipeline.collect(plan(10, PhotoLimits.maxHeldBytes)), "to cancel"); run(0.4)
  pipeline.cancelBurst(); run(2)
  check(finished == 3, "a cancelled burst never completes")
  check(pipeline.collect(plan(1, PhotoLimits.maxHeldBytes)), "to cancel while reading")
  reader.during = { pipeline.cancelBurst() }; run(1)
  check(finished == 3, "nor one cancelled while its last frame is read")
  check(pipeline.collect(plan(1, PhotoLimits.maxHeldBytes)), "to replace while reading")
  reader.during = { reader.during = nil; pipeline.cancelBurst(); _ = pipeline.collect(plan(5, PhotoLimits.maxHeldBytes)) }
  run(0.12)
  check(finished == 3, "a frame read for a cancelled burst is not put in the next one"); run(0.3)
  check(finished == 3, "so the next one still needs all its own frames"); run(0.5)
  check(finished == 4 && taken.count == 5, "and gets them: \(finished) \(taken.count)")
  pipeline.end(); run(1)
  check(finished == 4, "nothing after the visit ends")
}

// Dark photos: read once more with lifted shadows, only when a point is missing or doubtful, and never kept that way.
do {
  func one(_ set: (FakeReader) -> Void) -> (reader: FakeReader, scores: [String: Double], capture: [String: Any], people: Int) {
    let reader = FakeReader(), pipeline = PhotoFramePipeline(); set(reader)
    var seen: [String: Any] = [:]
    pipeline.begin(reader: reader); pipeline.watch("front") { seen = $0.observation }; pipeline.ingest(input(1))
    let joints = seen["joints"] as? [String: [String: Double]] ?? [:]
    return (reader, joints.compactMapValues { $0["confidence"] }, seen["capture"] as? [String: Any] ?? [:], seen["personCount"] as? Int ?? -1)
  }
  let clear = one { _ in }
  check(clear.reader.reads == 2 && clear.scores["leftWrist"] == 0.6, "a clear photo is not read again: \(clear.reader.reads)")
  let edge = one { $0.dark = PhotoShadows.weakScore }
  check(edge.reader.reads == 2, "a score the estimator accepts is not read again")
  for score in [0.0, 0.39] {
    let dim = one { $0.dark = score }
    check(dim.reader.reads == 3 && dim.scores["leftWrist"] == 0.6, "a point at \(score) is read again: \(dim.reader.reads) \(dim.scores)")
  }
  let worse = one { $0.dark = 0.3; $0.brighter = 0.2 }
  check(worse.reader.reads == 3 && worse.scores["leftWrist"] == 0.3, "the surer reading is used: \(worse.scores)")
  let hidden = one { $0.dark = 0; $0.darkWhole = true }
  let crop = hidden.capture["crop"] as? [String: Int] ?? [:]
  check(hidden.scores["leftWrist"] == 0.6 && crop["width"] == crop["height"] && crop["width"]! < 1440, "someone the first look missed is found and framed: \(crop)")
  let two = one { $0.dark = 0; $0.bystanders = 1 }
  check(two.reader.copies.isEmpty && two.people == 2, "two people are reported, not read again: \(two.reader.reads) \(two.people)")
  // Once found, a person is followed even while every plain look at the whole frame misses them.
  let reader = FakeReader(), pipeline = PhotoFramePipeline(); reader.dark = 0; reader.darkWhole = true
  var widths: [Int] = [], taken: [PhotoLeasedFrame] = []
  pipeline.begin(reader: reader)
  pipeline.watch("front") { widths.append((($0.observation["capture"] as? [String: Any])?["crop"] as? [String: Int])?["width"] ?? 0) }
  _ = pipeline.collect(PhotoFramePipeline.Burst(view: "front", count: 3, maxBytes: PhotoLimits.maxHeldBytes) { taken = $0 })
  for frame in 1...20 { pipeline.ingest(input(Double(frame))) }
  check(widths.count == 20 && Set(widths).count == 1 && widths[0] < 1440, "followed: \(widths)")
  check(taken.count == 3 && taken.allSatisfy { frame in !reader.copies.contains { $0 === frame.image } }, "the photo kept is the camera's own, not the lifted copy")
  // From the side only the half nearer the camera has to be clear.
  var side = PhotoDetection(people: 1, poses: 1)
  for name in ["nose", "leftShoulder", "leftHip", "leftKnee", "leftAnkle"] { side.joints[name] = PhotoPoint(x: 0.5, y: 0.5, confidence: 0.7) }
  check(side.weakest("side") == 0.7 && side.weakest("front") == 0, "the far side may be hidden")
}

// Depth: turned the same way as the picture, read at the landmark, and honest about gaps.
do {
  let map = buffer(320, 240, kCVPixelFormatType_DepthFloat32)
  CVPixelBufferLockBaseAddress(map, [])
  for row in 0..<240 {
    let line = CVPixelBufferGetBaseAddress(map)!.advanced(by: row * CVPixelBufferGetBytesPerRow(map)).assumingMemoryBound(to: Float.self)
    // Farther to the right of the upright frame, which is the top of the buffer; nothing measured in one corner.
    for column in 0..<320 { line[column] = row > 200 && column < 40 ? .nan : 2 + Float(239 - row) / 240 }
  }
  CVPixelBufferUnlockBaseAddress(map, [])
  let whole = PhotoDepth(map, orientation: .right, crop: .whole(1440, 1920), sourceWidth: 1440, sourceHeight: 1920)!
  check(whole.width == 240 && whole.height == 320, "upright")
  check(close(whole.around(x: 0.25, y: 0.5)!, 2.25, 0.01) && close(whole.around(x: 0.75, y: 0.5)!, 2.75, 0.01), "left to right")
  check(whole.around(x: 0.05, y: 0.05) == nil, "a gap stays a gap")
  let part = PhotoDepth(map, orientation: .right, crop: PhotoCrop(x: 720, y: 480, width: 720, height: 720), sourceWidth: 1440, sourceHeight: 1920)!
  check(close(part.around(x: 0.5, y: 0.5)!, 2.75, 0.01), "within a crop")
  let reader = FakeReader(), pipeline = PhotoFramePipeline()
  pipeline.begin(reader: reader)
  var taken: [PhotoLeasedFrame] = []
  _ = pipeline.collect(PhotoFramePipeline.Burst(view: "front", count: 2, maxBytes: PhotoLimits.maxHeldBytes) { taken = $0 })
  pipeline.ingest(input(1, depth: map)); pipeline.ingest(input(2))
  check(taken[0].depth != nil && taken[1].depth == nil, "depth is kept only where the phone measured it")
  var detected = reader.found(PhotoCrop(x: 0, y: 0, width: 1440, height: 1920)); detected.joints["nose"] = PhotoPoint(x: 0.5, y: 0.5, confidence: 0.6)
  let nose = (PhotoObservation.payload(detected, of: taken[0], stand: 2)["jointDepthM"] as? [String: Double])?["nose"]
  check(nose.map { (2.4...2.6).contains($0) } == true, "metres at a landmark: \(String(describing: nose))")
}

// The real reader: a mark drawn in the camera's sideways buffer lands where the upright crop says it should.
do {
  let drawn = buffer(1920, 1440, kCVPixelFormatType_32BGRA)
  CVPixelBufferLockBaseAddress(drawn, [])
  for row in 0..<1440 {
    let line = CVPixelBufferGetBaseAddress(drawn)!.advanced(by: row * CVPixelBufferGetBytesPerRow(drawn)).assumingMemoryBound(to: UInt32.self)
    for column in 0..<1920 { line[column] = abs(column - 900) < 20 && abs(row - 300) < 20 ? 0xFFFF_FFFF : 0xFF00_0000 }
  }
  CVPixelBufferUnlockBaseAddress(drawn, [])
  let reader = FormPhotoVision(), crop = PhotoCrop(x: 400, y: 400, width: 1000, height: 1000)
  let picture = PhotoInput(pixels: drawn, orientation: .right, intrinsics: nil, capture: level, time: 0)
  let image = reader.render(picture, crop: crop, width: 800, height: 800)!
  check(CVPixelBufferGetWidth(image) == 800 && CVPixelBufferGetPixelFormatType(image) == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange, "small and upright")
  CVPixelBufferLockBaseAddress(image, .readOnly)
  let luma = CVPixelBufferGetBaseAddressOfPlane(image, 0)!, stride = CVPixelBufferGetBytesPerRowOfPlane(image, 0)
  var sum = (x: 0, y: 0, n: 0)
  for y in 0..<800 { for x in 0..<800 where luma.load(fromByteOffset: y * stride + x, as: UInt8.self) > 128 { sum.x += x; sum.y += y; sum.n += 1 } }
  CVPixelBufferUnlockBaseAddress(image, .readOnly)
  // Upright, the mark is at (1440 - 300, 900); cropped and shrunk, at ((1140 - 400) * 0.8, (900 - 400) * 0.8).
  check(sum.n > 0 && close(Double(sum.x) / Double(max(1, sum.n)), 592, 2) && close(Double(sum.y) / Double(max(1, sum.n)), 400, 2), "the mark: \(sum)")
  check(reader.picture(image)?.width == 800, "a picture to review")
  let empty = try! reader.detect(PhotoLeasedFrame(view: "front", image: image, capture: level))
  check(empty.poses == 0 && empty.people == 0, "Vision runs and finds nobody in a drawing without a person")
}

// Lifting shadows brightens the dark half far more than the bright half, and moves nothing.
do {
  let plain = buffer(400, 300, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange)
  CVPixelBufferLockBaseAddress(plain, [])
  for row in 0..<300 {
    let line = CVPixelBufferGetBaseAddressOfPlane(plain, 0)!.advanced(by: row * CVPixelBufferGetBytesPerRowOfPlane(plain, 0))
    for column in 0..<400 { line.storeBytes(of: column < 200 ? 40 : 200, toByteOffset: column, as: UInt8.self) }
  }
  memset(CVPixelBufferGetBaseAddressOfPlane(plain, 1)!, 128, 150 * CVPixelBufferGetBytesPerRowOfPlane(plain, 1))
  CVPixelBufferUnlockBaseAddress(plain, [])
  let bright = FormPhotoVision().lifted(plain)!
  func luma(_ image: CVPixelBuffer, _ x: Int, _ y: Int) -> Int {
    CVPixelBufferLockBaseAddress(image, .readOnly); defer { CVPixelBufferUnlockBaseAddress(image, .readOnly) }
    return Int(CVPixelBufferGetBaseAddressOfPlane(image, 0)!.load(fromByteOffset: y * CVPixelBufferGetBytesPerRowOfPlane(image, 0) + x, as: UInt8.self))
  }
  check(CVPixelBufferGetWidth(bright) == 400 && CVPixelBufferGetHeight(bright) == 300, "same size")
  let dark = luma(bright, 80, 150) - 40, light = luma(bright, 320, 150) - 200
  check(dark >= 30 && light >= 0 && light < dark / 2 + 1, "dark half +\(dark), bright half +\(light)")
  check(luma(bright, 190, 150) < 128 && luma(bright, 210, 150) > 128, "the edge stays put")
}

for failure in failures { print("FAIL \(failure)") }
print(String(data: try! JSONSerialization.data(withJSONObject: ["failures": failures.count, "observation": sample], options: [.sortedKeys]), encoding: .utf8)!)
exit(failures.isEmpty ? 0 : 1)
