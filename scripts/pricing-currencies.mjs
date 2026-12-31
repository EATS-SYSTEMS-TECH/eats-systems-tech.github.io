// Marketing plans keep their separate USD display policy.
export { LOCAL_CURRENCY } from "../js/shop-defaults.js";
// Owner decision 2026-11-15: USD only for now; add 'ILS' back to show the selector.
export const VISIBLE_CURRENCIES = Object.freeze(['USD']);
export const defaultPricingCurrency = locale => VISIBLE_CURRENCIES.includes('ILS') && locale === 'he' ? 'ILS' : 'USD';
