import Foundation
import StoreKit

protocol FormStoreKitRecord {
  var appBundleID: String { get }
  var environment: AppStore.Environment { get }
}

extension AppTransaction: FormStoreKitRecord {
  var appBundleID: String { bundleID }
}

extension StoreKit.Transaction: FormStoreKitRecord {}

enum FormStoreKitEnvironment: String {
  case sandbox = "Sandbox"
  case production = "Production"
  case xcode = "Xcode"
  case unknown

  init<Record: FormStoreKitRecord>(_ result: VerificationResult<Record>?,
                                   bundleID: String? = Bundle.main.bundleIdentifier) {
    guard case .verified(let record)? = result, let bundleID, !bundleID.isEmpty,
          record.appBundleID == bundleID else {
      self = .unknown
      return
    }
    switch record.environment {
    case .sandbox: self = .sandbox
    case .production: self = .production
    case .xcode: self = .xcode
    default: self = .unknown
    }
  }

  static func current() async -> Self {
    Self(try? await AppTransaction.shared)
  }

  func permitsPurchase(canMakePayments: Bool, productID: String, expected: [String: Any],
                       refetched: [String: String]?) -> Bool {
    guard self == .sandbox, canMakePayments,
          var offer = expected as? [String: String],
          offer.removeValue(forKey: "environment") == rawValue,
          let refetched, refetched["id"] == productID,
          refetched["type"] == Product.ProductType.autoRenewable.rawValue,
          ["displayName", "description", "displayPrice", "price", "currencyCode", "subscriptionPeriod", "displayPeriod"]
            .allSatisfy({ refetched[$0]?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false })
    else { return false }
    // Compare the same projection used to render the offer, including decimal text and localized fields.
    return offer == refetched
  }

  // Payment restrictions and the app's signing environment are independent.
  // A verified sandbox can still restore purchases when payments are disabled.
  func availability(canMakePayments: Bool, configured: Bool) -> [String: Any] {
    ["available": canMakePayments, "reason": canMakePayments ? "available" : "payments_disabled",
     "configured": configured, "environment": rawValue]
  }
}

struct FormStoreKitPeriod {
  let key: String
  let display: String

  init?(_ period: Product.SubscriptionPeriod, format: Date.ComponentsFormatStyle) {
    switch period {
    case .weekly: key = "week"
    case .monthly: key = "month"
    case .everyTwoMonths: key = "twoMonths"
    case .everyThreeMonths: key = "threeMonths"
    case .everySixMonths: key = "sixMonths"
    case .yearly: key = "year"
    default: return nil
    }
    display = period.formatted(format)
    guard !display.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
  }
}

extension Product {
  var formMetadata: [String: String]? {
    var fields = ["id": id, "displayName": displayName, "description": description,
                  "displayPrice": displayPrice, "price": NSDecimalNumber(decimal: price).stringValue,
                  "currencyCode": priceFormatStyle.currencyCode, "type": type.rawValue]
    if type == .autoRenewable {
      guard let subscription,
            let period = FormStoreKitPeriod(subscription.subscriptionPeriod, format: subscriptionPeriodFormatStyle)
      else { return nil }
      fields["subscriptionPeriod"] = period.key
      fields["displayPeriod"] = period.display
    }
    return fields
  }
}
