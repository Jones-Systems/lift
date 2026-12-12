import type { StoreKitProduct } from './storeKit.types';

export const billingPeriods = {
  week: 'per week', month: 'per month', twoMonths: 'every 2 months',
  threeMonths: 'every 3 months', sixMonths: 'every 6 months', year: 'per year',
} as const;

export function isStoreKitBundleId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 255 && /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value);
}

export function isStoreKitSubscription(product: StoreKitProduct): product is Required<StoreKitProduct> {
  return (!('environment' in product) || product.environment === 'Sandbox') &&
    (product.type === 'Auto-Renewable Subscription' || product.type === 'autoRenewable') &&
    typeof product.subscriptionPeriod === 'string' && Object.prototype.hasOwnProperty.call(billingPeriods, product.subscriptionPeriod) &&
    typeof product.price === 'string' && /^\d+(?:\.\d+)?$/.test(product.price) &&
    typeof product.currencyCode === 'string' && /^[A-Z]{3}$/.test(product.currencyCode) &&
    [product.displayName, product.description, product.displayPrice, product.displayPeriod].every(text => typeof text === 'string' && !!text.trim());
}
