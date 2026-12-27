// A 30-day planning scenario for a single active account per product.
// These inputs are local to the calculator. No subscription or invoice is changed.
export const forecastDefaults = Object.freeze({
  manager: 1000, host: 50, pay: 1000, fx: 3.5, margin: 70, dual: 0,
  plan: "current", monthly: 2.49, annual: 24, extra: null,
});

export const forecastBounds = Object.freeze({
  manager: [0, 1000000, 1], host: [0, 500, 1], pay: [0, 10000000, 1],
  fx: [0.1, 100, "any"], margin: [0, 95, 1], dual: [0, 100, 5],
  monthly: [0.01, 10000, 0.01], annual: [0.01, 10000, 0.01], extra: [0, 1000000000, 0.01],
});

export function forecast(values) {
  const { manager, host, pay, fx, margin, dual, plan, monthly, annual, extra } = values;
  if (!["current", "monthly", "annual"].includes(plan)) return null;
  for (const [name, [min, max, step]] of Object.entries(forecastBounds)) {
    if ((name === "extra" && extra === null) || (["monthly", "annual"].includes(name) && plan !== name)) continue;
    const value = values[name];
    if (!Number.isFinite(value) || value < min || value > max) return null;
    if (step !== "any" && Math.abs(Math.round(value / step) * step - value) > 1e-7) return null;
  }

  // Annual cash is shown separately. Monthly-equivalent revenue is credited once.
  const charged = Math.max(1, manager);
  const published = charged * 1.90;
  const prepaid = plan === "annual" ? charged * annual : null;
  const managerUsd = prepaid !== null ? prepaid / 12 : plan === "monthly" ? charged * monthly : published;
  const hostUsd = Math.max(6, Math.min(host, 14) * 6 + Math.min(Math.max(host - 14, 0), 35) * 5 + Math.max(host - 49, 0) * 4);
  const payIls = Math.max(4.90 * fx, pay * 0.50);
  const revenue = managerUsd + hostUsd + payIls / fx;
  const ratio = (100 - margin) / 100;
  const ceiling = revenue * ratio;
  const physical = manager + Math.round(manager * dual / 100);
  const requests = physical * 86400;
  const fees = requests * (0.40 + 0.75) / 1000000;
  const redis = 720 * 0.049;
  const shared = 720 * (0.025 + 0.006849315 + 3 * 0.001369863);
  const modeledCost = redis + fees + shared;
  const profit = extra === null ? null : revenue - modeledCost - extra;
  return {
    published, prepaid, managerUsd, hostUsd, payIls, revenue, ratio, ceiling,
    physical, requests, fees, redis, shared, modeledCost,
    managerRemaining: managerUsd * ratio - redis - fees,
    remaining: ceiling - modeledCost,
    profit, grossMargin: profit === null ? null : profit / revenue * 100,
  };
}
