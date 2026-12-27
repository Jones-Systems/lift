@preconcurrency import AVFoundation
import CoreMedia
import CoreVideo
import Foundation
import ImageIO
#if canImport(UIKit)
import PhotosUI
import UIKit
#else
import AppKit
#endif
import UniformTypeIdentifiers
import Vision

/// Ephemeral clip storage. Every clip lives in its own directory under the app's temporary folder, is never
/// uploaded or added to the photo library, and is deleted by `dispose`, on module teardown, or at the next launch.
final class MovementClipStore: @unchecked Sendable {
  struct Clip {
    let id: String
    let directory: URL
    let video: URL
    enum Origin {
      case imported
      case recording(PlateAnchor?)
    }
    var origin: Origin = .imported
    /// First and last accepted movie PTS. Only the live recorder supplies this evidence.
    var writtenTimes: ClosedRange<Double>?
    static let movieTick = 1.0 / 600

    // The camera view sends rounded coordinates to JS before the tap has a recording time.
    // Pair only that same tap with the frame that actually consumed it. Keep diameter consent from the request.
    func resolve(_ request: PlateAnchor?, trackStart: Double, duration: Double) -> PlateAnchor? {
      guard case let .recording(tap) = origin else { return request }
      guard let request, let tap, movementRound(tap.x, 4) == movementRound(request.x, 4),
        movementRound(tap.y, 4) == movementRound(request.y, 4) else { return nil }
      // The live writer records movie time. The reader reports times relative to this track.
      let time = tap.frameTimeSec - trackStart
      guard let writtenTimes, writtenTimes.contains(tap.frameTimeSec),
        trackStart.isFinite, trackStart >= 0, duration.isFinite, time >= 0, time < duration,
        trackStart <= writtenTimes.lowerBound + Self.movieTick,
        trackStart + duration + Self.movieTick >= writtenTimes.upperBound else { return nil }
      return PlateAnchor(x: tap.x, y: tap.y, diameterMm: request.diameterMm, frameTimeSec: time)
    }
  }

  // A session owns its movie until the screen discards it or review disposes the clip.
  private struct Recording {
    let clipId: String
    var result: [String: Any]?
  }
  private var recordings: [String: Recording] = [:]
  private let cleanupLock = NSLock()
  private var pendingDeletion: Set<URL> = []

  let root: URL
  private let lock = NSLock()
  private var clips: [String: Clip] = [:]
  private var closed = false

  init(root: URL = FileManager.default.temporaryDirectory.appendingPathComponent("FormMovementVision", isDirectory: true)) {
    self.root = root
    // Anything left from an earlier launch is unreachable from JavaScript, so it is removed rather than kept.
    try? FileManager.default.removeItem(at: root)
    try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
  }

  /// Creates an empty clip directory and returns its id and a destination for the video file.
  func makeClip(fileExtension: String) throws -> Clip {
    let id = UUID().uuidString.lowercased()
    let directory = root.appendingPathComponent(id, isDirectory: true)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    let ext = fileExtension.isEmpty ? "mov" : fileExtension.lowercased()
    return Clip(id: id, directory: directory, video: directory.appendingPathComponent("clip.\(ext)"))
  }

  /// Module teardown can race a writer or file provider finishing on a background queue.
  @discardableResult
  func register(_ clip: Clip) -> Bool {
    lock.lock()
    guard !closed else {
      lock.unlock()
      try? FileManager.default.removeItem(at: clip.directory)
      return false
    }
    clips[clip.id] = clip
    lock.unlock()
    return true
  }

  func clip(_ id: String) throws -> Clip {
    lock.lock(); defer { lock.unlock() }
    guard let clip = clips[id] else { throw MovementVisionFailure("clip_not_found", "The clip is not available.") }
    return clip
  }

  func beginRecording(_ sessionId: String, clipId: String) {
    lock.lock(); defer { lock.unlock() }
    recordings[sessionId] = Recording(clipId: clipId)
  }

  func wantsRecording(_ sessionId: String) -> Bool {
    lock.lock(); defer { lock.unlock() }
    return recordings[sessionId] != nil
  }

  func recordingResult(_ sessionId: String) -> [String: Any]? {
    lock.lock(); defer { lock.unlock() }
    return recordings[sessionId]?.result
  }

  /// Publish only if dismissal didn't win the race with registration.
  func finishRecording(_ sessionId: String, result: [String: Any]) -> Bool {
    lock.lock(); defer { lock.unlock() }
    guard let recording = recordings[sessionId], clips[recording.clipId] != nil else { return false }
    recordings[sessionId]?.result = result
    return true
  }

  func discardRecording(_ sessionId: String) {
    lock.lock()
    let recording = recordings.removeValue(forKey: sessionId)
    lock.unlock()
    if let recording { dispose(recording.clipId) } else { removeDirectory(nil) }
  }

  @discardableResult
  func dispose(_ id: String) -> Bool {
    lock.lock()
    let clip = clips.removeValue(forKey: id)
    recordings = recordings.filter { $0.value.clipId != id }
    lock.unlock()
    removeDirectory(clip?.directory)
    return clip != nil
  }

  func disposeAll() {
    lock.lock()
    closed = true
    let all = Array(clips.values)
    clips.removeAll()
    recordings.removeAll()
    lock.unlock()
    cleanUp(all.map(\.directory))
  }

  func removeDirectory(_ directory: URL?) {
    cleanUp(directory.map { [$0] } ?? [])
  }

  /// Retain only failed paths, never playable clips. Serialize retries independently of lookup.
  private func cleanUp(_ directories: [URL]) {
    cleanupLock.lock(); defer { cleanupLock.unlock() }
    pendingDeletion.formUnion(directories)
    for directory in pendingDeletion {
      do {
        try FileManager.default.removeItem(at: directory)
      } catch let error as CocoaError where error.code == .fileNoSuchFile {
        // Already gone.
      } catch {
        continue
      }
      pendingDeletion.remove(directory)
    }
  }

  /// Clip ids are lowercase UUIDs created here; anything else is refused before touching the file system.
  static func validId(_ value: String) -> Bool {
    value.count == 36 && UUID(uuidString: value) != nil && value == value.lowercased()
  }
}

/// Cancellation flag shared between the module and a running analysis.
final class MovementCancellation: @unchecked Sendable {
  private let lock = NSLock()
  private var cancelled = false

  var isCancelled: Bool {
    lock.lock(); defer { lock.unlock() }
    return cancelled
  }

  func cancel() {
    lock.lock(); cancelled = true; lock.unlock()
  }
}

/// Options for `analyzeClip`, validated before any file is opened.
struct ClipAnalysisOptions {
  static let maximumDurationSec = 180.0

  let kind: MovementExerciseKind
  let sampleFps: Double
  let anchor: PlateAnchor?
  let proportions: BodyProportionsHint?
  let includePoseFrames: Bool

  init(_ value: [String: Any]) throws {
    kind = try MovementArguments.exercise(value)
    sampleFps = try MovementArguments.optionalNumber(value, "sampleFps", in: 30...60) ?? 30
    if let raw = value["plateAnchor"], !(raw is NSNull) { anchor = try PlateAnchor(raw) } else { anchor = nil }
    proportions = try BodyProportionsHint(value["proportions"])
    includePoseFrames = try MovementArguments.optionalBool(value, "includePoseFrames") ?? true
  }
}

#if canImport(UIKit)
/// The system video picker. It runs out of process, so no photo-library permission is needed. The chosen
/// video is copied into the clip store and the picker's own file is left to the system to delete.
@MainActor
final class MovementVideoPicker: NSObject, PHPickerViewControllerDelegate {
  private let store: MovementClipStore
  private var pickerCompletion: ((Result<[String: Any], Error>) -> Void)?

  init(store: MovementClipStore) {
    self.store = store
  }

  func pickVideo(presenter: UIViewController?, completion: @escaping (Result<[String: Any], Error>) -> Void) {
    guard let presenter else {
      completion(.failure(MovementVisionFailure("no_presenter", "No screen is available to present the picker.")))
      return
    }
    guard pickerCompletion == nil else {
      completion(.failure(MovementVisionFailure("busy", "The video picker is already open.")))
      return
    }
    var configuration = PHPickerConfiguration()
    configuration.filter = .videos
    configuration.selectionLimit = 1
    configuration.preferredAssetRepresentationMode = .current
    let picker = PHPickerViewController(configuration: configuration)
    picker.delegate = self
    pickerCompletion = completion
    presenter.present(picker, animated: true)
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    guard let completion = pickerCompletion else { return }
    pickerCompletion = nil
    guard let provider = results.first?.itemProvider else {
      completion(.success(["status": "cancelled"]))
      return
    }
    let type = [UTType.movie, UTType.video, UTType.quickTimeMovie, UTType.mpeg4Movie]
      .first { provider.hasItemConformingToTypeIdentifier($0.identifier) }
    guard let type else {
      completion(.failure(MovementVisionFailure("unsupported_media", "The selection is not a video.")))
      return
    }
    store.receive(provider, type: type, completion: completion)
  }
}
#endif

extension MovementClipStore {
  /// The provider calls back on a background queue and deletes its file when the callback returns.
  func receive(_ provider: NSItemProvider, type: UTType,
    completion: @escaping (Result<[String: Any], Error>) -> Void) {
    provider.loadFileRepresentation(forTypeIdentifier: type.identifier) { [store = self] url, error in
      guard let url else {
        completion(.failure(MovementVisionFailure("load_failed", error?.localizedDescription ?? "The video could not be loaded.")))
        return
      }
      let clip: MovementClipStore.Clip
      do {
        clip = try store.makeClip(fileExtension: url.pathExtension)
        try FileManager.default.copyItem(at: url, to: clip.video)
        guard store.register(clip) else {
          completion(.success(["status": "cancelled"]))
          return
        }
      } catch {
        completion(.failure(MovementVisionFailure("copy_failed", "The video could not be copied for analysis.")))
        return
      }
      Task.detached {
        do {
          var info = try await ClipAnalysisEngine.describe(AVURLAsset(url: clip.video))
          info["status"] = "picked"
          info["clipId"] = clip.id
          info["uri"] = clip.video.absoluteString
          completion(.success(info))
        } catch {
          store.dispose(clip.id)
          completion(.failure(error))
        }
      }
    }
  }
}

/// Post-clip analysis: a preview frame for the plate tap, and a full Vision pass over the clip. Mutable state is
/// lock-protected or confined to `queue`; `emit` is set once by the module before any call.
final class ClipAnalysisEngine: @unchecked Sendable {
  let store: MovementClipStore
  init(store: MovementClipStore = MovementClipStore()) { self.store = store }
  /// Serial background queue for decoding and Vision; one clip is analyzed at a time.
  let queue = DispatchQueue(label: "form.movement-vision.clip", qos: .userInitiated)
  var emit: ((String, [String: Any]) -> Void)?

  private let cancellationLock = NSLock()
  private var cancellations: [String: MovementCancellation] = [:]

  /// Registers a clip that native code already wrote into the store (for example a live recording).
  func describeClip(_ clip: MovementClipStore.Clip) async throws -> [String: Any] {
    var info = try await Self.describe(AVURLAsset(url: clip.video))
    info["clipId"] = clip.id
    info["uri"] = clip.video.absoluteString
    return info
  }

  static func describe(_ asset: AVURLAsset) async throws -> [String: Any] {
    guard let track = try await asset.loadTracks(withMediaType: .video).first else {
      throw MovementVisionFailure("no_video_track", "The file has no video track.")
    }
    let (naturalSize, transform, fps) = try await track.load(.naturalSize, .preferredTransform, .nominalFrameRate)
    let duration = try await asset.load(.duration)
    let oriented = MovementOrientation.from(transform: transform)
    let upright = MovementOrientation.uprightSize(width: Int(naturalSize.width), height: Int(naturalSize.height),
      orientation: oriented.orientation)
    return ["durationSec": movementRound(duration.seconds.isFinite ? duration.seconds : 0),
            "width": Int(upright.width), "height": Int(upright.height),
            "nominalFps": movementRound(Double(fps), 2), "rotationDeg": oriented.rotationDeg]
  }

  // MARK: - Preview frame

  /// Writes one upright JPEG frame into the clip's directory for the plate tap. Disposed with the clip.
  func previewFrame(clipId: String, timeSec: Double) async throws -> [String: Any] {
    let clip = try store.clip(clipId)
    let asset = AVURLAsset(url: clip.video)
    let generator = AVAssetImageGenerator(asset: asset)
    generator.appliesPreferredTrackTransform = true
    generator.requestedTimeToleranceBefore = .zero
    generator.requestedTimeToleranceAfter = CMTime(value: 1, timescale: 30)
    generator.maximumSize = CGSize(width: 1280, height: 1280)
    let duration = try await asset.load(.duration).seconds
    let clamped = min(max(timeSec, 0), max(duration.isFinite ? duration : 0, 0))
    let (image, actual) = try await generator.image(at: CMTime(seconds: clamped, preferredTimescale: 600))
    #if canImport(UIKit)
    let jpeg = UIImage(cgImage: image).jpegData(compressionQuality: 0.8)
    #else
    let jpeg = NSBitmapImageRep(cgImage: image).representation(using: .jpeg, properties: [.compressionFactor: 0.8])
    #endif
    guard let data = jpeg else {
      throw MovementVisionFailure("preview_failed", "The preview frame could not be encoded.")
    }
    let file = clip.directory.appendingPathComponent("preview-\(Int((clamped * 1000).rounded())).jpg")
    try data.write(to: file, options: [.atomic, .completeFileProtection])
    return ["uri": file.absoluteString, "width": image.width, "height": image.height,
            "timeSec": movementRound(actual.seconds.isFinite ? actual.seconds : clamped, 4)]
  }

  // MARK: - Analysis

  func cancelAnalysis(clipId: String) -> Bool {
    cancellationLock.lock(); defer { cancellationLock.unlock() }
    guard let token = cancellations[clipId] else { return false }
    token.cancel()
    return true
  }

  func dispose(clipId: String) -> Bool {
    _ = cancelAnalysis(clipId: clipId)
    return store.dispose(clipId)
  }

  func disposeAll() {
    cancellationLock.lock()
    cancellations.values.forEach { $0.cancel() }
    cancellationLock.unlock()
    store.disposeAll()
  }

  private func beginAnalysis(_ clipId: String) throws -> MovementCancellation {
    cancellationLock.lock(); defer { cancellationLock.unlock() }
    guard cancellations[clipId] == nil else { throw MovementVisionFailure("busy", "This clip is already being analyzed.") }
    let token = MovementCancellation()
    cancellations[clipId] = token
    return token
  }

  private func endAnalysis(_ clipId: String) {
    cancellationLock.lock(); defer { cancellationLock.unlock() }
    cancellations[clipId] = nil
  }

  func analyze(clipId: String, options: ClipAnalysisOptions) async throws -> [String: Any] {
    let clip = try store.clip(clipId)
    let token = try beginAnalysis(clipId)
    defer { endAnalysis(clipId) }

    let asset = AVURLAsset(url: clip.video)
    guard let track = try await asset.loadTracks(withMediaType: .video).first else {
      throw MovementVisionFailure("no_video_track", "The file has no video track.")
    }
    let (transform, nominalFps, timeRange) = try await track.load(.preferredTransform, .nominalFrameRate, .timeRange)
    let duration = timeRange.duration.seconds
    guard duration.isFinite, duration > 0 else { throw MovementVisionFailure("invalid_clip", "The clip has no duration.") }
    guard duration <= ClipAnalysisOptions.maximumDurationSec else {
      throw MovementVisionFailure("clip_too_long", "Clips longer than 3 minutes are not analyzed.")
    }
    let orientation = MovementOrientation.from(transform: transform)

    return try await withCheckedThrowingContinuation { continuation in
      queue.async {
        do {
          let result = try self.run(asset: asset, track: track, clip: clip, options: options, token: token,
            orientation: orientation, startSec: timeRange.start.seconds, durationSec: duration, nominalFps: Double(nominalFps))
          continuation.resume(returning: result)
        } catch {
          continuation.resume(throwing: error)
        }
      }
    }
  }

  private func run(asset: AVAsset, track: AVAssetTrack, clip: MovementClipStore.Clip, options: ClipAnalysisOptions,
    token: MovementCancellation, orientation: (orientation: CGImagePropertyOrientation, rotationDeg: Int),
    startSec: Double, durationSec: Double, nominalFps: Double) throws -> [String: Any] {
    let clipId = clip.id
    let reader: AVAssetReader
    do { reader = try AVAssetReader(asset: asset) } catch {
      throw MovementVisionFailure("reader_failed", "The clip could not be opened.")
    }
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange,
    ])
    output.alwaysCopiesSampleData = false
    guard reader.canAdd(output) else { throw MovementVisionFailure("reader_failed", "The clip could not be decoded.") }
    reader.add(output)
    guard reader.startReading() else { throw MovementVisionFailure("reader_failed", "The clip could not be decoded.") }
    defer { if reader.status == .reading { reader.cancelReading() } }

    let detector = MovementPoseDetector()
    let anchor = clip.resolve(options.anchor, trackStart: startSec, duration: durationSec)
    let replayTime: Double?
    if case .recording = clip.origin { replayTime = anchor?.frameTimeSec } else { replayTime = nil }
    let tracker = anchor.map { PlateTracker(anchor: $0, trackingLevel: .accurate) }
    let interval = 1 / options.sampleFps
    // Keep a frame once a sampling interval has elapsed, with slack for timestamp jitter in variable-rate clips.
    let slack = nominalFps > 0 ? 0.25 / nominalFps : 0.004
    var lastKept = -Double.infinity
    var poses: [MovementPoseFrame] = []
    var bars: [BarTrackPoint] = []
    var uprightSize = CGSize.zero
    var lastProgress = Date.distantPast

    while let sample = output.copyNextSampleBuffer() {
      if token.isCancelled { throw MovementVisionFailure("cancelled", "The analysis was cancelled.") }
      let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds - (startSec.isFinite ? startSec : 0)
      // Preserve the recorded tap even between samples. Allow movie timestamp quantization, never
      // substitute the next available frame for a missing one.
      let tappedFrame = replayTime.map { abs(time - $0) <= MovementClipStore.Clip.movieTick } ?? false
      guard time.isFinite, tappedFrame || time - lastKept >= interval - slack,
        let pixels = CMSampleBufferGetImageBuffer(sample) else {
        continue
      }
      lastKept = time
      autoreleasepool {
        if uprightSize == .zero {
          uprightSize = MovementOrientation.uprightSize(width: CVPixelBufferGetWidth(pixels),
            height: CVPixelBufferGetHeight(pixels), orientation: orientation.orientation)
        }
        poses.append(detector.detect(pixels, orientation: orientation.orientation, timestampSec: time))
        if let tracker, let anchor {
          if !tracker.started {
            if tappedFrame || (replayTime == nil && time + interval / 2 >= anchor.frameTimeSec) {
              bars.append(tracker.start(pixels, orientation: orientation.orientation, timestampSec: time))
            } else {
              bars.append(.occluded(time))
            }
          } else {
            bars.append(tracker.track(pixels, orientation: orientation.orientation, timestampSec: time))
          }
        }
      }
      let now = Date()
      if now.timeIntervalSince(lastProgress) >= 0.25 {
        lastProgress = now
        emit?("onAnalysisProgress", ["clipId": clipId, "progress": movementRound(min(time / durationSec, 0.99)),
                                     "framesAnalyzed": poses.count])
      }
    }
    tracker?.finish()
    if token.isCancelled { throw MovementVisionFailure("cancelled", "The analysis was cancelled.") }
    if reader.status == .failed { throw MovementVisionFailure("reader_failed", "The clip could not be decoded completely.") }

    // Second pass: evaluate with short occlusions filled so the rep timing uses the smoothest honest path.
    let barPath = replayTime != nil && tracker?.started != true ? [] : PlateTracker.fillingShortGaps(bars)
    let calibration = tracker?.calibration ?? .none
    // The load signal never mixes sources: it follows the plate only when the plate was positioned for most of
    // the clip, otherwise it follows the joints for the whole clip and the bar path is reported alone.
    let positioned = barPath.filter { $0.location != nil }.count
    let followBar = tracker?.started == true && barPath.count == poses.count && positioned * 2 >= barPath.count
    let kinematics = LiveKinematicsEngine(kind: options.kind, proportions: options.proportions, calibration: calibration)
    for (index, pose) in poses.enumerated() {
      kinematics.evaluate(pose, bar: followBar ? barPath[index] : nil, uprightSize: uprightSize)
    }
    emit?("onAnalysisProgress", ["clipId": clipId, "progress": 1, "framesAnalyzed": poses.count])

    var result: [String: Any] = [
      "clipId": clipId,
      "exerciseKind": options.kind.rawValue,
      "durationSec": movementRound(durationSec),
      "sampleFps": options.sampleFps,
      "framesAnalyzed": poses.count,
      "frameWidth": Int(uprightSize.width),
      "frameHeight": Int(uprightSize.height),
      "rotationDeg": orientation.rotationDeg,
      "visionRevision": detector.revision,
      "calibration": calibration.dictionary,
      "barPath": barPath.map(\.dictionary),
      "loadSignal": followBar ? "bar" : "joints",
      "summary": kinematics.finalSummary(),
    ]
    result["poseFrames"] = options.includePoseFrames ? poses.map(\.dictionary) : NSNull()
    return result
  }
}
