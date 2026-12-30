import { unitPrice } from "./shop-prices.js";

// Local 30-day example. No orders, cached bills or customer prices are updated.
export const forecastDefaults = Object.freeze({
  sales: 0, price: unitPrice("wifigate-private-home"), unitCost: null,
  manager: 1000, host: 50, pay: 1000, fx: 3.5, margin: 70, dual: 0,
  plan: "current", monthly: 2.49, annual: 24,
  managerCost: 0, payCost: 0, hostCost: 0, extra: 0,
  // Planning assumptions until the card processor quotes its real fees.
  customers: 200, feePercent: 3, feeFixed: 0.35,
});

const costRange = [0, 1000000000, 0.01];
// Planning volumes are independent of the batch sizes used by production services.
const volume = Object.freeze([0, null, 1]);
export const forecastBounds = Object.freeze({
  sales: [0, 1000000, 1], price: [0, 1000000, 0.01], unitCost: [0, 1000000, 0.01],
  manager: volume, host: volume, pay: volume,
  fx: [0.1, 100, "any"], margin: [0, 95, 1], dual: [0, 100, 5],
  monthly: [0.01, 10000, 0.01], annual: [0.01, 10000, 0.01],
  managerCost: costRange, payCost: costRange, hostCost: costRange, extra: costRange,
  customers: Object.freeze([1, null, 1]), feePercent: [0, 20, 0.01], feeFixed: [0, 100, 0.01],
});

export function forecast(values) {
  const { sales, price, unitCost, manager, host, pay, fx, margin, dual, plan, monthly, annual,
    managerCost, payCost, hostCost, extra, customers, feePercent, feeFixed } = values;
  if (!["current", "monthly", "annual"].includes(plan)) return null;
  for (const [name, [min, max, step]] of Object.entries(forecastBounds)) {
    if (name === "unitCost" && sales === 0 && unitCost === null) continue;
    if (["monthly", "annual"].includes(name) && plan !== name) continue;
    const value = values[name];
    if (!Number.isFinite(value) || value < min || (max !== null && value > max)) return null;
    if (step === 1 && !Number.isSafeInteger(value)) return null;
    if (step !== "any" && Math.abs(Math.round(value / step) * step - value) > 1e-7) return null;
  }

  const salesUsd = sales * price;
  // Annual cash is shown separately. Include only one month in the forecast.
  // Each pair contributes one extra physical controller. The same count drives
  // list, custom and prepaid revenue as well as polling. Only revenue has a minimum.
  const physical = manager + Math.round(manager * dual / 100);
  if (!Number.isSafeInteger(physical)) return null;
  const charged = Math.max(1, physical);
  const published = charged * 2.49;
  const prepaid = plan === "annual" ? charged * annual : null;
  const managerUsd = prepaid !== null ? prepaid / 12 : plan === "monthly" ? charged * monthly : published;
  const hostUsd = Math.max(6, Math.min(host, 14) * 6 + Math.min(Math.max(host - 14, 0), 35) * 5 + Math.max(host - 49, 0) * 4);
  const payIls = Math.max(4.90 * fx, pay * 0.50);
  const payUsd = payIls / fx;
  const revenue = salesUsd + managerUsd + hostUsd + payUsd;
  const ratio = (100 - margin) / 100;
  const ceiling = revenue * ratio;
  const requests = physical * 86400;
  const fees = requests * (0.40 + 0.75) / 1000000;
  const redis = 720 * 0.049;
  const shared = 720 * (0.025 + 0.006849315 + 3 * 0.001369863);
  const modeledCost = redis + fees + shared;
  // One card charge per unit sold, and one monthly charge per paying customer
  // for Manager and Host together. The business using Pay bears its own fees.
  const salesProcessing = salesUsd * feePercent / 100 + sales * feeFixed;
  const subscriptions = managerUsd + hostUsd;
  const subscriptionProcessing = subscriptions * feePercent / 100 + customers * feeFixed;
  const processing = salesProcessing + subscriptionProcessing;
  const costs = {
    sales: sales * (unitCost ?? 0) + salesProcessing,
    manager: redis + fees + managerCost + subscriptionProcessing * managerUsd / subscriptions,
    pay: payCost, host: hostCost + subscriptionProcessing * hostUsd / subscriptions,
  };
  const contributions = {
    sales: salesUsd - costs.sales, manager: managerUsd - costs.manager,
    pay: payUsd - costs.pay, host: hostUsd - costs.host,
  };
  // Shared costs have no allocation key. Deduct once across the four streams.
  const totalCost = modeledCost + processing + sales * (unitCost ?? 0) + managerCost + payCost + hostCost + extra;
  const profit = revenue - totalCost;
  return {
    published, prepaid, salesUsd, managerUsd, hostUsd, payIls, payUsd, revenue, ratio, ceiling,
    physical, charged, requests, fees, redis, shared, modeledCost, processing, costs, contributions, totalCost,
    managerRemaining: managerUsd * ratio - costs.manager,
    remaining: ceiling - totalCost,
    profit, grossMargin: profit / revenue * 100,
  };
}
