import CoreGraphics
import CoreVideo
import Foundation
import ImageIO

// Everything between a camera frame and a held burst. It takes supplied frames and never touches a camera, a view or
// the bridge, so ../tests runs this same source on a Mac.

/// Session bounds shared with src/body/capture/limits.ts. A test keeps the two files equal.
enum PhotoLimits {
  /// Longest time the camera stays open for one visit while no photo is held.
  static let cameraLimitMs = 300_000
  /// Longest time any photo is held, counted from the first one. Retakes and extra stands never extend it.
  static let photoLimitMs = 180_000
  static let burstFrames = 10
  static let maxStands = 3
  /// Most memory all held frames may use.
  static let maxHeldBytes = 96 * 1024 * 1024
  /// A burst that cannot fill in this time ends the lease.
  static let burstTimeoutMs = 15_000
}

/// Pinhole intrinsics in pixels, top-left origin.
struct PhotoIntrinsics: Equatable {
  var fx: Double, fy: Double, cx: Double, cy: Double

  /// The camera reports them for its landscape buffer of `height` rows. Turned clockwise, that buffer is upright.
  func turnedUpright(bufferHeight height: Double) -> PhotoIntrinsics {
    PhotoIntrinsics(fx: fy, fy: fx, cx: height - cy, cy: cx)
  }
  func within(_ crop: PhotoCrop, analyzedWidth: Int, analyzedHeight: Int) -> PhotoIntrinsics {
    let x = Double(analyzedWidth) / Double(crop.width), y = Double(analyzedHeight) / Double(crop.height)
    return PhotoIntrinsics(fx: fx * x, fy: fy * y, cx: (cx - Double(crop.x)) * x, cy: (cy - Double(crop.y)) * y)
  }
}

/// Part of the upright camera frame, in its pixels, top-left origin.
struct PhotoCrop: Equatable {
  let x: Int, y: Int, width: Int, height: Int

  static func whole(_ width: Int, _ height: Int) -> PhotoCrop { PhotoCrop(x: 0, y: 0, width: width, height: height) }
}

enum PhotoFraming {
  /// Nose to ankle fills this much of the analyzed image: just over the estimator's smallest accepted body. Vision's
  /// landmarks get less certain as a body fills more of the image, so the view stays as wide as the estimator allows.
  /// Lower it with SCAN_LIMITS.minBodySpan; a test keeps it above that. See README, "Framing".
  static let bodyShare = 0.58
  /// The estimator needs a 720 px short edge, and nobody is enlarged to pass.
  static let shortEdge = 720
  /// Vision's landmarks stop changing above this size, and it bounds how much memory a frame takes.
  static let analyzedLongEdge = 1024

  /// A square around the person, or as much of one as the camera frame has. Outstretched arms need the width.
  /// Perspective depends only on where someone stands, so a crop changes no proportion. Nil when head and ankles were
  /// not found.
  static func crop(nose: CGPoint, ankleY: Double, centerX: Double, sourceWidth: Int, sourceHeight: Int) -> PhotoCrop? {
    let span = ankleY - Double(nose.y)
    guard span > 0, sourceWidth > 0, sourceHeight > 0 else { return nil }
    let side = max(Int((span / bodyShare).rounded(.up)), shortEdge)
    // Even sides suit the camera's half-size colour.
    let width = min(side + side % 2, sourceWidth & ~1), height = min(side + side % 2, sourceHeight & ~1)
    let left = centerX - Double(width) / 2
    let top = Double(nose.y) + span / 2 - Double(height) / 2
    func place(_ value: Double, _ limit: Int) -> Int { min(max(0, Int(value.rounded())), limit) & ~1 }
    return PhotoCrop(x: place(left, sourceWidth - width), y: place(top, sourceHeight - height), width: width, height: height)
  }

  /// Size of the analyzed image for a crop. It is never enlarged.
  static func analyzedSize(_ crop: PhotoCrop) -> (width: Int, height: Int) {
    let longEdge = max(crop.width, crop.height)
    guard longEdge > analyzedLongEdge else { return (crop.width, crop.height) }
    func scaled(_ side: Int) -> Int { Int((Double(side) * Double(analyzedLongEdge) / Double(longEdge) / 2).rounded()) * 2 }
    return (scaled(crop.width), scaled(crop.height))
  }
}

struct PhotoPoint: Equatable { let x: Double, y: Double, confidence: Double }

/// What Vision found in one image. Points are normalized to that image with a top-left origin.
struct PhotoDetection {
  var people = 0
  var poses = 0
  var aligned = false
  var confidence = 0.0
  var joints: [String: PhotoPoint] = [:]
  var revision = 1

  /// Head, ankle and centre line in pixels of an image this size, or nil when they are not all in view.
  func body(width: Int, height: Int) -> (nose: CGPoint, ankleY: Double, centerX: Double)? {
    func point(_ name: String) -> CGPoint? {
      guard let p = joints[name], p.confidence >= 0.3 else { return nil }
      return CGPoint(x: p.x * Double(width), y: p.y * Double(height))
    }
    let ankles = [point("leftAnkle"), point("rightAnkle")].compactMap { $0 }
    let hips = [point("leftHip"), point("rightHip")].compactMap { $0 }
    guard let nose = point("nose"), let ankle = ankles.map({ Double($0.y) }).max(), !hips.isEmpty else { return nil }
    return (nose, ankle, hips.map { Double($0.x) }.reduce(0, +) / Double(hips.count))
  }
}

/// One held frame. In memory only: an upright image of the person, and geometry and leveling numbers. Never EXIF,
/// location or a path.
struct PhotoLeasedFrame {
  let view: String
  let image: CVPixelBuffer
  /// Bridge-ready numbers for this image.
  let capture: [String: Any]
  #if targetEnvironment(simulator)
  /// Set only by the simulator's drawn figure, which has no real pixels for Vision to read.
  var known: PhotoDetection?
  #endif
  var bytes: Int { CVPixelBufferGetDataSize(image) }
}

/// A camera frame as supplied to the pipeline. `intrinsics` are for the whole upright frame.
struct PhotoInput {
  let pixels: CVPixelBuffer
  let orientation: CGImagePropertyOrientation
  let intrinsics: PhotoIntrinsics?
  /// Leveling, lens, zoom and device fields sampled with the frame.
  let capture: [String: Any]
  let time: Double

  var size: (width: Int, height: Int) {
    let width = CVPixelBufferGetWidth(pixels), height = CVPixelBufferGetHeight(pixels)
    switch orientation {
    case .left, .leftMirrored, .right, .rightMirrored: return (height, width)
    default: return (width, height)
    }
  }
}

/// What the pipeline needs from Vision and Core Image. The simulator's drawn figure supplies its own answers.
protocol PhotoFrameReader: AnyObject {
  func detect(_ input: PhotoInput, view: String) throws -> PhotoDetection
  func detect(_ image: CVPixelBuffer, crop: PhotoCrop, view: String) throws -> PhotoDetection
  /// A new upright image of the crop. It never keeps the camera's own buffer.
  func render(_ input: PhotoInput, crop: PhotoCrop, width: Int, height: Int) -> CVPixelBuffer?
}

/// Position checks on the camera stream, and the burst taken from that same stream. Frames arrive one at a time on one
/// queue. `watch`, `collect` and the stop calls may come from any thread and take effect immediately.
final class PhotoFramePipeline {
  struct Burst {
    let view: String
    let count: Int
    let maxBytes: Int
    let done: ([PhotoLeasedFrame]) -> Void
  }
  struct Reading { let view: String, held: Bool, observation: [String: Any] }

  /// Ten checks a second are enough to follow a person and leave time for each one. A hot phone checks less often.
  var interval = 0.1
  private let reader: PhotoFrameReader
  private let lock = NSLock()
  private var token: UInt64 = 0
  private var watching: (token: UInt64, view: String, emit: (Reading) -> Void)?
  private var burst: (token: UInt64, plan: Burst, frames: [PhotoLeasedFrame])?
  // Used only while a frame is being read.
  private var lastTime = -Double.infinity
  private var crop: PhotoCrop?
  private var peopleInView = 0
  private var sinceWhole = 0

  init(reader: PhotoFrameReader) { self.reader = reader }

  func watch(_ view: String, emit: @escaping (Reading) -> Void) {
    lock.lock(); defer { lock.unlock() }
    token &+= 1; watching = (token, view, emit)
  }
  func stopWatching() { lock.lock(); watching = nil; lock.unlock() }
  /// Starts one burst. Returns false while another is running.
  func collect(_ plan: Burst) -> Bool {
    lock.lock(); defer { lock.unlock() }
    guard burst == nil else { return false }
    token &+= 1; burst = (token, plan, []); return true
  }
  /// Drops a running burst and its frames. Its completion never runs.
  func cancelBurst() { lock.lock(); burst = nil; lock.unlock() }

  func ingest(_ input: PhotoInput) {
    lock.lock(); let watch = watching, taking = burst.map { ($0.token, $0.plan) }; lock.unlock()
    guard let view = taking?.1.view ?? watch?.view, input.time - lastTime >= interval * 0.95 else { return }
    lastTime = input.time
    guard let frame = read(input, view: view) else { return }

    var held = false, finished: (() -> Void)?
    lock.lock()
    // A burst that was cancelled or replaced while this frame was being read never receives it.
    if let (token, plan) = taking, var current = burst, current.token == token {
      let used = current.frames.reduce(0) { $0 + $1.bytes }
      let full = used + frame.leased.bytes > plan.maxBytes
      if !full { current.frames.append(frame.leased); held = true }
      burst = current
      if full || current.frames.count >= plan.count { burst = nil; finished = { plan.done(current.frames) } }
    }
    let emit = watching.flatMap { $0.token == watch?.token && $0.view == view ? $0.emit : nil }
    lock.unlock()
    emit?(Reading(view: view, held: held, observation: frame.observation))
    finished?()
  }

  private func read(_ input: PhotoInput, view: String) -> (leased: PhotoLeasedFrame, observation: [String: Any])? {
    let size = input.size
    // The whole frame finds the person, and is looked at again regularly to notice anyone else.
    if crop == nil || sinceWhole >= 5 {
      sinceWhole = 0
      guard let whole = try? reader.detect(input, view: view) else { return nil }
      peopleInView = max(whole.people, whole.poses)
      crop = whole.poses == 1 ? whole.body(width: size.width, height: size.height).flatMap {
        PhotoFraming.crop(nose: $0.nose, ankleY: $0.ankleY, centerX: $0.centerX, sourceWidth: size.width, sourceHeight: size.height)
      } : nil
    } else { sinceWhole += 1 }
    let used = crop ?? PhotoCrop.whole(size.width & ~1, size.height & ~1)
    let analyzed = PhotoFraming.analyzedSize(used)
    guard let image = reader.render(input, crop: used, width: analyzed.width, height: analyzed.height),
      var found = try? reader.detect(image, crop: used, view: view) else { return nil }
    if peopleInView > 1 { found.people = max(found.people, peopleInView) }
    // Follow the person into the next frame, or look at the whole frame again once they are lost.
    crop = found.poses == 1 ? found.body(width: used.width, height: used.height).flatMap {
      PhotoFraming.crop(nose: CGPoint(x: $0.nose.x + Double(used.x), y: $0.nose.y + Double(used.y)), ankleY: $0.ankleY + Double(used.y),
        centerX: $0.centerX + Double(used.x), sourceWidth: size.width, sourceHeight: size.height)
    } : nil

    var capture = input.capture
    capture["widthPx"] = analyzed.width; capture["heightPx"] = analyzed.height
    capture["crop"] = ["x": used.x, "y": used.y, "width": used.width, "height": used.height,
      "sourceWidthPx": size.width, "sourceHeightPx": size.height]
    // Without lens data the optical centre is the middle of the camera frame, wherever the crop is.
    let whole = input.intrinsics ?? PhotoIntrinsics(fx: 1, fy: 1, cx: Double(size.width) / 2, cy: Double(size.height) / 2)
    let lens = whole.within(used, analyzedWidth: analyzed.width, analyzedHeight: analyzed.height)
    capture["opticalCenter"] = ["x": min(max(lens.cx / Double(analyzed.width), 0), 1), "y": min(max(lens.cy / Double(analyzed.height), 0), 1)]
    if input.intrinsics != nil { capture["intrinsics"] = ["fx": lens.fx, "fy": lens.fy, "cx": lens.cx, "cy": lens.cy] }
    var leased = PhotoLeasedFrame(view: view, image: image, capture: capture)
    #if targetEnvironment(simulator)
    leased.known = found
    #endif
    return (leased, PhotoObservation.payload(found, of: leased, stand: 1))
  }
}

enum PhotoObservation {
  /// The bridge form of one detection. A frame without exactly one person carries no landmarks at all.
  static func payload(_ found: PhotoDetection, of frame: PhotoLeasedFrame, stand: Int) -> [String: Any] {
    var capture = frame.capture
    capture["visionRevision"] = found.revision
    var result: [String: Any] = ["stand": stand, "personCount": found.people, "poseCount": found.poses, "capture": capture]
    guard found.people == 1, found.poses == 1 else { return result }
    result["personAligned"] = found.aligned
    result["confidence"] = found.confidence
    result["aspectRatio"] = Double(CVPixelBufferGetWidth(frame.image)) / Double(CVPixelBufferGetHeight(frame.image))
    result["joints"] = found.joints.mapValues { ["x": $0.x, "y": $0.y, "confidence": $0.confidence] }
    return result
  }
}
