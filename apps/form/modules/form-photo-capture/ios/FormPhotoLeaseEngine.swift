import AVFoundation
import ExpoModulesCore
import Foundation
import CoreFoundation
import UIKit

struct PhotoLease: Equatable {
  let id: String
  let account: String
  let generation: Double
  let requestID: String
  let operationID: String?

  init(_ value: [String: Any]) throws {
    guard Set(value.keys) == Set(["leaseId", "accountId", "generation", "requestId"])
        || Set(value.keys) == Set(["leaseId", "accountId", "generation", "requestId", "operationId"]) else {
      throw Exception(name: "invalid_lease", description: "Original creator identity is required.", code: "invalid_lease")
    }
    guard let requestID = value["requestId"] as? String, !requestID.isEmpty, requestID.utf16.count <= 128,
      let id = value["leaseId"] as? String, let account = value["accountId"] as? String,
      let generation = value["generation"] as? NSNumber,
      CFGetTypeID(generation) != CFBooleanGetTypeID(),
      !id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, id.count <= 128,
      !account.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, account.count <= 128,
      generation.doubleValue.isFinite, generation.doubleValue >= 0,
      generation.doubleValue <= 9007199254740991, generation.doubleValue.rounded() == generation.doubleValue else {
      throw Exception(name: "invalid_lease", description: "An exact bounded photo lease is required.", code: "invalid_lease")
    }
    self.id = id; self.account = account; self.generation = generation.doubleValue
    self.requestID = requestID
    if let operation = value["operationId"] {
      guard let operation = operation as? String, !operation.isEmpty, operation.utf16.count <= 128 else {
        throw Exception(name: "invalid_lease", description: "Exact producer identity is required.", code: "invalid_lease")
      }
      self.operationID = operation
    } else { self.operationID = nil }
  }
  func sameCreator(_ other: PhotoLease) -> Bool {
    id == other.id && account == other.account && generation == other.generation && requestID == other.requestID
  }
}

/// Everything held for one view: the burst from each time the person took that position.
struct PhotoFrameSet {
  let view: String
  var stands: [[PhotoLeasedFrame]]
  var bytes: Int { stands.joined().reduce(0) { $0 + $1.bytes } }
}

final class FormPhotoLeaseEngine {
  let queue = DispatchQueue(label: "form.photo.capture")
  /// Sends a live position check to JavaScript. Numbers only.
  var emit: (([String: Any]) -> Void)?
  // Body Scan enablement. Frames stay in leased memory and are released on cancel, completion, expiry and background.
  private let activationEnabled = true
  private let analysisQualified = true
  private let pipeline = PhotoFramePipeline()
  private let voice = FormPhotoVoice()
  private let awake = PhotoScreenAwake()
  private let liveView = PhotoLiveViewSlot()
  private let lifecycleLock = NSLock()
  private var lifecycleGeneration: UInt64 = 0
  private var isForeground = true
  private var destroyed = false
  private var lease: PhotoLease?
  private var leaseLifecycle: UInt64?
  private var leaseScope: PhotoScope?
  private let previews = PhotoPreviewRegistry()
  private var permissionRequest: PhotoPermissionRequest?
  private let permissionRetirements = PhotoPermissionRetirementRegistry()
  private var releasedLease: PhotoLease?
  private var releasedScope: PhotoScope?
  private var source: PhotoSource?
  private var sets: [String: PhotoFrameSet] = [:]
  private var request: PhotoRequest?
  private var leaseDeadline: DispatchWorkItem?
  private var holdsPhotos = false

  private static func makeSource() -> PhotoSource? {
    #if targetEnvironment(simulator)
    return PhotoSyntheticSource.isRequested ? PhotoSyntheticSource() : nil
    #else
    return PhotoCameraSource.isAvailable ? PhotoCameraSource() : nil
    #endif
  }

  func availability() -> [String: Any] {
    guard activationEnabled else { return denied("native_capture_unqualified") }
    guard lifecycleSnapshot() != nil else { return denied("native_capture_unavailable") }
    guard let purpose = Bundle.main.object(forInfoDictionaryKey: "NSCameraUsageDescription") as? String,
      !purpose.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return denied("configuration_missing") }
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else { return denied("permission_required") }
    guard Self.makeSource() != nil else { return denied("native_capture_unavailable") }
    return ["ready": true, "reason": "ready"]
  }

  func acquire(_ value: [String: Any], scope scopeValue: [String: Any]?) throws -> [String: String] {
    guard activationEnabled else { throw failure("native_capture_unqualified") }
    let creator = try PhotoLease(value)
    guard creator.operationID == nil else { throw failure("invalid_lease") }
    var acknowledged = value; acknowledged["operationId"] = UUID().uuidString
    let requested = try PhotoLease(acknowledged)
    guard let scopeValue else { throw failure("invalid_scope") }
    let scope = try PhotoScope(scopeValue)
    guard scope.matches(requested) else { throw failure("scope_mismatch") }
    guard lease == nil, source == nil, request == nil, permissionRequest == nil else { throw failure("native_cleanup_unknown") }
    let readiness = availability()
    guard readiness["ready"] as? Bool == true, let stamp = lifecycleSnapshot(), let source = Self.makeSource() else {
      throw failure(readiness["reason"] as? String ?? "native_capture_unavailable")
    }
    lease = requested; leaseLifecycle = stamp; leaseScope = scope; releasedLease = nil; self.source = source
    holdsPhotos = false
    pipeline.begin(reader: source.reader)
    do {
      try source.start({ [pipeline] input in pipeline.ingest(input) }, lost: { [weak self] in self?.invalidate(destroyed: false) })
    } catch {
      _ = release(requested); throw failure("native_capture_unavailable")
    }
    guard current(requested), source.isRunning else { _ = release(requested); throw failure("stale_session") }
    awake.hold()
    let expires = DispatchTime.now() + .milliseconds(PhotoLimits.cameraLimitMs)
    previews.bind(requested, scope: scope, expires: expires)
    guard current(requested) else { _ = release(requested); throw failure("stale_session") }
    end(requested, at: expires)
    return ["leaseId": requested.id, "requestId": requested.requestID, "operationId": requested.operationID!]
  }

  private func end(_ requested: PhotoLease, at expires: DispatchTime) {
    leaseDeadline?.cancel()
    let deadline = DispatchWorkItem { [weak self] in
      guard let self, self.lease == requested else { return }
      _ = self.release(requested)
    }
    leaseDeadline = deadline
    queue.asyncAfter(deadline: expires, execute: deadline)
  }

  /// Checks a lease and scope from JavaScript against the ones this camera was opened for.
  private func requireCurrent(_ value: [String: Any], scope scopeValue: [String: Any]?) throws -> (lease: PhotoLease, scope: PhotoScope) {
    guard activationEnabled else { throw failure("native_capture_unqualified") }
    let requested = try PhotoLease(value)
    guard let scopeValue else { throw failure("invalid_scope") }
    let scope = try PhotoScope(scopeValue)
    guard current(requested), leaseScope == scope, scope.matches(requested), source?.isRunning == true else { throw failure("stale_session") }
    return (requested, scope)
  }

  /// Position checks for one view, or none. They guide the person; no picture is kept for them.
  func live(_ value: [String: Any], view: String?, scope scopeValue: [String: Any]?) throws {
    guard let view else { pipeline.stopWatching(); return }
    let (requested, _) = try requireCurrent(value, scope: scopeValue)
    guard ["front", "side"].contains(view), let operation = requested.operationID else { throw failure("invalid_view") }
    #if targetEnvironment(simulator)
    (source as? PhotoSyntheticSource)?.follow(view)
    #endif
    pipeline.watch(view) { [weak self] reading in
      self?.emit?(["leaseId": requested.id, "operationId": operation, "view": reading.view, "sequence": reading.sequence,
        "held": reading.held, "observation": reading.observation])
    }
  }

  func say(_ value: [String: Any], text: String, scope: [String: Any]?) {
    queue.async {
      guard !text.isEmpty, text.utf16.count <= 200, (try? self.requireCurrent(value, scope: scope)) != nil else { return }
      self.voice.say(text)
    }
  }

  func signal(_ value: [String: Any], kind: String, scope: [String: Any]?) {
    queue.async {
      guard let kind = PhotoSignal(rawValue: kind), (try? self.requireCurrent(value, scope: scope)) != nil else { return }
      self.source?.signal(kind)
      // Nothing more is said after the last photo, so other audio may return to normal.
      if kind == .done { self.voice.stop(finishing: true) }
    }
  }

  func showLive(_ value: [String: Any], scope: [String: Any], in view: FormPhotoLiveView, promise: Promise) {
    let showing = view.beginShowing()
    queue.async { [weak self, weak view] in
      guard let self, let (requested, _) = try? self.requireCurrent(value, scope: scope), let stamp = self.leaseLifecycle,
        let source = self.source else { promise.reject("live_unavailable", "The live view did not start."); return }
      DispatchQueue.main.async { [weak self, weak view] in
        guard let self, let view, view.accepts(showing), self.withLifecycle(stamp, {
          source.attach(to: view); self.liveView.hold(view); return true
        }) else { promise.reject("stale_session", "The live view is no longer current."); return }
        promise.resolve(["leaseId": requested.id, "status": "attached"])
      }
    }
  }

  func capture(_ value: [String: Any], view: String, scope scopeValue: [String: Any]?, promise: Promise) {
    do {
      let (requested, _) = try requireCurrent(value, scope: scopeValue)
      guard request == nil, ["front", "side"].contains(view), !sets.values.contains(where: { $0.view == view }), sets.count < 2 else {
        throw failure("capture_unavailable")
      }
      try beginBurst(PhotoRequest(lease: requested, view: view, replaced: nil, earlier: [], promise: promise))
    } catch { promise.reject("capture_unavailable", "Native photo capture did not start.") }
  }

  /// Takes one stand's burst from the running stream. The first one starts the photo time limit.
  private func beginBurst(_ burst: PhotoRequest) throws {
    let held = sets.reduce(0) { $0 + ($1.key == burst.replaced ? 0 : $1.value.bytes) }
      + burst.earlier.joined().reduce(0) { $0 + $1.bytes }
    let plan = PhotoFramePipeline.Burst(view: burst.view, count: PhotoLimits.burstFrames, maxBytes: PhotoLimits.maxHeldBytes - held) {
      [weak self] frames in self?.queue.async { self?.finished(burst, frames: frames) }
    }
    guard pipeline.collect(plan) else { throw failure("capture_unavailable") }
    request = burst
    if !holdsPhotos {
      holdsPhotos = true
      let expires = DispatchTime.now() + .milliseconds(PhotoLimits.photoLimitMs)
      previews.limit(burst.lease, expires: expires)
      end(burst.lease, at: expires)
    }
    let deadline = DispatchWorkItem { [weak self, weak burst] in
      guard let self, let burst, self.request === burst else { return }
      burst.reject("capture_timeout")
      _ = self.release(burst.lease)
    }
    burst.deadline = deadline
    queue.asyncAfter(deadline: .now() + .milliseconds(PhotoLimits.burstTimeoutMs), execute: deadline)
  }

  private func finished(_ burst: PhotoRequest, frames: [PhotoLeasedFrame]) {
    guard request === burst else { return }
    burst.deadline?.cancel(); request = nil
    guard current(burst.lease), let scope = leaseScope else { burst.reject("capture_cancelled"); return }
    guard !frames.isEmpty else {
      guard let replaced = burst.replaced else {
        burst.reject("photo_processing_failed"); _ = release(burst.lease); return
      }
      burst.resolve(["leaseId": burst.lease.id, "view": burst.view, "status": "failed", "replacedFrameId": replaced, "reason": "capture_failed"])
      return
    }
    let id = UUID().uuidString
    if let replaced = burst.replaced, let old = sets.removeValue(forKey: replaced),
      let reference = try? PhotoFrameReference(["leaseId": burst.lease.id, "frameId": replaced, "view": old.view]) {
      _ = previews.invalidate(burst.lease, frame: reference, scope: scope)
    }
    sets[id] = PhotoFrameSet(view: burst.view, stands: burst.earlier + [frames])
    var value = ["leaseId": burst.lease.id, "frameId": id, "view": burst.view]
    if let reference = try? PhotoFrameReference(value) { previews.register(reference, lease: burst.lease, scope: scope) }
    if let replaced = burst.replaced { value["status"] = "captured"; value["replacedFrameId"] = replaced }
    burst.resolve(value)
  }

  func permissionStatus(_ value: [String: Any]) -> [String: String] {
    guard activationEnabled else { return ["status": "unavailable", "reason": "native_capture_unqualified"] }
    guard (try? PhotoScope(value)) != nil else { return ["status": "unknown"] }
    guard lifecycleSnapshot() != nil else { return ["status": "unavailable", "reason": "native_capture_unavailable"] }
    guard cameraDescriptionPresent() else { return ["status": "unavailable", "reason": "configuration_missing"] }
    return ["status": authorizationState()]
  }

  func requestPermission(_ value: [String: Any], id: String, promise: Promise) {
    guard let scope = try? PhotoScope(value), !id.isEmpty, id.utf16.count <= 128 else {
      promise.reject("permission_unavailable", "Original permission identity is required."); return
    }
    guard activationEnabled else {
      permissionRetirements.record(id, scope: scope, status: "not_requested")
      promise.resolve(["requestId": id, "status": "unavailable", "reason": "native_capture_unqualified"]); return
    }
    do {
      guard !id.isEmpty, id.utf16.count <= 128, lease == nil, request == nil, permissionRequest == nil,
        let stamp = lifecycleSnapshot() else { throw failure("permission_unavailable") }
      var status = permissionStatus(value); status["requestId"] = id
      guard status["status"] == "not_determined" else {
        permissionRetirements.record(id, scope: scope, status: "not_requested"); promise.resolve(status); return
      }
      permissionRetirements.record(id, scope: scope, status: "unknown")
      permissionRequest = PhotoPermissionRequest(scope: scope, id: id, stamp: stamp, promise: promise)
      // Explicit request only. Acquisition never invokes this OS prompt and cannot cancel an already-presented prompt.
      AVCaptureDevice.requestAccess(for: .video) { [weak self] _ in
        guard let self else { return }
        self.queue.async {
          guard let pending = self.permissionRequest, pending.id == id, pending.scope == scope else { return }
          self.permissionRequest = nil
          self.permissionRetirements.record(id, scope: scope, status: "retired")
          guard self.lifecycleSnapshot() == pending.stamp else {
            pending.reject(); return
          }
          pending.resolve(["requestId": id, "status": self.authorizationState()])
        }
      }
    } catch { promise.reject("permission_unavailable", "Explicit permission request did not start.") }
  }

  func permissionRetirement(_ operation: [String: Any]) -> [String: Any] {
    guard Set(operation.keys) == Set(["requestId", "scope"]), let id = operation["requestId"] as? String,
      let value = operation["scope"] as? [String: Any], let scope = try? PhotoScope(value) else {
      return ["operation": operation, "status": "unknown"]
    }
    return ["operation": operation, "status": permissionRetirements.read(id, scope: scope)]
  }

  func preview(_ value: [String: Any], frame frameValue: [String: Any], scope scopeValue: [String: Any]) throws -> [String: String] {
    guard activationEnabled else { throw failure("native_capture_unqualified") }
    let requested = try PhotoLease(value), scope = try PhotoScope(scopeValue), frame = try PhotoFrameReference(frameValue)
    guard current(requested), leaseScope == scope, scope.matches(requested), frame.leaseID == requested.id,
      sets[frame.frameID]?.view == frame.view,
      let ticket = previews.ticket(frame, lease: requested, scope: scope) else { throw failure("preview_unavailable") }
    return ticket.payload
  }

  // This synchronous bridge path never waits for startRunning/stopRunning or the capture queue.
  func invalidatePreviews(_ value: [String: Any], frame frameValue: [String: Any]?, scope scopeValue: [String: Any]) -> [String: String] {
    let id = value["leaseId"] as? String ?? ""
    guard activationEnabled, let requested = try? PhotoLease(value), let scope = try? PhotoScope(scopeValue) else {
      return ["leaseId": id, "status": "unknown"]
    }
    let frame: PhotoFrameReference?
    if let frameValue { guard let parsed = try? PhotoFrameReference(frameValue) else {
      return ["leaseId": id, "status": "unknown"]
    }; frame = parsed } else { frame = nil }
    guard previews.invalidate(requested, frame: frame, scope: scope) else { return ["leaseId": id, "status": "unknown"] }
    if frame == nil {
      // The visit is ending. Stop taking frames now; its release follows on the serial queue.
      stopFrames()
      queue.async {
        guard let request = self.request, request.lease == requested else { return }
        request.deadline?.cancel(); request.reject("capture_cancelled"); self.request = nil
      }
    }
    return ["leaseId": id, "status": "invalidated"]
  }

  /// Starts one view again. Its old photos are dropped first and never come back.
  func retake(_ value: [String: Any], frame frameValue: [String: Any], scope scopeValue: [String: Any], promise: Promise) {
    do {
      let (requested, scope) = try requireCurrent(value, scope: scopeValue)
      let frame = try PhotoFrameReference(frameValue)
      guard frame.leaseID == requested.id, request == nil, sets[frame.frameID]?.view == frame.view else { throw failure("retake_unavailable") }
      _ = previews.invalidate(requested, frame: frame, scope: scope)
      sets.removeValue(forKey: frame.frameID)
      try beginBurst(PhotoRequest(lease: requested, view: frame.view, replaced: frame.frameID, earlier: [], promise: promise))
    } catch { promise.reject("retake_unavailable", "Native replacement did not start.") }
  }

  /// Adds a stand to a view, or takes its latest stand again. The old photos stay until the new ones exist.
  func extend(_ value: [String: Any], frame frameValue: [String: Any], scope scopeValue: [String: Any], replaceLatest: Bool, promise: Promise) {
    do {
      let (requested, _) = try requireCurrent(value, scope: scopeValue)
      let frame = try PhotoFrameReference(frameValue)
      guard frame.leaseID == requested.id, request == nil, let held = sets[frame.frameID], held.view == frame.view else { throw failure("retake_unavailable") }
      let earlier = replaceLatest ? Array(held.stands.dropLast()) : held.stands
      guard earlier.count < PhotoLimits.maxStands else { throw failure("retake_unavailable") }
      try beginBurst(PhotoRequest(lease: requested, view: frame.view, replaced: frame.frameID, earlier: earlier, promise: promise))
    } catch { promise.reject("retake_unavailable", "Native replacement did not start.") }
  }

  func showPreview(_ value: [String: Any], scope scopeValue: [String: Any], in view: FormPhotoPreviewView, promise: Promise) {
    guard activationEnabled else { promise.reject("native_capture_unqualified", "Native preview is unavailable."); return }
    let renderStamp = view.beginPreview()
    queue.async { [weak self, weak view] in
      guard let self, let view else { promise.reject("preview_unavailable", "Preview consumer is unavailable."); return }
      do {
        guard Set(value.keys) == Set(["leaseId", "frameId", "view", "previewId"]),
          let id = value["previewId"] as? String else { throw self.failure("invalid_preview") }
        var reference = value; reference.removeValue(forKey: "previewId")
        let frame = try PhotoFrameReference(reference), scope = try PhotoScope(scopeValue)
        guard let requested = self.lease, self.current(requested), self.leaseScope == scope, scope.matches(requested),
          frame.leaseID == requested.id, let stored = self.sets[frame.frameID], stored.view == frame.view,
          let stamp = self.leaseLifecycle,
          let ticket = self.previews.existing(id, frame: frame, lease: requested, scope: scope),
          // The middle of the latest burst: past the countdown, before anyone relaxes.
          let burst = stored.stands.last, let picture = self.source?.reader.picture(burst[burst.count / 2].image) else {
          throw self.failure("preview_unavailable")
        }
        let image = UIImage(cgImage: picture)
        DispatchQueue.main.async { [weak self, weak view] in
          guard let self, let view, view.accepts(renderStamp),
            self.withLifecycle(stamp, { ticket.attach(image, to: view) }) else { promise.reject("stale_preview", "Preview is no longer current."); return }
          promise.resolve(["previewId": id, "status": "attached"])
        }
      } catch { promise.reject("preview_unavailable", "Exact native preview did not attach.") }
    }
  }

  // This synchronous witness never waits for camera work. Close and retake revoke the registry immediately.
  func isAnalysisCurrent(_ value: [String: Any], consent: [String: Any], scope: [String: Any]) -> Bool {
    guard activationEnabled, analysisQualified, lifecycleSnapshot() != nil,
      AVCaptureDevice.authorizationStatus(for: .video) == .authorized,
      let pair = PhotoAnalysisPair(value, consent: consent, scope: scope) else { return false }
    return previews.contains(pair)
  }

  func analyze(_ value: [String: Any], consent: [String: Any], scope: [String: Any]) throws -> [String: Any] {
    guard activationEnabled, analysisQualified else { throw failure("analysis_unqualified") }
    guard let pair = PhotoAnalysisPair(value, consent: consent, scope: scope),
      let operation = pair.lease.operationID, request == nil, leaseScope == pair.scope, let reader = source?.reader,
      let front = sets[pair.front], front.view == "front" else { throw failure("analysis_unavailable") }
    let side = pair.side.flatMap { sets[$0] }
    guard side?.view == pair.side.map({ _ in "side" }) else { throw failure("analysis_unavailable") }
    pipeline.stopWatching()
    func measured(_ set: PhotoFrameSet, id: String) throws -> [String: Any] {
      var frames: [[String: Any]] = []
      for (index, stand) in set.stands.enumerated() {
        for frame in stand {
          // Checked before every frame, so a withdrawn decision or a closed scan stops the work within one frame.
          guard current(pair.lease), previews.contains(pair), source?.isRunning == true,
            AVCaptureDevice.authorizationStatus(for: .video) == .authorized else { throw failure("stale_session") }
          guard let found = try? reader.detect(frame) else { throw failure("analysis_unavailable") }
          frames.append(PhotoObservation.payload(found, of: frame, stand: index + 1))
        }
      }
      return ["frameId": id, "view": set.view, "frames": frames]
    }
    let first = try measured(front, id: pair.front)
    var second: Any = NSNull()
    if let side, let id = pair.side { second = try measured(side, id: id) }
    guard current(pair.lease), previews.contains(pair) else { throw failure("stale_session") }
    return ["leaseId": pair.lease.id, "operationId": operation, "front": first, "side": second]
  }

  private func cameraDescriptionPresent() -> Bool {
    guard let value = Bundle.main.object(forInfoDictionaryKey: "NSCameraUsageDescription") as? String else { return false }
    return !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }
  private func authorizationState() -> String {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .notDetermined: return "not_determined"
    case .authorized: return "granted"
    case .denied: return "denied"
    case .restricted: return "restricted"
    @unknown default: return "unknown"
    }
  }

  func cancel(_ value: [String: Any], scope scopeValue: [String: Any]?) -> [String: String] {
    let id = value["leaseId"] as? String ?? ""
    guard activationEnabled, let requested = try? PhotoLease(value), let scopeValue,
      let scope = try? PhotoScope(scopeValue), scope.matches(requested) else { return ["leaseId": id, "status": "unknown"] }
    if let releasedLease, requested.sameCreator(releasedLease), scope == releasedScope,
      requested.operationID == nil || requested.operationID == releasedLease.operationID {
      return ["leaseId": id, "status": "released"]
    }
    guard let lease, requested.sameCreator(lease), scope == leaseScope,
      requested.operationID == nil || requested.operationID == lease.operationID else { return ["leaseId": id, "status": "unknown"] }
    return ["leaseId": id, "status": release(lease)]
  }

  func invalidate(destroyed: Bool) {
    // Fence callbacks immediately, even while startRunning blocks the serial queue.
    lifecycleLock.lock()
    lifecycleGeneration &+= 1; isForeground = false; self.destroyed = self.destroyed || destroyed
    lifecycleLock.unlock()
    previews.invalidateAll()
    stopFrames()
    voice.stop()
    queue.async {
      if let pending = self.permissionRequest { pending.reject() }
      guard let lease = self.lease else { return }
      _ = self.release(lease)
    }
  }

  func foreground() {
    lifecycleLock.lock()
    if !destroyed { isForeground = true }
    lifecycleLock.unlock()
  }

  /// Takes effect at once from any thread. The camera itself stops on the serial queue.
  private func stopFrames() {
    pipeline.stopWatching(); pipeline.cancelBurst()
    liveView.clear()
  }

  private func release(_ requested: PhotoLease) -> String {
    guard lease == requested else { return requested == releasedLease ? "released" : "unknown" }
    leaseLifecycle = nil
    previews.invalidateAll()
    stopFrames()
    leaseDeadline?.cancel(); leaseDeadline = nil
    request?.deadline?.cancel(); request?.reject("capture_cancelled"); request = nil
    sets.removeAll()
    voice.stop(); awake.release()
    guard source?.stop() != false else { return "unknown" }
    // No frame is in flight now, so nothing can hold one after this.
    pipeline.end()
    releasedScope = leaseScope
    source = nil; lease = nil; leaseScope = nil; releasedLease = requested
    return "released"
  }

  private func lifecycleSnapshot() -> UInt64? {
    lifecycleLock.lock(); defer { lifecycleLock.unlock() }
    return !destroyed && isForeground ? lifecycleGeneration : nil
  }
  private func withLifecycle(_ stamp: UInt64, _ operation: () -> Bool) -> Bool {
    lifecycleLock.lock(); defer { lifecycleLock.unlock() }
    guard !destroyed, isForeground, lifecycleGeneration == stamp else { return false }
    return operation()
  }
  private func current(_ requested: PhotoLease) -> Bool {
    guard lease == requested, let stamp = leaseLifecycle else { return false }
    return lifecycleSnapshot() == stamp
  }
  private func denied(_ reason: String) -> [String: Any] { ["ready": false, "reason": reason] }
  private func failure(_ code: String) -> Exception {
    Exception(name: code, description: "Native photo operation is unavailable.", code: code)
  }
}

/// One burst asked for by JavaScript. Its promise settles exactly once.
private final class PhotoRequest {
  let lease: PhotoLease
  let view: String
  /// The handle this burst replaces, and the stands it keeps from it.
  let replaced: String?
  let earlier: [[PhotoLeasedFrame]]
  private let promise: Promise
  var deadline: DispatchWorkItem?
  private var settled = false

  init(lease: PhotoLease, view: String, replaced: String?, earlier: [[PhotoLeasedFrame]], promise: Promise) {
    self.lease = lease; self.view = view; self.replaced = replaced; self.earlier = earlier; self.promise = promise
  }
  func resolve(_ value: [String: String]) { guard !settled else { return }; settled = true; promise.resolve(value) }
  func reject(_ code: String) { guard !settled else { return }; settled = true; promise.reject(code, "Native capture did not complete.") }
}
