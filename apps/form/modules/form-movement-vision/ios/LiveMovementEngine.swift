@preconcurrency import AVFoundation
import CoreMedia
import CoreVideo
import Foundation
import ImageIO
import QuartzCore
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
  private static let limit = CMTime(seconds: maximumDurationSec, preferredTimescale: 600)
  private static let tick = CMTime(value: 1, timescale: limit.timescale)

  // The shared engine can be rebound to a new module while the old recording finishes.
  let store: MovementClipStore
  let clip: MovementClipStore.Clip
  private var writer: AVAssetWriter?
  private var input: AVAssetWriterInput?
  private var firstTime: CMTime?
  private var writtenTimes: ClosedRange<Double>?
  private var sessionEnd: CMTime?
  private(set) var truncated = false

  init(store: MovementClipStore) throws {
    self.store = store
    clip = try store.makeClip(fileExtension: "mov")
  }

  /// A QuickTime session starts at movie time zero, even when the first input is not ready.
  func startSession(with sample: CMSampleBuffer) {
    let time = CMSampleBufferGetPresentationTimeStamp(sample)
    guard writer == nil, time.seconds.isFinite else { return }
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

  /// The tap belongs to the written sample's movie PTS, including any empty opening edit.
  func append(_ sample: CMSampleBuffer) -> Double? {
    if writer == nil { startSession(with: sample) }
    guard let input, let firstTime, !truncated else { return nil }
    let elapsed = CMSampleBufferGetPresentationTimeStamp(sample) - firstTime
    guard elapsed.isNumeric, elapsed.seconds >= (writtenTimes?.upperBound ?? 0) else { return nil }
    let duration = CMSampleBufferGetDuration(sample)
    let hasDuration = duration.isNumeric && duration > .zero
    let limit = Self.limit
    guard elapsed < limit, !hasDuration || elapsed + duration <= limit else {
      truncated = true
      return nil
    }
    guard input.isReadyForMoreMediaData, input.append(sample) else { return nil }
    // QuickTime can round the last PTS and its duration up independently. Within one movie
    // tick of the cap, set a single end on the movie clock. Never extend a short recording.
    let end = hasDuration ? elapsed + duration : min(elapsed + CMTime(value: 1, timescale: 30), limit)
    if end >= limit - Self.tick {
      sessionEnd = firstTime + end.convertScale(limit.timescale, method: .roundTowardZero)
    } else {
      sessionEnd = hasDuration ? nil : firstTime + end
    }
    writtenTimes = (writtenTimes?.lowerBound ?? elapsed.seconds)...elapsed.seconds
    return elapsed.seconds
  }

  func recordedClip(tap: PlateAnchor?) -> MovementClipStore.Clip {
    var saved = clip
    saved.origin = .recording(tap)
    saved.writtenTimes = writtenTimes
    return saved
  }

  /// Report writer completion. The reader validates the movie when it opens it.
  func finish(_ completion: @escaping (Bool) -> Void) {
    guard let writer, let input, writer.status == .writing else {
      completion(false)
      return
    }
    if let sessionEnd { writer.endSession(atSourceTime: sessionEnd) }
    input.markAsFinished()
    writer.finishWriting { [self] in completion(self.writer?.status == .completed) }
  }
}

/// One pending tap at a time. A clear or replacement immediately invalidates the old replay tap.
struct LivePlateTap {
  private var pending: PlateAnchor?
  private(set) var recorded: PlateAnchor?

  mutating func set(_ anchor: PlateAnchor?) {
    pending = anchor
    recorded = nil
  }

  mutating func take(recordedTime: Double?) -> PlateAnchor? {
    guard let anchor = pending else { return nil }
    pending = nil
    if let recordedTime, recordedTime.isFinite, recordedTime >= 0 {
      recorded = PlateAnchor(x: anchor.x, y: anchor.y, diameterMm: anchor.diameterMm, frameTimeSec: recordedTime)
    }
    return anchor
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

  private let lock = NSLock()
  // The engine is shared across module reloads. A store belongs to exactly one module.
  private var clipStore: MovementClipStore?
  private var generation: UUID?
  // Only sessionQueue touches the waiters, including when a writer finishes on another queue.
  private var stopping: [String: [(Result<[String: Any], Error>) -> Void]] = [:]
  private var active: ActiveSession?
  private var preview: PreviewSession?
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
    var emit: ((String, [String: Any]) -> Void)?
    let detector = MovementPoseDetector()
    let kinematics: LiveKinematicsEngine
    var tracker: PlateTracker?
    var tap = LivePlateTap()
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
      tap.set(options.anchor)
      self.recorder = recorder
      if let recorder { recorder.store.beginRecording(id, clipId: recorder.clip.id) }
    }
  }

  /// State is protected by the engine lock. Only the analysis queue uses the detector.
  private final class PreviewSession {
    let id: String
    let emit: (String, [String: Any]) -> Void
    let detector = MovementPoseDetector()
    let wakeTimer: DispatchSourceTimer
    var firstTimestamp: Double?
    var lastClock = -Double.infinity
    var clockFailed = false
    var lastSample: Double?
    var sequence = 0
    var mailbox = PosePreviewMailbox<[String: Any]>()

    init(id: String, emit: @escaping (String, [String: Any]) -> Void, queue: DispatchQueue) {
      self.id = id
      self.emit = emit
      wakeTimer = DispatchSource.makeTimerSource(queue: queue)
    }

    func scheduleWake(now: Double) {
      if let next = mailbox.nextActionAt {
        wakeTimer.schedule(deadline: .now() + max(0, next - now))
      }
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

  func bind(_ store: MovementClipStore) {
    lock.lock(); defer { lock.unlock() }
    if clipStore !== store { invalidateLocked(reason: "destroyed") }
    clipStore = store
    generation = UUID()
  }

  func foreground(_ store: MovementClipStore) {
    lock.lock(); defer { lock.unlock() }
    if clipStore === store && generation == nil { generation = UUID() }
  }

  func stopIfActive(owner: MovementClipStore, reason: String) {
    lock.lock(); defer { lock.unlock() }
    guard clipStore === owner else { return }
    invalidateLocked(reason: reason)
    if reason == "destroyed" { clipStore = nil }
  }

  /// Prevent pending starts immediately. Enqueue stops for the exact sessions that won activation.
  private func invalidateLocked(reason: String) {
    generation = nil
    if let preview { stopPosePreview(sessionId: preview.id, reason: reason) }
    if let active { stop(sessionId: active.id, reason: reason) { _ in } }
  }

  private func currentGeneration(_ owner: MovementClipStore) -> UUID? {
    lock.lock(); defer { lock.unlock() }
    return clipStore === owner ? generation : nil
  }

  private static var ended: MovementVisionFailure {
    MovementVisionFailure("session_ended", "The camera session has ended.")
  }

  func start(_ options: LiveSessionOptions, owner: MovementClipStore, emit: @escaping (String, [String: Any]) -> Void,
    completion: @escaping (Result<[String: Any], Error>) -> Void) {
    guard let ticket = currentGeneration(owner) else { completion(.failure(Self.ended)); return }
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
        guard self.currentGeneration(owner) == ticket else { throw Self.ended }
        self.endPreview(reason: "live_started")
        try self.configureIfNeeded()
      } catch let failure {
        completion(.failure(failure))
        return
      }
      // Check again after configuration. A close either cancels the start or sees the active ID.
      let activation = Result {
        self.lock.lock(); defer { self.lock.unlock() }
        guard self.generation == ticket, self.clipStore === owner else { throw Self.ended }
        guard self.active == nil else { throw MovementVisionFailure("busy", "A live session is already running.") }
        var recorder: LiveClipRecorder?
        if options.record, let store = self.clipStore {
          recorder = try LiveClipRecorder(store: store)
        }
        let session = ActiveSession(id: UUID().uuidString.lowercased(), options: options, recorder: recorder)
        session.emit = emit
        self.active = session
        self.analysisBusy = false
        return session
      }
      switch activation {
      case .failure(let error):
        completion(.failure(error))
      case .success(let session):
        DispatchQueue.main.async { self.surface?.resetHUD() }
        if !self.captureSession.isRunning { self.captureSession.startRunning() }
        completion(.success(["sessionId": session.id, "recording": session.recorder != nil,
                             "thermalState": LiveFrameGovernor.name(ProcessInfo.processInfo.thermalState)]))
      }
    }
  }

  func startPosePreview(sessionId: String, owner: MovementClipStore, emit: @escaping (String, [String: Any]) -> Void,
    completion: @escaping (Result<[String: Any], Error>) -> Void) {
    guard let ticket = currentGeneration(owner) else { completion(.failure(Self.ended)); return }
    sessionQueue.async {
      do {
        let availability = Self.liveAvailability()
        guard availability.available else {
          throw MovementVisionFailure(availability.reason == "simulator" ? "unsupported_on_simulator" : availability.reason,
            "Camera pose preview is unavailable on this device.")
        }
        guard Self.cameraPermission() == "granted" else {
          throw MovementVisionFailure("camera_permission_required", "Camera access has not been granted.")
        }
        self.lock.lock()
        let busy = self.preview != nil || self.active != nil
        self.lock.unlock()
        guard !busy else { throw MovementVisionFailure("busy", "The movement camera is already in use.") }
        try self.configureIfNeeded()
        self.lock.lock()
        guard self.generation == ticket else { self.lock.unlock(); throw Self.ended }
        let session = PreviewSession(id: sessionId, emit: emit, queue: self.sessionQueue)
        self.preview = session
        self.lock.unlock()
        session.wakeTimer.setEventHandler { [weak self, weak session] in
          guard let self, let session else { return }
          self.wakePreview(session)
        }
        session.wakeTimer.resume()
        self.captureSession.startRunning()
        guard self.captureSession.isRunning else {
          self.endPreview(sessionId: sessionId, reason: "runtime_error")
          throw MovementVisionFailure("camera_unavailable", "The preview camera could not start.")
        }
        completion(.success(["sessionId": sessionId]))
      } catch {
        completion(.failure(error))
      }
    }
  }

  func stopPosePreview(sessionId: String, reason: String = "stopped", completion: (() -> Void)? = nil) {
    sessionQueue.async {
      self.endPreview(sessionId: sessionId, reason: reason)
      completion?()
    }
  }

  func takePosePreview(sessionId: String) -> [String: Any]? {
    lock.lock(); defer { lock.unlock() }
    guard let session = preview, session.id == sessionId, !session.clockFailed,
      let latest = session.mailbox.take(now: CACurrentMediaTime()) else { return nil }
    return ["event": latest.sample, "ageSec": latest.ageSec]
  }

  /// Session-queue only. Drain the old pipeline before assigning the camera to a real set.
  private func endPreview(sessionId: String? = nil, reason: String) {
    lock.lock()
    guard let session = preview, sessionId == nil || sessionId == session.id else {
      lock.unlock()
      return
    }
    preview = nil
    session.mailbox = PosePreviewMailbox()
    lock.unlock()
    session.wakeTimer.cancel()
    if captureSession.isRunning { captureSession.stopRunning() }
    captureQueue.sync {}
    analysisQueue.sync {}
    session.emit("onPosePreviewEnded", ["sessionId": session.id, "reason": reason])
  }

  /// Session-queue only. The one-shot timer also expires an unread sample if capture stalls.
  private func wakePreview(_ session: PreviewSession) {
    lock.lock()
    guard preview === session, !session.clockFailed else { lock.unlock(); return }
    let now = CACurrentMediaTime()
    let wake = session.mailbox.wake(now: now)
    session.scheduleWake(now: now)
    lock.unlock()
    if wake { session.emit("onPreviewPose", ["sessionId": session.id]) }
  }

  /// An interruption, backgrounding and the screen can all stop the same capture.
  func stop(sessionId: String, reason: String, completion: @escaping (Result<[String: Any], Error>) -> Void) {
    sessionQueue.async {
      if self.stopping[sessionId] != nil {
        self.stopping[sessionId]?.append(completion)
        return
      }
      self.lock.lock()
      let store = self.clipStore
      self.lock.unlock()
      if let result = store?.recordingResult(sessionId) {
        completion(.success(result))
        return
      }
      self.lock.lock()
      guard let session = self.active, session.id == sessionId else {
        self.lock.unlock()
        completion(.failure(MovementVisionFailure("session_not_found", "No matching live session is running.")))
        return
      }
      self.stopping[sessionId] = [completion]
      self.active = nil
      self.lock.unlock()
      if self.captureSession.isRunning { self.captureSession.stopRunning() }
      // Drain queued capture and analysis work so the summary includes every accepted frame.
      self.captureQueue.sync {}
      self.analysisQueue.sync {}
      let summary = self.analysisQueue.sync { session.kinematics.finalSummary() }
      DispatchQueue.main.async { self.surface?.resetHUD() }
      self.finishRecording(session) { recording in
        self.sessionQueue.async {
          var payload: [String: Any] = ["sessionId": session.id, "reason": reason, "summary": summary]
          payload["recordedClip"] = recording ?? NSNull()
          if let recorder = session.recorder {
            if recording == nil {
              recorder.store.discardRecording(sessionId)
            } else if !recorder.store.finishRecording(sessionId, result: payload) {
              recorder.store.dispose(recorder.clip.id)
              payload["recordedClip"] = NSNull()
            }
          }
          let waiters = self.stopping.removeValue(forKey: sessionId) ?? []
          session.emit?("onLiveSessionFinished", payload)
          for resolve in waiters { resolve(.success(payload)) }
        }
      }
    }
  }

  private func finishRecording(_ session: ActiveSession, completion: @escaping ([String: Any]?) -> Void) {
    guard let recorder = session.recorder else {
      completion(nil)
      return
    }
    let store = recorder.store
    recorder.finish { written in
      guard written, store.wantsRecording(session.id) else {
        store.removeDirectory(recorder.clip.directory)
        completion(nil)
        return
      }
      guard recorder.store.register(recorder.recordedClip(tap: session.tap.recorded)) else {
        completion(nil)
        return
      }
      completion(["clipId": recorder.clip.id, "uri": recorder.clip.video.absoluteString, "truncated": recorder.truncated])
    }
  }

  /// Anchors (or re-anchors) the plate. Applied to the next analyzed frame.
  func setPlateAnchor(sessionId: String?, _ anchor: PlateAnchor?) throws {
    lock.lock()
    defer { lock.unlock() }
    guard let session = active, sessionId == nil || sessionId == session.id else {
      throw MovementVisionFailure("session_not_found", "No matching live session is running.")
    }
    analysisQueue.async {
      session.tap.set(anchor)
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
      captureSession.removeInput(input)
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
      queue: nil) { [weak self] _ in self?.stopInterruptedOwner(reason: "runtime_error") })
    observers.append(center.addObserver(forName: AVCaptureSession.wasInterruptedNotification, object: captureSession,
      queue: nil) { [weak self] _ in self?.stopInterruptedOwner(reason: "interrupted") })
  }

  private func stopInterruptedOwner(reason: String) {
    lock.lock()
    let previewId = preview?.id
    let liveId = active?.id
    lock.unlock()
    if let previewId { stopPosePreview(sessionId: previewId, reason: reason) }
    if let liveId { stop(sessionId: liveId, reason: reason) { _ in } }
  }

  // MARK: - Frames

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    lock.lock()
    let preview = preview
    let session = active
    let busy = analysisBusy
    lock.unlock()
    if let preview {
      capturePreview(sampleBuffer, session: preview)
      return
    }
    guard let session else { return }
    let recordedTime = session.recorder?.append(sampleBuffer)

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
      self.analyze(pixels, time: time, recordedTime: recordedTime, thermal: thermal, interval: interval, session: session)
    }
  }

  private func capturePreview(_ sample: CMSampleBuffer, session: PreviewSession) {
    let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
    let capturedAt = CACurrentMediaTime()
    lock.lock()
    guard preview === session, !session.clockFailed else { lock.unlock(); return }
    guard time.isFinite, time > session.lastClock else {
      session.clockFailed = true
      lock.unlock()
      stopPosePreview(sessionId: session.id, reason: "invalid_clock")
      return
    }
    session.lastClock = time
    if session.firstTimestamp == nil { session.firstTimestamp = time }
    let t = time - (session.firstTimestamp ?? time)
    let gap = time - (session.lastSample ?? time)
    if session.lastSample == nil { session.lastSample = time }
    guard !analysisBusy, gap >= PosePreviewMailbox<[String: Any]>.interval,
      let pixels = CMSampleBufferGetImageBuffer(sample) else { lock.unlock(); return }
    session.lastSample = time
    session.sequence += 1
    let sequence = session.sequence
    analysisBusy = true
    lock.unlock()

    analysisQueue.async {
      let size = MovementOrientation.uprightSize(width: CVPixelBufferGetWidth(pixels),
        height: CVPixelBufferGetHeight(pixels), orientation: Self.orientation)
      let observed = session.detector.detectForPreview(pixels, orientation: Self.orientation, timestampSec: t)
      let frame: [String: Any] = ["t": t, "aspectRatio": Double(size.width / size.height),
                                  "joints": observed.pose.joints.mapValues { $0.dictionary }]
      let event: [String: Any] = [
        "schema": "movement.preview-pose/v1", "sessionId": session.id, "sequence": sequence, "frame": frame,
        "signals": ["footPoints": false, "supportPlane": false, "plateTracker": false],
        "bar": NSNull(), "singleSubject": observed.singleSubject.map { $0 as Any } ?? NSNull(),
        "actualFps": 1 / gap, "view": "unknown",
      ]
      self.lock.lock()
      if self.preview === session, !session.clockFailed {
        let now = CACurrentMediaTime()
        session.mailbox.offer(event, capturedAt: capturedAt, now: now)
        session.scheduleWake(now: now)
      }
      self.analysisBusy = false
      self.lock.unlock()
    }
  }

  private func analyze(_ pixels: CVPixelBuffer, time: Double, recordedTime: Double?,
    thermal: ProcessInfo.ThermalState, interval: Double, session: ActiveSession) {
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
    if let anchor = session.tap.take(recordedTime: recordedTime) {
      session.tracker?.finish()
      let tracker = PlateTracker(anchor: anchor, trackingLevel: LiveFrameGovernor.trackingLevel(thermal))
      bar = tracker.start(pixels, orientation: orientation, timestampSec: t)
      session.tracker = tracker
      session.kinematics.updateCalibration(tracker.calibration)
      session.kinematics.resetLoadSignal()
      session.emit?("onLivePlateAnchored", ["sessionId": session.id, "calibration": tracker.calibration.dictionary])
    } else if let tracker = session.tracker {
      tracker.trackingLevel = LiveFrameGovernor.trackingLevel(thermal)
      bar = tracker.track(pixels, orientation: orientation, timestampSec: t)
    }

    let sessionId = session.id
    let emit = session.emit
    let evaluated = session.kinematics.evaluate(pose, bar: bar, uprightSize: uprightSize) { rep in
      var payload = rep.dictionary
      payload["sessionId"] = sessionId
      emit?("onLiveRepCompleted", payload)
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
    session.emit?("onLiveFrameSummary", payload)
  }
}
