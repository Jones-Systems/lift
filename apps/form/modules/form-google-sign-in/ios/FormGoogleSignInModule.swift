import ExpoModulesCore
import UIKit
#if FORM_GOOGLE_SIGN_IN
import GoogleSignIn
#endif

public final class FormGoogleSignInModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FormGoogleSignIn")

    Function("isAvailable") {
      GoogleProvisioning.current != nil
    }

    AsyncFunction("requestIdentity") { (nonce: String, promise: Promise) in
#if FORM_GOOGLE_SIGN_IN
      DispatchQueue.main.async { [weak self] in
        GoogleIdentityFlow.start(
          nonce: nonce,
          presenter: self?.appContext?.utilities?.currentViewController(),
          promise: promise
        )
      }
#else
      promise.reject("google_unavailable", "Google sign-in is unavailable.")
#endif
    }

    View(FormGoogleSignInView.self) {
      Events("onPress")
      Prop("disabled", false) { (view: FormGoogleSignInView, disabled: Bool) in
        view.disabled = disabled
      }
    }
  }
}

struct GoogleProvisioning {
  let iosClientID: String
  let webClientID: String
  let scheme: String

#if FORM_GOOGLE_SIGN_IN
  static let current: GoogleProvisioning? = {
    let info = Bundle.main.infoDictionary
    let pattern = #"\A[0-9]{1,20}-[a-z0-9]{1,42}\.apps\.googleusercontent\.com\z"#
    guard info?["FormGoogleSignIn"] as? Bool == true,
          let ios = info?["GIDClientID"] as? String,
          let web = info?["GIDServerClientID"] as? String,
          ios.range(of: pattern, options: .regularExpression) != nil,
          web.range(of: pattern, options: .regularExpression) != nil,
          ios != web, ios.split(separator: "-").first == web.split(separator: "-").first,
          let types = info?["CFBundleURLTypes"] as? [[String: Any]] else { return nil }

    // The SDK raises an Objective-C exception if the reversed iOS scheme is missing.
    let scheme = ios.split(separator: ".").reversed().joined(separator: ".")
    guard types.contains(where: { ($0["CFBundleURLSchemes"] as? [String])?.contains(scheme) == true })
    else { return nil }
    return GoogleProvisioning(iosClientID: ios, webClientID: web, scheme: scheme)
  }()
#else
  static let current: GoogleProvisioning? = nil
#endif
}

public final class FormGoogleSignInSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
#if FORM_GOOGLE_SIGN_IN
    guard GoogleIdentityFlow.acceptsCallback, let config = GoogleProvisioning.current,
          url.scheme?.lowercased() == config.scheme else { return false }
    return GIDSignIn.sharedInstance.handle(url)
#else
    return false
#endif
  }
}

#if FORM_GOOGLE_SIGN_IN
@MainActor
private final class GoogleIdentityFlow: NSObject {
  // GoogleSignIn 10.1.0 looks up the completion on its singleton when the flow
  // finishes. signOut() clears credentials but cannot cancel that flow. Keep
  // ownership until the SDK returns, even if Form has stopped waiting (#578).
  private static var owner: GoogleIdentityFlow?
  static var acceptsCallback: Bool { owner?.promise != nil }
  private var promise: Promise?
  private var deadline: DispatchWorkItem?

  private init(promise: Promise) {
    self.promise = promise
    super.init()
  }

  private func observeInterruption() {
    // The normal system sign-in prompt can itself make the app inactive.
    for name in [UIApplication.didEnterBackgroundNotification,
                 UIApplication.protectedDataWillBecomeUnavailableNotification] {
      NotificationCenter.default.addObserver(self, selector: #selector(interrupted(_:)), name: name, object: nil)
    }
    let expiry = DispatchWorkItem { [weak self] in self?.interrupt() }
    deadline = expiry
    // A server challenge is only valid for five minutes.
    DispatchQueue.main.asyncAfter(deadline: .now() + 300, execute: expiry)
  }

  @objc private func interrupted(_ notification: Notification) {
    interrupt()
  }

  private func interrupt() {
    guard Self.owner === self else { return }
    takePromise()?.reject("google_interrupted", "Google sign-in was interrupted.")
  }

  private func takePromise() -> Promise? {
    let pending = promise
    promise = nil
    deadline?.cancel()
    deadline = nil
    NotificationCenter.default.removeObserver(self)
    return pending
  }

  static func start(nonce: String, presenter: UIViewController?, promise: Promise) {
    if let owner {
      if owner.promise == nil {
        promise.reject("google_interrupted", "Google sign-in was interrupted.")
      } else {
        promise.reject("google_busy", "A Google sign-in is already in progress.")
      }
      return
    }
    guard let config = GoogleProvisioning.current, let presenter,
          UIApplication.shared.isProtectedDataAvailable,
          presenter.viewIfLoaded?.window?.windowScene?.activationState == .foregroundActive else {
      promise.reject("google_unavailable", "Google sign-in is unavailable.")
      return
    }
    guard nonce.utf8.count == 43,
          nonce.range(of: #"^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$"#, options: .regularExpression) != nil else {
      promise.reject("invalid_google_challenge", "Invalid Google sign-in challenge.")
      return
    }

    let attempt = GoogleIdentityFlow(promise: promise)
    owner = attempt
    attempt.observeInterruption()
    let sdk = GIDSignIn.sharedInstance
    sdk.configuration = GIDConfiguration(clientID: config.iosClientID, serverClientID: config.webClientID)
    // Google includes this exact challenge in the ID token. The server verifies and consumes it.
    sdk.signIn(withPresenting: presenter, hint: nil, additionalScopes: nil, nonce: nonce) { [weak attempt] result, error in
      guard let attempt, Self.owner === attempt else { return }
      let pending = attempt.takePromise()
      var token: String?
      if let user = result?.user, sdk.currentUser === user {
        if pending != nil { token = user.idToken?.tokenString }
        // Form owns the session. Clear only this SDK user, even after a late success.
        sdk.signOut()
      }
      Self.owner = nil
      guard let pending else { return }
      if let error {
        if (error as? GIDSignInError)?.code == .canceled {
          pending.resolve()
        } else {
          pending.reject("google_sign_in_failed", "Google sign-in failed.")
        }
        return
      }
      guard let token, !token.isEmpty, token.utf8.count <= 16_000 else {
        pending.reject("invalid_google_response", "Google sign-in returned no usable identity proof.")
        return
      }
      pending.resolve(token)
    }
  }
}
#endif
