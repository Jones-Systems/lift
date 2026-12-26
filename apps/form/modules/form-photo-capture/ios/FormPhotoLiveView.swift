import UIKit

/// Shows what the camera sees while one lease is current. It draws nothing itself and keeps nothing.
final class FormPhotoLiveView: UIView {
  private var picture: CALayer?
  private var detach: (() -> Void)?
  private var showing: UInt64 = 0

  func beginShowing() -> UInt64 { clear(); return showing }
  func accepts(_ stamp: UInt64) -> Bool { showing == stamp && window != nil }
  func install(_ layer: CALayer, detach: @escaping () -> Void) {
    layer.frame = bounds
    self.layer.addSublayer(layer)
    picture = layer; self.detach = detach
  }
  func clear() {
    showing &+= 1
    picture?.removeFromSuperlayer(); detach?()
    picture = nil; detach = nil
  }
  override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin(); CATransaction.setDisableActions(true)
    picture?.frame = bounds
    CATransaction.commit()
  }
  override func didMoveToWindow() { super.didMoveToWindow(); if window == nil { clear() } }
}

/// The one live view of the current lease. Ending the lease clears it without waiting for the camera.
final class PhotoLiveViewSlot {
  private let lock = NSLock()
  private weak var view: FormPhotoLiveView?
  func hold(_ next: FormPhotoLiveView) {
    lock.lock(); let previous = view; view = next; lock.unlock()
    if let previous, previous !== next { previous.clear() }
  }
  func clear() {
    lock.lock(); let previous = view; view = nil; lock.unlock()
    DispatchQueue.main.async { previous?.clear() }
  }
}

/// Keeps the screen on while the person stands away from the phone. An automatic lock would end the scan.
final class PhotoScreenAwake {
  private var previous: Bool?
  func hold() {
    DispatchQueue.main.async {
      guard self.previous == nil else { return }
      self.previous = UIApplication.shared.isIdleTimerDisabled
      UIApplication.shared.isIdleTimerDisabled = true
    }
  }
  func release() {
    DispatchQueue.main.async {
      guard let previous = self.previous else { return }
      UIApplication.shared.isIdleTimerDisabled = previous
      self.previous = nil
    }
  }
}
