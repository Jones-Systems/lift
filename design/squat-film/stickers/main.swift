// Private child of pilot.mjs. No files written. Marking never invokes Vision.
import AppKit
import AVFoundation
import CoreImage

enum Failure: Error { case decode, cancelled, invalid }

struct Frame {
  let index: Int
  let pixels: CVPixelBuffer
  let time: CMTime
  let orientation: CGImagePropertyOrientation
  var identity: [String: Any] {
    let size = MovementOrientation.uprightSize(width: CVPixelBufferGetWidth(pixels),
      height: CVPixelBufferGetHeight(pixels), orientation: orientation)
    return ["index": index, "pts": "\(time.value)/\(time.timescale)",
            "width": Int(size.width), "height": Int(size.height)]
  }
}

// Use the same pixel format and orientation as ClipAnalysisEngine. Select by
// decoded sample number AND require matching presentation timestamps in JS.
final class Movie {
  let asset: AVURLAsset
  let track: AVAssetTrack
  let orientation: CGImagePropertyOrientation
  var reader: AVAssetReader?
  var output: AVAssetReaderTrackOutput?
  var current: Frame?

  init(_ path: String) throws {
    asset = AVURLAsset(url: URL(fileURLWithPath: path))
    guard let first = asset.tracks(withMediaType: .video).first,
          first.timeRange.duration.seconds <= 180 else { throw Failure.invalid }
    track = first
    orientation = MovementOrientation.from(transform: first.preferredTransform).orientation
  }

  func frame(_ index: Int) throws -> Frame {
    if current == nil || index < (current?.index ?? 0) {
      reader?.cancelReading()
      let r = try AVAssetReader(asset: asset)
      let o = AVAssetReaderTrackOutput(track: track, outputSettings: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
      ])
      o.alwaysCopiesSampleData = false
      guard r.canAdd(o) else { throw Failure.decode }
      r.add(o)
      guard r.startReading() else { throw Failure.decode }
      reader = r
      output = o
      current = nil
    }
    while (current?.index ?? -1) < index {
      try autoreleasepool {
        guard let sample = output?.copyNextSampleBuffer(),
              let pixels = CMSampleBufferGetImageBuffer(sample) else { throw Failure.decode }
        let time = CMSampleBufferGetPresentationTimeStamp(sample)
        guard time.seconds.isFinite else { throw Failure.decode }
        current = Frame(index: (current?.index ?? -1) + 1, pixels: pixels,
                        time: time, orientation: orientation)
      }
    }
    guard let result = current else { throw Failure.decode }
    return result
  }
}

func detect(_ movie: Movie) throws -> [String: Any] {
  let indices = try JSONDecoder().decode([Int].self, from: FileHandle.standardInput.readDataToEndOfFile())
  let detector = MovementPoseDetector()
  var rows = [[String: Any]]()
  for index in indices {
    try autoreleasepool {
      let frame = try movie.frame(index)
      var row = frame.identity
      row["joints"] = detector.detect(frame.pixels, orientation: frame.orientation,
        timestampSec: frame.time.seconds).dictionary["joints"]
      rows.append(row)
    }
  }
  return ["revision": detector.revision, "frames": rows]
}

do {
  guard CommandLine.arguments.count == 3 else { throw Failure.invalid }
  let movie = try Movie(CommandLine.arguments[2])
  let data: [String: Any]
  switch CommandLine.arguments[1] {
  case "mark": data = try mark(movie)
  case "analyze": data = try detect(movie)
  default: throw Failure.invalid
  }
  FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: data))
} catch {
  FileHandle.standardError.write(Data("Cancelled, invalid movie or requested frame unavailable.\n".utf8))
  exit(1)
}
