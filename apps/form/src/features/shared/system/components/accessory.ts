// How far the tab bar's accessory slot tucks behind the capsule. The bar provides it; an accessory that wants
// its content to stay clear of the capsule (the workout strip) adds that much padding below its content.
import { createContext, useContext } from 'react';

export const AccessoryTuckContext = createContext(0);

export function useAccessoryTuck(): number {
  return useContext(AccessoryTuckContext);
}
