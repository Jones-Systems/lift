@preconcurrency import AVFoundation
import CoreMedia
import CoreVideo
import Foundation
import ImageIO
import QuartzCore
import UIKit
import Vision

/// The on-screen surface for a live session: the camera preview plus the native HUD. Called on the main queue.
protocol LiveMovementSurface: AnyObject {
  func attach(_ session: AVCaptureSession)
  func render(_ overlay: MovementOverlay, uprightSize: CGSize, interval: Double)
  func resetHUD()
}

/// Validated `startLiveSession` options.
struct LiveSessionOptions {
  let kind: MovementExerciseKind
  let proportions: BodyProportionsHint?
  let anchor: PlateAnchor?
  let record: Bool
  /// Telemetry events per second sent to JavaScript (frames are never sent).
  let summaryHz: Double

  init(_ value: [String: Any]) throws {
    kind = try MovementArguments.exercise(value)
    proportions = try BodyProportionsHint(value["proportions"])
    if let raw = value["plateAnchor"], !(raw is NSNull) { anchor = try PlateAnchor(raw) } else { anchor = nil }
    record = try MovementArguments.optionalBool(value, "record") ?? false
    summaryHz = try MovementArguments.optionalNumber(value, "summaryHz", in: 1...10) ?? 5
  }
}

/// Frame-rate governor driven by `ProcessInfo.thermalState`: analysis slows as the device heats, the camera and
/// preview keep running at full rate.
enum LiveFrameGovernor {
  static func targetFps(_ state: ProcessInfo.ThermalState) -> Double {
    switch state {
    case .nominal: return 30
    case .fair: return 20
    case .serious: return 15
    case .critical: return 12
    @unknown default: return 15
    }
  }

  static func name(_ state: ProcessInfo.ThermalState) -> String {
    switch state {
    case .nominal: return "nominal"
    case .fair: return "fair"
    case .serious: return "serious"
    case .critical: return "critical"
    @unknown default: return "unknown"
    }
  }

  /// Lighter tracking once the device is hot.
  static func trackingLevel(_ state: ProcessInfo.ThermalState) -> VNRequestTrackingLevel {
    state == .serious || state == .critical ? .fast : .accurate
  }
}

/// Optional local recording of the full-rate camera stream. Lives only in the ephemeral clip store.
/// Confined to the capture queue until `finish`, after which only the writer's completion touches it.
final class LiveClipRecorder: @unchecked Sendable {
  static let maximumDurationSec = ClipAnalysisOptions.maximumDurationSec

  let clip: MovementClipStore.Clip
  private var writer: AVAssetWriter?
  private var input: AVAssetWriterInput?
  private var firstTime: CMTime?
  private(set) var truncated = false

  init(clip: MovementClipStore.Clip) {
    self.clip = clip
  }

  /// Appends one camera frame. Called on the capture queue only.
  func append(_ sample: CMSampleBuffer) {
    let time = CMSampleBufferGetPresentationTimeStamp(sample)
    if writer == nil {
      guard let pixels = CMSampleBufferGetImageBuffer(sample), let created = try? AVAssetWriter(url: clip.video, fileType: .mov)
      else { return }
      let settings: [String: Any] = [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: CVPixelBufferGetWidth(pixels),
        AVVideoHeightKey: CVPixelBufferGetHeight(pixels),
      ]
      let videoInput = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
      videoInput.expectsMediaDataInRealTime = true
      // Back-camera buffers are landscape; the transform plays them back upright in portrait.
      videoInput.transform = CGAffineTransform(rotationAngle: .pi / 2)
      guard created.canAdd(videoInput) else { return }
      created.add(videoInput)
      guard created.startWriting() else { return }
      created.startSession(atSourceTime: time)
      writer = created
      input = videoInput
      firstTime = time
    }
    guard let input, let firstTime, !truncated else { return }
    if (time - firstTime).seconds > Self.maximumDurationSec {
      truncated = true
      return
    }
    if input.isReadyForMoreMediaData { input.append(sample) }
  }

  /// Finishes the file. Completion is true only when a playable file was written.
  func finish(_ completion: @escaping (Bool) -> Void) {
    guard let writer, let input, writer.status == .writing else {
      completion(false)
      return
    }
    input.markAsFinished()
    writer.finishWriting { [self] in completion(self.writer?.status == .completed) }
  }
}

/// Live camera tracking. Capture runs on `captureQueue`; Vision, plate tracking and kinematics run on
/// `analysisQueue` with at most one frame in flight, so analysis drops frames instead of stalling the camera,
/// the preview or the recording. Only compact JSON telemetry reaches JavaScript.
final class LiveMovementEngine: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, @unchecked Sendable {
  static let shared = LiveMovementEngine()

  #if targetEnvironment(simulator)
  static let isSimulator = true
  #else
  static let isSimulator = false
  #endif

  /// Back-camera sensor buffers are landscape; in the portrait app the upright frame is rotated clockwise.
  static let orientation = CGImagePropertyOrientation.right

  let captureSession = AVCaptureSession()
  private let sessionQueue = DispatchQueue(label: "form.movement-vision.live.session")
  private let captureQueue = DispatchQueue(label: "form.movement-vision.live.capture", qos: .userInitiated)
  private let analysisQueue = DispatchQueue(label: "form.movement-vision.live.analysis", qos: .userInitiated)

  /// Set once by the module before use.
  var emit: ((String, [String: Any]) -> Void)?
  var clipStore: MovementClipStore?

  private let lock = NSLock()
  private var active: ActiveSession?
  private var configured = false
  private var analysisBusy = false
  private var observers: [NSObjectProtocol] = []

  /// Main-queue only.
  weak var surface: LiveMovementSurface? {
    didSet { surface?.attach(captureSession) }
  }

  /// Per-session state. `kinematics`, `tracker` and the throttles are confined to the analysis queue;
  /// `recorder` to the capture queue.
  private final class ActiveSession {
    let id: String
    let options: LiveSessionOptions
    let detector = MovementPoseDetector()
    let kinematics: LiveKinematicsEngine
    var tracker: PlateTracker?
    var pendingAnchor: PlateAnchor?
    var clearAnchor = false
    var recorder: LiveClipRecorder?
    var lastProcessed = -Double.infinity
    var lastSummary = -Double.infinity
    var firstTimestamp: Double?
    var processedTimes: [Double] = []

    init(id: String, options: LiveSessionOptions, recorder: LiveClipRecorder?) {
      self.id = id
      self.options = options
      kinematics = LiveKinematicsEngine(kind: options.kind, proportions: options.proportions)
      pendingAnchor = options.anchor
      self.recorder = recorder
    }
  }

  // MARK: - Capabilities and permission

  static func cameraPermission() -> String {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized: return "granted"
    case .denied: return "denied"
    case .restricted: return "restricted"
    case .notDetermined: return "undetermined"
    @unknown default: return "denied"
    }
  }

  static func hasUsageDescription() -> Bool {
    guard let text = Bundle.main.object(forInfoDictionaryKey: "NSCameraUsageDescription") as? String else { return false }
    return !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }

  static func backCamera() -> AVCaptureDevice? {
    AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
  }

  /// Live tracking needs a physical back camera and a usage description; the Simulator has neither.
  static func liveAvailability() -> (available: Bool, reason: String) {
    if isSimulator { return (false, "simulator") }
    if !hasUsageDescription() { return (false, "usage_description_missing") }
    if backCamera() == nil { return (false, "camera_unavailable") }
    return (true, "available")
  }

  /// Prompts only on an explicit call, never implicitly from start.
  static func requestCameraPermission(_ completion: @escaping (String) -> Void) {
    guard !isSimulator, hasUsageDescription() else {
      completion(cameraPermission())
      return
    }
    AVCaptureDevice.requestAccess(for: .video) { _ in completion(cameraPermission()) }
  }

  // MARK: - Session lifecycle

  var activeSessionId: String? {
    lock.lock(); defer { lock.unlock() }
    return active?.id
  }

  func start(_ options: LiveSessionOptions, completion: @escaping (Result<[String: Any], Error>) -> Void) {
    let availability = Self.liveAvailability()
    guard availability.available else {
      completion(.failure(MovementVisionFailure(availability.reason == "simulator" ? "unsupported_on_simulator" : availability.reason,
        "Live camera tracking is unavailable on this device.")))
      return
    }
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else {
      completion(.failure(MovementVisionFailure("camera_permission_required", "Camera access has not been granted.")))
      return
    }
    sessionQueue.async {
      do {
        try self.configureIfNeeded()
        var recorder: LiveClipRecorder?
        if options.record, let store = self.clipStore {
          recorder = LiveClipRecorder(clip: try store.makeClip(fileExtension: "mov"))
        }
        let session = ActiveSession(id: UUID().uuidString.lowercased(), options: options, recorder: recorder)
        self.lock.lock()
        if self.active != nil {
          self.lock.unlock()
          if let clip = recorder?.clip { try? FileManager.default.removeItem(at: clip.directory) }
          throw MovementVisionFailure("busy", "A live session is already running.")
        }
        self.active = session
        self.analysisBusy = false
        self.lock.unlock()
        DispatchQueue.main.async { self.surface?.resetHUD() }
        if !self.captureSession.isRunning { self.captureSession.startRunning() }
        completion(.success(["sessionId": session.id, "recording": recorder != nil,
                             "thermalState": LiveFrameGovernor.name(ProcessInfo.processInfo.thermalState)]))
      } catch {
        completion(.failure(error))
      }
    }
  }

  /// Stops capture and returns the final summary. `sessionId` nil stops whatever is running.
  func stop(sessionId: String?, reason: String, completion: @escaping (Result<[String: Any], Error>) -> Void) {
    sessionQueue.async {
      self.lock.lock()
      guard let session = self.active, sessionId == nil || sessionId == session.id else {
        self.lock.unlock()
        completion(.failure(MovementVisionFailure("session_not_found", "No matching live session is running.")))
        return
      }
      self.active = nil
      self.lock.unlock()
      if self.captureSession.isRunning { self.captureSession.stopRunning() }
      // Drain queued capture and analysis work so the summary includes every accepted frame.
      self.captureQueue.sync {}
      self.analysisQueue.sync {}
      let summary = self.analysisQueue.sync { session.kinematics.finalSummary() }
      DispatchQueue.main.async { self.surface?.resetHUD() }
      self.finishRecording(session) { recording in
        var payload: [String: Any] = ["sessionId": session.id, "reason": reason, "summary": summary]
        payload["recordedClip"] = recording ?? NSNull()
        self.emit?("onLiveSessionFinished", payload)
        completion(.success(payload))
      }
    }
  }

  private func finishRecording(_ session: ActiveSession, completion: @escaping ([String: Any]?) -> Void) {
    guard let recorder = session.recorder, let store = clipStore else {
      completion(nil)
      return
    }
    recorder.finish { written in
      guard written else {
        try? FileManager.default.removeItem(at: recorder.clip.directory)
        completion(nil)
        return
      }
      store.register(recorder.clip)
      completion(["clipId": recorder.clip.id, "uri": recorder.clip.video.absoluteString, "truncated": recorder.truncated])
    }
  }

  /// Anchors (or re-anchors) the plate. Applied to the next analyzed frame.
  func setPlateAnchor(sessionId: String?, _ anchor: PlateAnchor?) throws {
    lock.lock()
    let session = active
    lock.unlock()
    guard let session, sessionId == nil || sessionId == session.id else {
      throw MovementVisionFailure("session_not_found", "No matching live session is running.")
    }
    analysisQueue.async {
      session.pendingAnchor = anchor
      session.clearAnchor = anchor == nil
    }
  }

  private func configureIfNeeded() throws {
    guard !configured else { return }
    guard let device = Self.backCamera(), let input = try? AVCaptureDeviceInput(device: device) else {
      throw MovementVisionFailure("camera_unavailable", "The back camera is unavailable.")
    }
    captureSession.beginConfiguration()
    defer { captureSession.commitConfiguration() }
    captureSession.sessionPreset = captureSession.canSetSessionPreset(.hd1280x720) ? .hd1280x720 : .high
    guard captureSession.canAddInput(input) else {
      throw MovementVisionFailure("camera_unavailable", "The camera input could not be added.")
    }
    captureSession.addInput(input)
    let output = AVCaptureVideoDataOutput()
    output.alwaysDiscardsLateVideoFrames = true
    output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
    output.setSampleBufferDelegate(self, queue: captureQueue)
    guard captureSession.canAddOutput(output) else {
      throw MovementVisionFailure("camera_unavailable", "The camera output could not be added.")
    }
    captureSession.addOutput(output)
    // 30 fps capture when the active format supports it; analysis rate is governed separately.
    if (try? device.lockForConfiguration()) != nil {
      let supports30 = device.activeFormat.videoSupportedFrameRateRanges.contains { $0.minFrameRate <= 30 && $0.maxFrameRate >= 30 }
      if supports30 {
        device.activeVideoMinFrameDuration = CMTime(value: 1, timescale: 30)
        device.activeVideoMaxFrameDuration = CMTime(value: 1, timescale: 30)
      }
      device.unlockForConfiguration()
    }
    observeInterruptions()
    configured = true
  }

  private func observeInterruptions() {
    let center = NotificationCenter.default
    observers.append(center.addObserver(forName: AVCaptureSession.runtimeErrorNotification, object: captureSession,
      queue: nil) { [weak self] _ in self?.stopIfActive(reason: "runtime_error") })
    observers.append(center.addObserver(forName: AVCaptureSession.wasInterruptedNotification, object: captureSession,
      queue: nil) { [weak self] _ in self?.stopIfActive(reason: "interrupted") })
  }

  /// Ends any running session (backgrounding, interruption, teardown) and reports it through the finished event.
  func stopIfActive(reason: String) {
    guard activeSessionId != nil else { return }
    stop(sessionId: nil, reason: reason) { _ in }
  }

  // MARK: - Frames

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    lock.lock()
    let session = active
    let busy = analysisBusy
    lock.unlock()
    guard let session else { return }
    session.recorder?.append(sampleBuffer)

    let time = CMSampleBufferGetPresentationTimeStamp(sampleBuffer).seconds
    let thermal = ProcessInfo.processInfo.thermalState
    let interval = 1 / LiveFrameGovernor.targetFps(thermal)
    guard !busy, time.isFinite, let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    lock.lock()
    // Accept at the governed rate with a little slack for capture timestamp jitter.
    let due = time - session.lastProcessed >= interval * 0.9
    if due {
      analysisBusy = true
      session.lastProcessed = time
    }
    lock.unlock()
    guard due else { return }
    analysisQueue.async {
      defer {
        self.lock.lock(); self.analysisBusy = false; self.lock.unlock()
      }
      self.analyze(pixels, time: time, thermal: thermal, interval: interval, session: session)
    }
  }

  private func analyze(_ pixels: CVPixelBuffer, time: Double, thermal: ProcessInfo.ThermalState, interval: Double,
    session: ActiveSession) {
    if session.firstTimestamp == nil { session.firstTimestamp = time }
    let t = time - (session.firstTimestamp ?? time)
    let orientation = Self.orientation
    let uprightSize = MovementOrientation.uprightSize(width: CVPixelBufferGetWidth(pixels),
      height: CVPixelBufferGetHeight(pixels), orientation: orientation)
    let pose = session.detector.detect(pixels, orientation: orientation, timestampSec: t)

    var bar: BarTrackPoint?
    if session.clearAnchor {
      session.clearAnchor = false
      session.tracker?.finish()
      session.tracker = nil
      session.kinematics.updateCalibration(.none)
      session.kinematics.resetLoadSignal()
    }
    if let anchor = session.pendingAnchor {
      session.pendingAnchor = nil
      session.tracker?.finish()
      let tracker = PlateTracker(anchor: anchor, trackingLevel: LiveFrameGovernor.trackingLevel(thermal))
      bar = tracker.start(pixels, orientation: orientation, timestampSec: t)
      session.tracker = tracker
      session.kinematics.updateCalibration(tracker.calibration)
      session.kinematics.resetLoadSignal()
      emit?("onLivePlateAnchored", ["sessionId": session.id, "calibration": tracker.calibration.dictionary])
    } else if let tracker = session.tracker {
      tracker.trackingLevel = LiveFrameGovernor.trackingLevel(thermal)
      bar = tracker.track(pixels, orientation: orientation, timestampSec: t)
    }

    let sessionId = session.id
    let evaluated = session.kinematics.evaluate(pose, bar: bar, uprightSize: uprightSize) { [weak self] rep in
      var payload = rep.dictionary
      payload["sessionId"] = sessionId
      self?.emit?("onLiveRepCompleted", payload)
    }
    let overlay = evaluated.overlay
    DispatchQueue.main.async { [weak self] in
      self?.surface?.render(overlay, uprightSize: uprightSize, interval: interval)
    }

    session.processedTimes.append(t)
    if session.processedTimes.count > 30 { session.processedTimes.removeFirst(session.processedTimes.count - 30) }
    guard t - session.lastSummary >= 1 / session.options.summaryHz else { return }
    session.lastSummary = t
    var payload = evaluated.summary.dictionary
    payload["sessionId"] = sessionId
    payload["thermalState"] = LiveFrameGovernor.name(thermal)
    payload["targetFps"] = LiveFrameGovernor.targetFps(thermal)
    if let first = session.processedTimes.first, let last = session.processedTimes.last, last > first {
      payload["processingFps"] = movementRound(Double(session.processedTimes.count - 1) / (last - first), 1)
    } else {
      payload["processingFps"] = NSNull()
    }
    payload["calibrated"] = session.tracker?.calibration.calibrated ?? false
    emit?("onLiveFrameSummary", payload)
  }
}
