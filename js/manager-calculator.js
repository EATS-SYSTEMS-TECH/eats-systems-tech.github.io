/* WIFIGATE Manager price calculator (marketing display only, USD before tax).
   Prices follow the plan cards: $1.90 per system with a $1.90 monthly minimum,
   the first three organizations free, then $1 per organization. */
(() => {
  const card = document.querySelector("[data-manager-calculator]");
  if (!card) return;
  const inputs = Object.fromEntries([...card.querySelectorAll("[data-calc-input]")].map(input => [input.dataset.calcInput, input]));
  const outputs = Object.fromEntries([...card.querySelectorAll("[data-calc-output]")].map(output => [output.dataset.calcOutput, output]));
  const total = card.querySelector("[data-calc-total]");
  const systemsLine = card.querySelector("[data-calc-systems]");
  const organizationsLine = card.querySelector("[data-calc-organizations]");
  if (!inputs.systems || !inputs.organizations || !total || !systemsLine || !organizationsLine) return;
  const usd = cents => `$${(cents / 100).toFixed(2)}`;
  const count = input => Math.max(0, Math.round(Number(input.value) || 0));
  const update = () => {
    const systems = count(inputs.systems), organizations = count(inputs.organizations);
    const systemCents = Math.max(190, systems * 190), extra = Math.max(0, organizations - 3);
    outputs.systems.textContent = String(systems);
    outputs.organizations.textContent = String(organizations);
    total.textContent = usd(systemCents + extra * 100);
    systemsLine.textContent = systems ? card.dataset.systemsLine.replace("{n}", String(systems)) : card.dataset.minimumLine;
    organizationsLine.textContent = extra ? card.dataset.paidOrganizations.replace("{n}", String(extra)) : card.dataset.freeOrganizations;
  };
  for (const input of Object.values(inputs)) input.addEventListener("input", update);
  update();
})();
