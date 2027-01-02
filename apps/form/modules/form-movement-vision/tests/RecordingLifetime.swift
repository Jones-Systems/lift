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

@main enum RecordingLifetime {
  static func main() async throws {
    let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: root) }
    try await LiveMovementEngine.shared.checkStarts(in: root)

    // Deny unlink, restore access and exercise both retry paths without re-registering the file.
    let files = FileManager.default
    func checkRetry(closedBeforeRegistration: Bool, retryOnClose: Bool) throws {
      let store = MovementClipStore(root: root.appendingPathComponent(UUID().uuidString))
      let clip = try store.makeClip(fileExtension: "mov")
      try Data([0]).write(to: clip.video)
      try files.setAttributes([.posixPermissions: 0o500], ofItemAtPath: clip.directory.path)
      if closedBeforeRegistration {
        // Teardown won the race with a writer finishing on a background queue.
        store.disposeAll()
        precondition(!store.register(clip))
      } else {
        precondition(store.register(clip))
        precondition(store.dispose(clip.id))
      }
      try files.setAttributes([.posixPermissions: 0o700], ofItemAtPath: clip.directory.path)
      precondition((try? store.clip(clip.id)) == nil && files.fileExists(atPath: clip.video.path))
      if retryOnClose { store.disposeAll() } else { store.dispose(clip.id) }
      precondition(!files.fileExists(atPath: clip.directory.path))
    }
    for retryOnClose in [false, true] {
      try checkRetry(closedBeforeRegistration: false, retryOnClose: retryOnClose)
      try checkRetry(closedBeforeRegistration: true, retryOnClose: retryOnClose)
    }
  }
}
