import AVFoundation
import AppKit
import UniformTypeIdentifiers

@main
enum TapReplay {
  // Display coordinates of an off-centre disc in a 320 x 240 sensor frame.
  static let cases: [(CGImagePropertyOrientation, Int, CGAffineTransform, CGPoint)] = [
    (.up, 0, .identity, CGPoint(x: 80, y: 72)),
    (.right, 90, .init(a: 0, b: 1, c: -1, d: 0, tx: 240, ty: 0), CGPoint(x: 168, y: 80)),
    (.down, 180, .init(a: -1, b: 0, c: 0, d: -1, tx: 320, ty: 240), CGPoint(x: 240, y: 168)),
    (.left, 270, .init(a: 0, b: -1, c: 1, d: 0, tx: 0, ty: 320), CGPoint(x: 72, y: 240)),
    (.upMirrored, 0, .init(a: -1, b: 0, c: 0, d: 1, tx: 320, ty: 0), CGPoint(x: 240, y: 72)),
    (.rightMirrored, 90, .init(a: 0, b: -1, c: -1, d: 0, tx: 240, ty: 320), CGPoint(x: 168, y: 240)),
    (.downMirrored, 180, .init(a: 1, b: 0, c: 0, d: -1, tx: 0, ty: 240), CGPoint(x: 80, y: 168)),
    (.leftMirrored, 270, .init(a: 0, b: 1, c: 1, d: 0, tx: 0, ty: 0), CGPoint(x: 72, y: 80)),
  ]

  static func frame(disc: Bool, offset: CGFloat = 0) -> CVPixelBuffer {
    var buffer: CVPixelBuffer?
    precondition(CVPixelBufferCreate(nil, 320, 240, kCVPixelFormatType_32BGRA, nil, &buffer) == 0)
    let pixels = buffer!
    CVPixelBufferLockBaseAddress(pixels, [])
    defer { CVPixelBufferUnlockBaseAddress(pixels, []) }
    let context = CGContext(data: CVPixelBufferGetBaseAddress(pixels), width: 320, height: 240, bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(pixels), space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue)!
    context.setFillColor(gray: 0, alpha: 1)
    context.fill(CGRect(x: 0, y: 0, width: 320, height: 240))
    if disc {
      context.translateBy(x: offset, y: 0)
      context.setFillColor(gray: 1, alpha: 1)
      context.fillEllipse(in: CGRect(x: 52, y: 140, width: 56, height: 56))
      // A distinct hub gives the tracker texture inside the rim.
      context.setFillColor(gray: 0.2, alpha: 1)
      context.fillEllipse(in: CGRect(x: 72, y: 160, width: 16, height: 16))
    }
    return pixels
  }

  static func write(_ file: URL, transform: CGAffineTransform, frames: [Int64] = [0, 1, 2, 3]) async throws {
    let writer = try AVAssetWriter(url: file, fileType: .mov)
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: 320, AVVideoHeightKey: 240])
    input.transform = transform
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
    writer.add(input)
    precondition(writer.startWriting())
    writer.startSession(atSourceTime: .zero)
    for index in frames {
      for _ in 0..<1000 {
        if input.isReadyForMoreMediaData { break }
        try await Task.sleep(nanoseconds: 1_000_000)
      }
      precondition(input.isReadyForMoreMediaData)
      precondition(adaptor.append(frame(disc: true), withPresentationTime: CMTime(value: index, timescale: 30)))
    }
    input.markAsFinished()
    await writer.finishWriting()
    precondition(writer.status == .completed)
  }

  // Locate the disc in the actual tap JPEG, independently of the tracker and preferred transform.
  static func center(_ url: URL) throws -> CGPoint {
    let image = NSBitmapImageRep(data: try Data(contentsOf: url))!
    var x = 0, y = 0, n = 0
    for row in 0..<image.pixelsHigh {
      for col in 0..<image.pixelsWide where image.colorAt(x: col, y: row)!.redComponent > 0.5 {
        x += col
        y += row
        n += 1
      }
    }
    precondition(n > 0)
    return CGPoint(x: Double(x) / Double(n) + 0.5, y: Double(y) / Double(n) + 0.5)
  }

  static func main() async throws {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    let store = MovementClipStore(root: root.appendingPathComponent("clips"))
    defer { try? FileManager.default.removeItem(at: root) }
    let engine = ClipAnalysisEngine(store: store)
    for (expected, degrees, transform, point) in cases {
      let unit = MovementOrientation.from(transform: transform)
      precondition(unit == (expected, degrees))
      let file = root.appendingPathComponent("\(expected.rawValue).mov")
      try await write(file, transform: transform)
      let provider = NSItemProvider()
      provider.registerFileRepresentation(forTypeIdentifier: UTType.quickTimeMovie.identifier,
        fileOptions: [], visibility: .all) { completion in
        completion(file, false, nil)
        return nil
      }
      let picked: [String: Any] = try await withCheckedThrowingContinuation { reply in
        store.receive(provider, type: .quickTimeMovie) { reply.resume(with: $0) }
      }
      let id = picked["clipId"] as! String
      let preview = try await engine.previewFrame(clipId: id, timeSec: 0)
      let tap = try center(URL(string: preview["uri"] as! String)!)
      let width = Double(preview["width"] as! Int), height = Double(preview["height"] as! Int)
      precondition(hypot(tap.x - point.x, tap.y - point.y) < 3)
      precondition(picked["rotationDeg"] as? Int == degrees && picked["width"] as? Int == Int(width)
        && picked["height"] as? Int == Int(height))
      let anchor: [String: Any] = ["x": tap.x / width, "y": tap.y / height,
        "diameterConfirmed": true, "frameTimeSec": preview["timeSec"]!]
      let options = try ClipAnalysisOptions(["exerciseKind": "squat", "plateAnchor": anchor])
      let result = try await engine.analyze(clipId: id, options: options)
      check(result, at: 0, point: point)
    }
    for skipped in 0...2 {
      try await replay(engine, skipped: skipped, tapped: skipped)
      try await replay(engine, skipped: skipped, tapped: 3)
    }
    for last in Int64(10_798)...10_800 { try await boundary(engine, last: last) }
    try await boundary(engine, last: 10_799, finalTicks: 2)
    try await boundary(engine, last: 10_799, finalTicks: nil)
    try await roundingCases(engine)
    try await recordingLifetime(engine)
    print("Eight imports and live replay passed")
  }

  static func check(_ result: [String: Any], at time: Double, point: CGPoint) {
    let calibration = result["calibration"] as! [String: Any]
    // The fallback box echoes the tap even if the tracker saw an empty patch.
    precondition(calibration["detection"] as? String == "contour")
    let path = result["barPath"] as! [[String: Any]]
    guard let first = path.first(where: { $0["x"] is Double }) else { preconditionFailure("No tracked plate") }
    precondition(abs((first["timestampSec"] as! Double) - time) < 0.001)
    let x = (first["x"] as! Double) * Double(result["frameWidth"] as! Int)
    let y = (first["y"] as! Double) * Double(result["frameHeight"] as! Int)
    precondition(hypot(x - point.x, y - point.y) < 3)
  }

  static func sample(_ index: Int64, offset: CGFloat = 0, ticks: Int64? = 1, scale: Int32 = 60, origin: Int64 = 7200) -> CMSampleBuffer {
    let pixels = frame(disc: true, offset: offset)
    var format: CMVideoFormatDescription?
    precondition(CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: pixels,
      formatDescriptionOut: &format) == noErr)
    let duration = ticks.map { CMTime(value: $0, timescale: scale) } ?? .invalid
    var timing = CMSampleTimingInfo(duration: duration,
      presentationTimeStamp: CMTime(value: origin + index, timescale: scale), decodeTimeStamp: .invalid)
    var result: CMSampleBuffer?
    precondition(CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: pixels,
      formatDescription: format!, sampleTiming: &timing, sampleBufferOut: &result) == noErr)
    return result!
  }

  static func replay(_ engine: ClipAnalysisEngine, skipped: Int, tapped: Int) async throws {
    let recorder = try LiveClipRecorder(store: engine.store)
    let anchor = PlateAnchor(x: 0.70001, y: 0.25, diameterMm: 450)
    var tap = LivePlateTap()
    // Nonzero camera clock. Test the first frame and a tap between scheduled 30 Hz samples.
    let expectedTime = Double(tapped) / 60
    // Open the session but drop the first zero, one or two frames. Never resubmit a dropped frame.
    recorder.startSession(with: sample(0))
    for index in skipped..<6 {
      try await Task.sleep(nanoseconds: 17_000_000)
      // A similar plate covers the tap on earlier frames. A contour alone would be a false pass.
      let time = recorder.append(sample(Int64(index), offset: index == tapped ? 0 : 15))
      precondition(time != nil)
      if index == tapped {
        tap.set(anchor)
        precondition(tap.take(recordedTime: time) != nil)
      }
    }
    let dropped = recorder.append(sample(11_000))
    precondition(recorder.truncated && dropped == nil)
    let written = await withCheckedContinuation { reply in recorder.finish { reply.resume(returning: $0) } }
    precondition(written && tap.recorded?.frameTimeSec == expectedTime)
    var clip = recorder.recordedClip(tap: tap.recorded)
    engine.store.register(clip)
    // Same rounded coordinates and absent timestamp as the existing JS replay request.
    let options = try ClipAnalysisOptions(["exerciseKind": "squat", "plateAnchor": ["x": 0.7, "y": 0.25]])
    let result = try await engine.analyze(clipId: clip.id, options: options)
    check(result, at: expectedTime, point: CGPoint(x: 168, y: 80))
    guard skipped == 0 && tapped == 3 else { return }
    func resolve(_ request: PlateAnchor?, start: Double = 0) -> PlateAnchor? {
      clip.resolve(request, trackStart: start, duration: 0.1)
    }
    precondition(resolve(nil) == nil && resolve(options.anchor)?.diameterMm == nil)
    precondition(resolve(PlateAnchor(x: 0.2, y: 0.4, diameterMm: nil)) == nil)
    var shifted = clip
    shifted.writtenTimes = 0.025...0.09
    precondition(shifted.resolve(options.anchor, trackStart: 0.025, duration: 0.1)?.frameTimeSec == 0.025)
    shifted.writtenTimes = nil
    precondition(shifted.resolve(options.anchor, trackStart: 0, duration: 0.1) == nil)
    for start in [-1.0, 0.025, 0.06, .nan, .infinity] { precondition(resolve(options.anchor, start: start) == nil) }
    for invalid in [-1.0, Double.nan, .infinity] {
      tap.set(anchor)
      precondition(tap.take(recordedTime: invalid) != nil && tap.recorded == nil)
    }

    tap.set(anchor)
    precondition(tap.recorded == nil)
    _ = tap.take(recordedTime: 0)
    precondition(tap.recorded?.frameTimeSec == 0)
    tap.set(nil)
    precondition(tap.recorded == nil)
    tap.set(anchor)
    precondition(tap.take(recordedTime: dropped) != nil && tap.recorded == nil)
    // Missing time or no matching decoded frame must still yield a usable joint-only review.
    for missing in [tap.recorded, PlateAnchor(x: 0.7, y: 0.25, diameterMm: nil, frameTimeSec: 0.025)] {
      clip.origin = .recording(missing)
      engine.store.register(clip)
      let review = try await engine.analyze(clipId: clip.id, options: options)
      precondition((review["framesAnalyzed"] as! Int) > 0 && review["loadSignal"] as? String == "joints")
      precondition((review["barPath"] as! [[String: Any]]).isEmpty)
    }
  }

  static func boundary(_ engine: ClipAnalysisEngine, last: Int64, finalTicks: Int64? = 1) async throws {
    let recorder = try LiveClipRecorder(store: engine.store)
    var tap = LivePlateTap()
    tap.set(PlateAnchor(x: 0.7, y: 0.25, diameterMm: nil))
    // Sparse recording with an early tap and a final sample ending one tick before, at or after 180 s.
    for tick in [0, 1, 2] + Array(10_798...last) {
      let ticks = tick == last ? finalTicks : 1
      let time = recorder.append(sample(tick, ticks: ticks))
      precondition((time != nil) == (tick + (ticks ?? 1) <= 10_800))
      if tick == 1 { _ = tap.take(recordedTime: time) }
      try await Task.sleep(nanoseconds: 17_000_000)
    }
    let written = await withCheckedContinuation { reply in recorder.finish { reply.resume(returning: $0) } }
    let end = last + (finalTicks ?? 1)
    let crossesLimit = end > 10_800
    precondition(written && recorder.truncated == crossesLimit)
    let clip = recorder.recordedClip(tap: tap.recorded)
    let track = try await AVURLAsset(url: clip.video).loadTracks(withMediaType: .video)[0]
    let range = try await track.load(.timeRange)
    precondition(range.duration == CMTime(value: crossesLimit ? last : end, timescale: 60))
    engine.store.register(clip)
    let options = try ClipAnalysisOptions(["exerciseKind": "squat", "plateAnchor": ["x": 0.7, "y": 0.25]])
    let result = try await engine.analyze(clipId: clip.id, options: options)
    check(result, at: 1.0 / 60, point: CGPoint(x: 168, y: 80))
  }

  static func roundingCases(_ engine: ClipAnalysisEngine) async throws {
    // The last PTS and duration can each round up by half a movie tick (50/60000 s).
    let limit: Int64 = 10_800_000
    func run(origin: Int64, duration: Int64, shift: Int64 = 0, extra: Bool = false) async throws {
      let recorder = try LiveClipRecorder(store: engine.store)
      let last = limit - duration + shift
      let times: [Int64] = [0, 1000, 2000, limit - 5000, limit - 3000, last] + (extra ? [limit] : [])
      let lengths: [Int64] = [1000, 1000, 1000, 2000, 3000 - duration + shift, duration, 1000]
      var tap = LivePlateTap()
      for (index, pts) in times.enumerated() {
        let frame = sample(pts, offset: index == 1 ? 0 : 15, ticks: lengths[index], scale: 60_000, origin: origin)
        let time = recorder.append(frame)
        precondition((time != nil) == (pts + lengths[index] <= limit))
        if index == 1 {
          tap.set(PlateAnchor(x: 0.7, y: 0.25, diameterMm: nil))
          _ = tap.take(recordedTime: time)
        }
        try await Task.sleep(nanoseconds: 11_000_000)
      }
      let written = await withCheckedContinuation { reply in recorder.finish { reply.resume(returning: $0) } }
      precondition(written && recorder.truncated == (extra || shift > 0))
      let clip = recorder.recordedClip(tap: tap.recorded)
      engine.store.register(clip)
      defer { engine.store.dispose(clip.id) }
      let track = try await AVURLAsset(url: clip.video).loadTracks(withMediaType: .video)[0]
      let durationSec = try await track.load(.timeRange).duration.seconds
      precondition(durationSec > 179.9 && durationSec <= 180)
      let options = try ClipAnalysisOptions(["exerciseKind": "squat", "plateAnchor": ["x": 0.7, "y": 0.25]])
      check(try await engine.analyze(clipId: clip.id, options: options), at: 1.0 / 60, point: CGPoint(x: 168, y: 80))
    }
    for duration: Int64 in [1049, 1050, 1051, 1950, 2000] {
      for extra in [false, true] { try await run(origin: 6_000_000, duration: duration, extra: extra) }
    }
    // 24, 25, 29.97, 30, 50, 59.94 and 60 fps. Vary the clock phase and the final frame start.
    for origin: Int64 in [0, 6_000_049, 12_345_651] {
      for duration: Int64 in [2500, 2400, 2002, 2000, 1200, 1001, 1000] {
        for shift: Int64 in [-1, 0, 1] { try await run(origin: origin, duration: duration, shift: shift) }
      }
    }
  }

  static func recordingLifetime(_ engine: ClipAnalysisEngine) async throws {
    let files = FileManager.default
    let recorder = try LiveClipRecorder(store: engine.store)
    for index in 0..<6 {
      precondition(recorder.append(sample(Int64(index))) != nil)
      try await Task.sleep(nanoseconds: 17_000_000)
    }
    // The writer has its file open. Denying a new read must not turn a completed write into a failure.
    let clip = recorder.recordedClip(tap: nil)
    try files.setAttributes([.posixPermissions: 0o000], ofItemAtPath: clip.video.path)
    let written = await withCheckedContinuation { reply in recorder.finish { reply.resume(returning: $0) } }
    try files.setAttributes([.posixPermissions: 0o600], ofItemAtPath: clip.video.path)
    precondition(written && engine.store.register(clip))
    let options = try ClipAnalysisOptions(["exerciseKind": "squat"])
    _ = try await engine.analyze(clipId: clip.id, options: options)

    // A long movie is refused by the reader and stays owned until disposal.
    let long = try engine.store.makeClip(fileExtension: "mov")
    try await write(long.video, transform: .identity, frames: [0, 1, 2, 5399, 5400])
    engine.store.register(long)
    do {
      _ = try await engine.analyze(clipId: long.id, options: options)
      preconditionFailure("Expected the reader to reject a recording over three minutes")
    } catch let error as MovementVisionFailure {
      precondition(error.code == "clip_too_long")
    }
    precondition(files.fileExists(atPath: long.video.path))

    let late = try LiveClipRecorder(store: engine.store)
    try await write(late.clip.video, transform: .identity)
    engine.disposeAll()
    precondition(!files.fileExists(atPath: long.directory.path))
    precondition(!late.store.register(late.recordedClip(tap: nil)))
    precondition((try? late.store.clip(late.clip.id)) == nil && !files.fileExists(atPath: late.clip.directory.path))
  }
}
