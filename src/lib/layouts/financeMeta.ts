import type { FinanceKind } from '@/types';

/** Which inputs each financial calculation uses. Kept separate from scenes.ts so the layout registry can use it without an import cycle. */
export const FINANCE_META: Record<FinanceKind, { label: string; fields: ('price' | 'variableCost' | 'fixedCost' | 'targetProfit' | 'items')[]; itemsLabel?: string }> = {
  investment: { label: 'Investment breakdown', fields: ['items'], itemsLabel: 'Investment items (₹)' },
  unit_economics: { label: 'Unit economics', fields: ['price', 'items'], itemsLabel: 'Cost per unit items (₹)' },
  price_vs_cost: { label: 'Selling price vs cost', fields: ['price', 'variableCost'] },
  gross_margin: { label: 'Gross margin', fields: ['price', 'variableCost'] },
  opex: { label: 'Monthly operating expenses', fields: ['items'], itemsLabel: 'Monthly expenses (₹)' },
  revenue_profit: { label: 'Revenue vs profit', fields: ['price', 'variableCost', 'fixedCost', 'items'], itemsLabel: 'Monthly volumes (units)' },
  break_even: { label: 'Break-even quantity', fields: ['price', 'variableCost', 'fixedCost'] },
  sales_target: { label: 'Monthly sales target', fields: ['price', 'variableCost', 'fixedCost', 'targetProfit'] },
  scenarios: { label: 'Profit scenarios', fields: ['price', 'variableCost', 'fixedCost', 'items'], itemsLabel: 'Scenarios — monthly units' },
};

export const FINANCE_KINDS = Object.keys(FINANCE_META) as FinanceKind[];
