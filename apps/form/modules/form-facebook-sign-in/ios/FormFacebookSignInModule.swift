import ExpoModulesCore
import UIKit
#if FORM_FACEBOOK_SIGN_IN
import FBSDKCoreKit
import FBSDKLoginKit
#endif

public final class FormFacebookSignInModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FormFacebookSignIn")

    Function("isAvailable") {
      FacebookProvisioning.scheme != nil
    }

    AsyncFunction("requestIdentity") { (nonce: String, promise: Promise) in
#if FORM_FACEBOOK_SIGN_IN
      DispatchQueue.main.async { [weak self] in
        FacebookIdentityFlow.start(
          nonce: nonce,
          presenter: self?.appContext?.utilities?.currentViewController(),
          promise: promise
        )
      }
#else
      promise.reject("facebook_unavailable", "Facebook sign-in is unavailable.")
#endif
    }
  }
}

private enum FacebookProvisioning {
#if FORM_FACEBOOK_SIGN_IN
  // Meta can raise Objective-C exceptions for missing client settings or a
  // missing redirect scheme. Check the built plist before touching the SDK.
  static let scheme: String? = {
    let disabled = [
      "FacebookAutoLogAppEventsEnabled", "FacebookAdvertiserIDCollectionEnabled",
      "FacebookSKAdNetworkReportEnabled", "FacebookCodelessDebugLogEnabled",
      "FBSDKAemAutoSetupEnabled", "FBSDKAutoAppLinkEnabled",
      "FBSDKAutoLogMetaDataEnabled", "FBSDKAutoLogProductImprovementEnabled",
    ]
    guard let info = Bundle.main.infoDictionary,
          info["FormFacebookSignIn"] as? Bool == true,
          let appID = info["FacebookAppID"] as? String,
          appID.range(of: #"\A[1-9][0-9]{0,19}\z"#, options: .regularExpression) != nil,
          let client = info["FacebookClientToken"] as? String,
          client.range(of: #"\A[0-9a-fA-F]{32}\z"#, options: .regularExpression) != nil,
          let name = info["FacebookDisplayName"] as? String, !name.isEmpty,
          info["FacebookUrlSchemeSuffix"] == nil, info["FacebookDomainPart"] == nil,
          disabled.allSatisfy({ info[$0] as? Bool == false }),
          (info["FacebookLoggingBehavior"] as? [String])?.isEmpty == true,
          let types = info["CFBundleURLTypes"] as? [[String: Any]] else { return nil }
    let scheme = "fb\(appID)"
    let schemes = types.flatMap { $0["CFBundleURLSchemes"] as? [String] ?? [] }
    guard schemes.contains(scheme), !schemes.contains("fbapi"),
          !schemes.contains("fb-messenger-share-api") else { return nil }
    return scheme
  }()
#else
  static let scheme: String? = nil
#endif
}

public final class FormFacebookSignInSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
#if FORM_FACEBOOK_SIGN_IN
    guard FacebookIdentityFlow.acceptsCallback, let scheme = FacebookProvisioning.scheme,
          url.scheme == scheme, url.host == "authorize" else { return false }
    return ApplicationDelegate.shared.application(app, open: url, options: options)
#else
    return false
#endif
  }
}

#if FORM_FACEBOOK_SIGN_IN
@MainActor
private final class FacebookIdentityFlow: NSObject {
  private static var owner: FacebookIdentityFlow?
  static var acceptsCallback: Bool { owner?.promise != nil }

  private let manager = LoginManager()
  private var promise: Promise?
  private var deadline: DispatchWorkItem?

  private init(promise: Promise) {
    self.promise = promise
    super.init()
  }

  static func start(nonce: String, presenter: UIViewController?, promise: Promise) {
    guard owner == nil else {
      promise.reject("facebook_interrupted", "A Facebook sign-in is already in progress.")
      return
    }
    guard FacebookProvisioning.scheme != nil, let presenter,
          UIApplication.shared.isProtectedDataAvailable,
          presenter.viewIfLoaded?.window?.windowScene?.activationState == .foregroundActive else {
      promise.reject("facebook_unavailable", "Facebook sign-in is unavailable.")
      return
    }
    guard nonce.utf8.count == 43,
          nonce.range(of: #"\A[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]\z"#, options: .regularExpression) != nil else {
      promise.reject("invalid_facebook_challenge", "Invalid Facebook sign-in challenge.")
      return
    }

    // Initialize only on a user request. Persisted SDK settings can override
    // Info.plist, so also turn off collection in the initialized SDK.
    ApplicationDelegate.shared.initializeSDK()
    // SDK 19.1 records an AEM opt-out event separately from automatic app
    // events. Form never requests an event flush.
    AppEvents.shared.flushBehavior = .explicitOnly
    let settings = Settings.shared
    settings.loggingBehaviors = []
    settings.isAutoLogAppEventsEnabled = false
    settings.isAdvertiserIDCollectionEnabled = false
    settings.isSKAdNetworkReportEnabled = false
    settings.isCodelessDebugLogEnabled = false
    settings.isMetaDataCollectionEnabled = false
    settings.isAutoLogProductImprovementEnabled = false
    settings.isEventDataUsageLimited = true

    let attempt = FacebookIdentityFlow(promise: promise)
    attempt.manager.logOut()
    guard let configuration = LoginConfiguration(
      permissions: ["email"] as [String], tracking: .limited, nonce: nonce, appSwitch: .disabled
    ) else {
      promise.reject("invalid_facebook_challenge", "Invalid Facebook sign-in challenge.")
      return
    }
    owner = attempt
    attempt.observeInterruption()
    attempt.manager.logIn(viewController: presenter, configuration: configuration) { [weak attempt] result in
      DispatchQueue.main.async { [weak attempt] in attempt?.finish(result, nonce: nonce) }
    }
  }

  private func observeInterruption() {
    for name in [UIApplication.didEnterBackgroundNotification,
                 UIApplication.protectedDataWillBecomeUnavailableNotification] {
      NotificationCenter.default.addObserver(self, selector: #selector(interrupted(_:)), name: name, object: nil)
    }
    let expiry = DispatchWorkItem { [weak self] in self?.interrupt() }
    deadline = expiry
    DispatchQueue.main.asyncAfter(deadline: .now() + 300, execute: expiry)
  }

  @objc private func interrupted(_ notification: Notification) {
    interrupt()
  }

  private func interrupt() {
    // logOut clears local tokens but cannot cancel the SDK's browser session.
    // Keep ownership until completion so a late success is also logged out.
    guard Self.owner === self else { return }
    manager.logOut()
    takePromise()?.reject("facebook_interrupted", "Facebook sign-in was interrupted.")
  }

  private func takePromise() -> Promise? {
    let pending = promise
    promise = nil
    deadline?.cancel()
    deadline = nil
    NotificationCenter.default.removeObserver(self)
    return pending
  }

  private func finish(_ result: LoginResult, nonce: String) {
    guard Self.owner === self else { return }
    let pending = takePromise()
    // The Swift result's token is an access token. Limited Login puts the
    // authentication proof in the SDK wallet before invoking the callback.
    let proof = AuthenticationToken.current
    manager.logOut()
    Self.owner = nil
    guard let pending else { return }
    switch result {
    case .cancelled:
      pending.resolve()
    case .success(_, _, nil):
      guard let proof, proof.nonce == nonce, !proof.tokenString.isEmpty,
            proof.tokenString.utf8.count <= 16_000 else {
        pending.reject("invalid_facebook_response", "Facebook sign-in returned no usable identity proof.")
        return
      }
      pending.resolve(proof.tokenString)
    default:
      pending.reject("facebook_sign_in_failed", "Facebook sign-in failed.")
    }
  }
}
#endif
