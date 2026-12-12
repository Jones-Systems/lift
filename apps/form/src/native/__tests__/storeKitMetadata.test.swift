import Foundation
import StoreKit

// Standalone macOS test linked with FormStoreKitMetadata.swift. No store session is opened.
@main
struct StoreKitMetadataTests {
  private struct Record: FormStoreKitRecord {
    let appBundleID: String
    let environment: AppStore.Environment
  }

  static func main() {
    let bundle = "invalid.example.synthetic"
    let sandbox = Record(appBundleID: bundle, environment: .sandbox)
    let verified = VerificationResult.verified(sandbox)
    let missing: VerificationResult<Record>? = nil
    precondition(FormStoreKitEnvironment(missing, bundleID: bundle) == .unknown)
    precondition(FormStoreKitEnvironment(.unverified(sandbox, .invalidSignature), bundleID: bundle) == .unknown)
    for bundleID in [nil, "", "invalid.example.other"] as [String?] {
      precondition(FormStoreKitEnvironment(verified, bundleID: bundleID) == .unknown)
    }
    let environments: [(AppStore.Environment, String)] = [
      (.sandbox, "Sandbox"), (.production, "Production"), (.xcode, "Xcode"),
      (AppStore.Environment(rawValue: "future"), "unknown")
    ]
    let product = [
      "id": "synthetic.month", "type": Product.ProductType.autoRenewable.rawValue,
      "displayName": "Monthly", "description": "Synthetic monthly access",
      "displayPrice": "12,30 €", "price": "12.3", "currencyCode": "EUR",
      "subscriptionPeriod": "month", "displayPeriod": "1 mois"
    ]
    var offer: [String: Any] = product
    offer["environment"] = "Sandbox"
    for (environment, expected) in environments {
      let record = Record(appBundleID: bundle, environment: environment)
      let evidence = FormStoreKitEnvironment(.verified(record), bundleID: bundle)
      precondition(evidence.permitsPurchase(canMakePayments: true, productID: "synthetic.month",
                                            expected: offer, refetched: product) == (environment == .sandbox))
      precondition(!evidence.permitsPurchase(canMakePayments: false, productID: "synthetic.month",
                                             expected: offer, refetched: product))
      let availability = evidence.availability(canMakePayments: true, configured: false)
      precondition(availability["environment"] as? String == expected)
      precondition(availability["available"] as? Bool == true)
      precondition(availability["reason"] as? String == "available")
      precondition(availability["configured"] as? Bool == false)
    }
    let evidence = FormStoreKitEnvironment(verified, bundleID: bundle)
    func allows(_ expected: [String: Any], _ fresh: [String: String]?) -> Bool {
      evidence.permitsPurchase(canMakePayments: true, productID: "synthetic.month",
                               expected: expected, refetched: fresh)
    }
    precondition(!allows(offer, nil))
    for field in offer.keys {
      var partial = offer
      partial.removeValue(forKey: field)
      precondition(!allows(partial, product))
    }
    var malformed = offer
    malformed["price"] = 12.3
    precondition(!allows(malformed, product))
    malformed = offer
    malformed["environment"] = "Production"
    precondition(!allows(malformed, product))
    let changes = [
      "id": "synthetic.year", "type": Product.ProductType.consumable.rawValue,
      "displayName": "Yearly", "description": "Other terms", "displayPrice": "€12.30",
      "price": "12.300000000000000001", "currencyCode": "USD",
      "subscriptionPeriod": "year", "displayPeriod": "1 month"
    ]
    for (field, value) in changes {
      var changed = product
      changed[field] = value
      precondition(!allows(offer, changed))
      if field == "id" || field == "type" {
        var matching = offer
        matching[field] = value
        precondition(!allows(matching, changed))
      }
    }
    let restricted = FormStoreKitEnvironment(verified, bundleID: bundle)
      .availability(canMakePayments: false, configured: true)
    precondition(restricted["available"] as? Bool == false)
    precondition(restricted["reason"] as? String == "payments_disabled")
    precondition(restricted["environment"] as? String == "Sandbox")
    precondition(restricted["configured"] as? Bool == true)

    let periods: [(Product.SubscriptionPeriod, String)] = [
      (.weekly, "week"), (.monthly, "month"), (.everyTwoMonths, "twoMonths"),
      (.everyThreeMonths, "threeMonths"), (.everySixMonths, "sixMonths"), (.yearly, "year")
    ]
    let french = Date.ComponentsFormatStyle(style: .wide, locale: Locale(identifier: "fr_FR"))
    let english = Date.ComponentsFormatStyle(style: .wide, locale: Locale(identifier: "en_US"))
    for (period, key) in periods {
      let localized = FormStoreKitPeriod(period, format: french)
      precondition(localized?.key == key)
      precondition(localized?.display == period.formatted(french))
      precondition(localized?.display != FormStoreKitPeriod(period, format: english)?.display)
    }
    precondition(FormStoreKitPeriod(.everyThreeDays, format: french) == nil)
    precondition(FormStoreKitPeriod(.everyTwoWeeks, format: french) == nil)
  }
}
