export interface BreakEven {
  valid: boolean;
  contribution: number;
  margin: number;
  units: number;
  revenue: number;
}

export function breakEven(price: number, variableCost: number, fixedCost: number): BreakEven {
  const contribution = price - variableCost;
  if (price <= 0 || contribution <= 0) {
    return { valid: false, contribution, margin: price > 0 ? contribution / price : 0, units: 0, revenue: 0 };
  }
  const units = fixedCost <= 0 ? 0 : Math.ceil(fixedCost / contribution);
  return { valid: true, contribution, margin: contribution / price, units, revenue: units * price };
}

export function profitAt(units: number, price: number, variableCost: number, fixedCost: number): number {
  return units * (price - variableCost) - fixedCost;
}

export function unitsForTarget(price: number, variableCost: number, fixedCost: number, targetProfit: number): number | null {
  const c = price - variableCost;
  if (price <= 0 || c <= 0) return null;
  return Math.ceil((fixedCost + targetProfit) / c);
}
