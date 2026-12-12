import ExpoModulesCore
import UIKit
#if FORM_GOOGLE_SIGN_IN
import GoogleSignIn
#endif

public final class FormGoogleSignInView: ExpoView {
  let onPress = EventDispatcher()
  private var button: UIControl?

  var disabled = false {
    didSet {
      button?.isEnabled = !disabled
      if disabled {
        button?.accessibilityTraits.insert(.notEnabled)
      } else {
        button?.accessibilityTraits.remove(.notEnabled)
      }
    }
  }

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
#if FORM_GOOGLE_SIGN_IN
    guard GoogleProvisioning.current != nil else { return }
    let control = GIDSignInButton(frame: .zero)
    control.style = .wide
    control.addTarget(self, action: #selector(pressed), for: .touchUpInside)
    addSubview(control)
    button = control
#endif
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    guard let button else { return }
    button.frame = bounds
    button.center = CGPoint(x: bounds.midX, y: bounds.midY)
  }

  @objc private func pressed() {
    guard !disabled, button?.isEnabled == true else { return }
    onPress()
  }
}
