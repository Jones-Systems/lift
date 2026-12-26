import AVFoundation
import ExpoModulesCore
import WebRTC

// The synchronous JS gate and main-queue lease invalidation can race. Do not
// re-enable an invalidated lease, even before its notification reaches JS.
final class LiveAudio: @unchecked Sendable {
  private let lock = NSLock()
  private var lease: String?

  func open(_ id: String) {
    lock.lock()
    defer { lock.unlock() }
    let session = RTCAudioSession.sharedInstance()
    session.useManualAudio = true
    session.isAudioEnabled = false
    lease = id
  }

  func set(_ id: String, enabled: Bool) throws {
    lock.lock()
    defer { lock.unlock() }
    if lease == id {
      RTCAudioSession.sharedInstance().isAudioEnabled = enabled
    } else if enabled {
      throw Exception(name: "stale_lease", description: "Live audio has ended.", code: "stale_lease")
    }
  }

  func invalidate(_ id: String) {
    lock.lock()
    defer { lock.unlock() }
    guard lease == id else { return }
    lease = nil
    // Keep manual mode until the next lease. A late peer cannot restart the audio unit.
    RTCAudioSession.sharedInstance().isAudioEnabled = false
  }
}

// Separate from WAV playback and the WebRTC lease. Releasing either must not
// interrupt an in-progress warning. Return only after the synthesizer finishes.
final class SafetySpeech: NSObject, AVSpeechSynthesizerDelegate, @unchecked Sendable {
  private let speaker = AVSpeechSynthesizer()
  private var pending: Promise?
  private var phrase: AVSpeechUtterance?
  private var started = false

  func speak(_ text: String, promise: Promise) {
    guard pending == nil, !text.isEmpty, text.utf8.count <= 4096 else {
      promise.reject("speech_unavailable", "Cannot start safety speech."); return
    }
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
    speaker.delegate = self
    speaker.usesApplicationAudioSession = false
    phrase = utterance
    started = false
    pending = promise
    speaker.speak(utterance)
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
    if phrase === utterance { started = true }
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    finish(utterance, success: started)
  }

  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    finish(utterance, success: false)
  }

  private func finish(_ utterance: AVSpeechUtterance, success: Bool) {
    guard phrase === utterance else { return }
    let result = pending
    pending = nil
    phrase = nil
    if success { result?.resolve(nil) }
    else { result?.reject("speech_incomplete", "Safety speech did not finish.") }
  }
}
