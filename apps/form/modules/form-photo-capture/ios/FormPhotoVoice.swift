import AVFoundation

/// Spoken instructions for someone standing away from the phone. They asked for speech by leaving the voice switch on,
/// which says it also plays in silent mode; that is why this uses playback audio. Music gets quieter while Form speaks,
/// and the previous audio settings return when the scan ends.
final class FormPhotoVoice {
  private let queue = DispatchQueue(label: "form.photo.voice", qos: .userInitiated)
  private var synthesizer: AVSpeechSynthesizer?
  private var previous: (AVAudioSession.Category, AVAudioSession.Mode, AVAudioSession.CategoryOptions)?

  /// A new instruction replaces the one being spoken: an old one no longer fits what the person is doing.
  func say(_ text: String) {
    queue.async {
      let voice = self.synthesizer ?? AVSpeechSynthesizer()
      if self.synthesizer == nil {
        let audio = AVAudioSession.sharedInstance()
        self.previous = (audio.category, audio.mode, audio.categoryOptions)
        // Without audio the screen and the light still guide the person.
        do {
          try audio.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
          try audio.setActive(true)
        } catch { self.restore(); return }
        self.synthesizer = voice
      }
      voice.stopSpeaking(at: .immediate)
      voice.speak(AVSpeechUtterance(string: text))
    }
  }

  /// `finishing` lets the last instruction end first, for at most a few seconds.
  func stop(finishing: Bool = false) {
    queue.async {
      guard let voice = self.synthesizer else { return }
      if finishing, voice.isSpeaking {
        self.queue.asyncAfter(deadline: .now() + 4) { if self.synthesizer === voice { self.end(voice) } }
      } else { self.end(voice) }
    }
  }
  private func end(_ voice: AVSpeechSynthesizer) {
    voice.stopSpeaking(at: .immediate)
    synthesizer = nil
    restore()
  }
  private func restore() {
    let audio = AVAudioSession.sharedInstance()
    try? audio.setActive(false, options: .notifyOthersOnDeactivation)
    if let previous { try? audio.setCategory(previous.0, mode: previous.1, options: previous.2) }
    previous = nil
  }
}
