// Compiled with the engine on macOS. The fixture supplies no camera or video.
extension LiveMovementEngine {
  func checkStarts(in root: URL) async throws {
    let options = try LiveSessionOptions(["exerciseKind": "squat", "record": true])
    let first = MovementClipStore(root: root.appendingPathComponent("first"))
    let next = MovementClipStore(root: root.appendingPathComponent("next"))
    bind(first)

    for background in [true, false] {
      let started: Bool = await withCheckedContinuation { reply in
        sessionQueue.suspend()
        start(options, owner: first, emit: { _, _ in }) { result in
          reply.resume(returning: (try? result.get()) != nil)
        }
        if background {
          stopIfActive(owner: first, reason: "backgrounded")
          foreground(first)
        } else {
          stopIfActive(owner: first, reason: "destroyed")
          first.disposeAll()
          bind(next)
        }
        sessionQueue.resume()
      }
      let files = try FileManager.default.subpathsOfDirectory(atPath: root.path)
      precondition(!started && activeSessionId == nil && files.count == 2)
    }

    let result: [String: Any] = try await withCheckedThrowingContinuation { reply in
      start(options, owner: next, emit: { _, _ in }) { reply.resume(with: $0) }
    }
    let id = result["sessionId"] as! String
    stopIfActive(owner: first, reason: "destroyed")
    sessionQueue.sync {}
    precondition(activeSessionId == id)
    let _: [String: Any] = try await withCheckedThrowingContinuation { reply in
      stop(sessionId: id, reason: "stopped") { reply.resume(with: $0) }
    }
    precondition(activeSessionId == nil && !next.wantsRecording(id))
  }
}

private func person(_ x: Double, _ confidence: Double) -> MovementPoseFrame {
  let joints = ["nose": 0.2, "leftShoulder": 0.35, "leftHip": 0.55, "leftKnee": 0.7, "leftAnkle": 0.9]
    .mapValues { MovementJoint(x: x, y: $0, confidence: confidence) }
  return MovementPoseFrame(timestampSec: 0, joints: joints, confidence: confidence)
}

@main enum RecordingLifetime {
  static func main() async throws {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: root) }
    try await LiveMovementEngine.shared.checkStarts(in: root)

    // An upright phone has gravity along -y. Turned clockwise, gravity leans to its right and the scene leans left.
    precondition(CameraLevel.pictureRollDeg(x: 0, y: -1, z: 0) == 0)
    let turned = CameraLevel.pictureRollDeg(x: sin(4 * .pi / 180), y: -cos(4 * .pi / 180), z: 0)!
    precondition(abs(turned + 4) < 1e-9)
    precondition(CameraLevel.pictureRollDeg(x: 0, y: -0.3, z: -0.95) == nil)
    precondition(CameraLevel.settled([2, 2.1, 1.9]) == nil)
    precondition(CameraLevel.settled([30, -12] + Array(repeating: 2, count: 18)) == 2)
    precondition(CameraLevel.settled((0..<20).map { Double($0) * 2 }) == nil)

    // Two people: the detector's choice is by who was there a moment ago, so this needs no camera.
    let followed = MovementPoseDetector.choose(among: [person(0.7, 0.95), person(0.3, 0.6)], following: person(0.31, 0.5))
    precondition(followed?.joints["leftHip"]?.x == 0.3)
    precondition(MovementPoseDetector.choose(among: [person(0.8, 0.95)], following: person(0.2, 0.5)) == nil)
    precondition(MovementPoseDetector.choose(among: [person(0.7, 0.95), person(0.3, 0.6)], following: nil)?.joints["leftHip"]?.x == 0.7)

    // Deny unlink, restore access and exercise both retry paths without re-registering the file.
    let store = MovementClipStore(root: root.appendingPathComponent("retry"))
    let files = FileManager.default
    for closing in [false, true] {
      let clip = try store.makeClip(fileExtension: "mov")
      try Data([0]).write(to: clip.video)
      store.register(clip)
      try files.setAttributes([.posixPermissions: 0o500], ofItemAtPath: clip.directory.path)
      precondition(store.dispose(clip.id))
      try files.setAttributes([.posixPermissions: 0o700], ofItemAtPath: clip.directory.path)
      precondition((try? store.clip(clip.id)) == nil && files.fileExists(atPath: clip.video.path))
      if closing { store.disposeAll() } else { store.dispose(clip.id) }
      precondition(!files.fileExists(atPath: clip.directory.path))
    }
  }
}
