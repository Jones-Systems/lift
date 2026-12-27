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

  static func frame(disc: Bool) -> CVPixelBuffer {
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
      context.setFillColor(gray: 1, alpha: 1)
      context.fillEllipse(in: CGRect(x: 52, y: 140, width: 56, height: 56))
      // A distinct hub gives the tracker texture inside the rim.
      context.setFillColor(gray: 0.2, alpha: 1)
      context.fillEllipse(in: CGRect(x: 72, y: 160, width: 16, height: 16))
    }
    return pixels
  }

  static func write(_ file: URL, transform: CGAffineTransform) async throws {
    let writer = try AVAssetWriter(url: file, fileType: .mov)
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: 320, AVVideoHeightKey: 240])
    input.transform = transform
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
    writer.add(input)
    precondition(writer.startWriting())
    writer.startSession(atSourceTime: .zero)
    for index in 0..<4 {
      for _ in 0..<1000 {
        if input.isReadyForMoreMediaData { break }
        try await Task.sleep(nanoseconds: 1_000_000)
      }
      precondition(input.isReadyForMoreMediaData)
      precondition(adaptor.append(frame(disc: true), withPresentationTime: CMTime(value: Int64(index), timescale: 30)))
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
    try await replay(engine, tapped: 0)
    try await replay(engine, tapped: 3)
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

  static func sample(_ index: Int64, disc: Bool = false) -> CMSampleBuffer {
    let pixels = frame(disc: disc)
    var format: CMVideoFormatDescription?
    precondition(CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: pixels,
      formatDescriptionOut: &format) == noErr)
    var timing = CMSampleTimingInfo(duration: CMTime(value: 1, timescale: 60),
      presentationTimeStamp: CMTime(value: 7200 + index, timescale: 60), decodeTimeStamp: .invalid)
    var result: CMSampleBuffer?
    precondition(CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: pixels,
      formatDescription: format!, sampleTiming: &timing, sampleBufferOut: &result) == noErr)
    return result!
  }

  static func replay(_ engine: ClipAnalysisEngine, tapped: Int) async throws {
    var clip = try engine.store.makeClip(fileExtension: "mov")
    let recorder = LiveClipRecorder(clip: clip)
    let anchor = PlateAnchor(x: 0.70001, y: 0.25, diameterMm: 450)
    var tap = LivePlateTap()
    // Nonzero camera clock. Test the first frame and a tap between scheduled 30 Hz samples.
    let expectedTime = Double(tapped) / 60
    for index in 0..<6 {
      let buffer = sample(Int64(index), disc: index == tapped)
      var time: Double?
      for _ in 0..<1000 {
        time = recorder.append(buffer)
        if time != nil { break }
        try await Task.sleep(nanoseconds: 1_000_000)
      }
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
    clip.origin = .recording(tap.recorded)
    engine.store.register(clip)
    // Same rounded coordinates and absent timestamp as the existing JS replay request.
    let options = try ClipAnalysisOptions(["exerciseKind": "squat", "plateAnchor": ["x": 0.7, "y": 0.25]])
    let result = try await engine.analyze(clipId: clip.id, options: options)
    check(result, at: expectedTime, point: CGPoint(x: 168, y: 80))
    guard tapped > 0 else { return }
    precondition(clip.resolve(nil) == nil && clip.resolve(options.anchor)?.diameterMm == nil)
    precondition(clip.resolve(PlateAnchor(x: 0.2, y: 0.4, diameterMm: nil)) == nil)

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
}
