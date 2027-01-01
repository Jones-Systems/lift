import ExpoModulesCore
import UIKit

/// On-device movement analysis for Form. Post-clip analysis and live camera tracking run entirely on the device
/// with Apple Vision; JavaScript receives compact JSON (joints, bar path, angles, reps) and never video frames.
public final class FormMovementVisionModule: Module {
  private let clips = ClipAnalysisEngine()
  private let live = LiveMovementEngine.shared
  private var picker: MovementVideoPicker?

  public func definition() -> ModuleDefinition {
    Name("FormMovementVision")

    Events("onAnalysisProgress", "onLiveFrameSummary", "onLiveRepCompleted", "onLiveSessionFinished",
      "onLivePlateAnchored", "onPreviewPose", "onPosePreviewEnded")

    OnCreate {
      let emit = self.makeEmitter()
      self.clips.emit = emit
      self.live.bind(self.clips.store)
    }

    Function("getCapabilities") { () -> [String: Any] in
      let live = LiveMovementEngine.liveAvailability()
      return [
        "platform": "ios",
        "clipAnalysis": true,
        "videoPicker": true,
        "liveTracking": live.available,
        "liveUnavailableReason": live.available ? NSNull() : live.reason,
        "posePreview": live.available,
        "simulator": LiveMovementEngine.isSimulator,
        "cameraPermission": LiveMovementEngine.cameraPermission(),
        "thermalState": LiveFrameGovernor.name(ProcessInfo.processInfo.thermalState),
        "exerciseKinds": MovementExerciseKind.allCases.map(\.rawValue),
        "maxClipDurationSec": ClipAnalysisOptions.maximumDurationSec,
      ]
    }

    AsyncFunction("requestCameraPermission") { (promise: Promise) in
      LiveMovementEngine.requestCameraPermission { promise.resolve($0) }
    }

    AsyncFunction("pickVideoFromLibrary") { (promise: Promise) in
      // runOnQueue(.main) guarantees the main thread; the picker is main-actor isolated.
      MainActor.assumeIsolated {
        let picker = self.picker ?? MovementVideoPicker(store: self.clips.store)
        self.picker = picker
        picker.pickVideo(presenter: self.appContext?.utilities?.currentViewController()) { result in
          Self.settle(promise, result)
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("extractClipPreviewFrame") { (clipId: String, timeSec: Double, promise: Promise) in
      let clips = self.clips
      Self.run(promise) {
        try Self.validateClipId(clipId)
        guard timeSec.isFinite, timeSec >= 0 else {
          throw MovementVisionFailure("invalid_argument", "timeSec must be a non-negative number.")
        }
        return try await clips.previewFrame(clipId: clipId, timeSec: timeSec)
      }
    }

    AsyncFunction("analyzeClip") { (clipId: String, options: [String: Any], promise: Promise) in
      let clips = self.clips
      Self.run(promise) {
        try Self.validateClipId(clipId)
        return try await clips.analyze(clipId: clipId, options: try ClipAnalysisOptions(options))
      }
    }

    Function("cancelClipAnalysis") { (clipId: String) -> Bool in
      MovementClipStore.validId(clipId) && self.clips.cancelAnalysis(clipId: clipId)
    }

    Function("disposeClip") { (clipId: String) -> Bool in
      MovementClipStore.validId(clipId) && self.clips.dispose(clipId: clipId)
    }

    Function("newPosePreviewId") { UUID().uuidString.lowercased() }

    AsyncFunction("startPosePreview") { (sessionId: String, options: [String: Any], promise: Promise) in
      do {
        guard UUID(uuidString: sessionId) != nil else {
          throw MovementVisionFailure("invalid_argument", "The preview session ID is invalid.")
        }
        _ = try MovementArguments.exercise(options)
        guard let view = options["requiredView"] as? String, ["side", "front", "oblique"].contains(view) else {
          throw MovementVisionFailure("invalid_argument", "The requested camera view is invalid.")
        }
        guard MainActor.assumeIsolated({ UIApplication.shared.applicationState == .active }) else {
          throw MovementVisionFailure("session_ended", "Camera preview requires an active app.")
        }
        self.live.startPosePreview(sessionId: sessionId, owner: self.clips.store, emit: self.makeEmitter()) { Self.settle(promise, $0) }
      } catch {
        promise.reject(Self.exception(error))
      }
    }.runOnQueue(.main)

    // A wake event carries only the ID. Read the newest sample when JavaScript can receive it.
    Function("takePosePreview") { (sessionId: String) -> [String: Any]? in
      self.live.takePosePreview(sessionId: sessionId)
    }

    AsyncFunction("stopPosePreview") { (sessionId: String, promise: Promise) in
      self.live.stopPosePreview(sessionId: sessionId) { promise.resolve(nil) }
    }.runOnQueue(.main)

    AsyncFunction("startLiveSession") { (options: [String: Any], promise: Promise) in
      do {
        self.live.start(try LiveSessionOptions(options), owner: self.clips.store, emit: self.makeEmitter()) { Self.settle(promise, $0) }
      } catch {
        promise.reject(Self.exception(error))
      }
    }

    AsyncFunction("stopLiveSession") { (sessionId: String, promise: Promise) in
      self.live.stop(sessionId: sessionId, reason: "stopped") { Self.settle(promise, $0) }
    }

    Function("discardLiveRecording") { (sessionId: String) in
      self.clips.store.discardRecording(sessionId)
    }

    Function("setLivePlateAnchor") { (sessionId: String, anchor: [String: Any]?) in
      do {
        try self.live.setPlateAnchor(sessionId: sessionId, try anchor.map { try PlateAnchor($0) })
      } catch {
        throw Self.exception(error)
      }
    }

    View(LiveMovementCameraView.self) {
      Events("onPlateAnchored")
      Prop("anchorOnTap") { (view: LiveMovementCameraView, value: Bool?) in view.anchorOnTap = value ?? true }
      Prop("showSkeleton") { (view: LiveMovementCameraView, value: Bool?) in view.hud.showSkeleton = value ?? true }
      Prop("showGuides") { (view: LiveMovementCameraView, value: Bool?) in view.hud.showGuides = value ?? true }
      Prop("showBarPath") { (view: LiveMovementCameraView, value: Bool?) in view.hud.showBarPath = value ?? true }
      Prop("plateDiameterMm") { (view: LiveMovementCameraView, value: Double?) in
        view.plateDiameterMm = value.flatMap { PlateAnchor.diameterRange.contains($0) ? $0 : nil }
      }
      Prop("plateDiameterConfirmed") { (view: LiveMovementCameraView, value: Bool?) in
        view.plateDiameterConfirmed = value ?? false
      }
    }

    OnAppEntersForeground { self.live.foreground(self.clips.store) }
    OnAppEntersBackground { self.live.stopIfActive(owner: self.clips.store, reason: "backgrounded") }
    OnDestroy {
      self.live.stopIfActive(owner: self.clips.store, reason: "destroyed")
      self.clips.disposeAll()
    }
  }

  // MARK: - Error and promise helpers

  /// Weak so the shared live engine never keeps a reloaded module alive.
  private func makeEmitter() -> (String, [String: Any]) -> Void {
    { [weak self] name, body in self?.sendEvent(name, body) }
  }

  private static func validateClipId(_ clipId: String) throws {
    guard MovementClipStore.validId(clipId) else { throw MovementVisionFailure("invalid_argument", "clipId is invalid.") }
  }

  /// Keeps the coded failure visible to JavaScript as `error.code`.
  private static func exception(_ error: Error) -> Exception {
    if let exception = error as? Exception { return exception }
    if let failure = error as? MovementVisionFailure {
      return Exception(name: failure.code, description: failure.message, code: failure.code)
    }
    return Exception(name: "native_failure", description: "On-device movement analysis failed.", code: "native_failure")
  }

  private static func settle(_ promise: Promise, _ result: Result<[String: Any], Error>) {
    switch result {
    case .success(let value): promise.resolve(value)
    case .failure(let error): promise.reject(exception(error))
    }
  }

  private static func run(_ promise: Promise, _ body: @escaping () async throws -> [String: Any]) {
    Task.detached {
      do { promise.resolve(try await body()) } catch { promise.reject(exception(error)) }
    }
  }
}
