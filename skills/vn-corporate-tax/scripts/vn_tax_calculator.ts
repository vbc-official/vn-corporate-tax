export interface PitCalculationResult {
  grossVnd: number;
  taxableIncomeVnd: number;
  pitPayableVnd: number;
  netIncomeVnd: number;
}

export interface CitCalculationResult {
  revenueVnd: number;
  taxableProfitVnd: number;
  citRate: 0.15 | 0.17 | 0.2;
  citPayableVnd: number;
}

const PERSONAL_DEDUCTION = 15_500_000;
const DEPENDENT_DEDUCTION = 6_200_000;

const PIT_BRACKETS: ReadonlyArray<{ ceiling: number; rate: number }> = [
  { ceiling: 10_000_000, rate: 0.05 },
  { ceiling: 30_000_000, rate: 0.1 },
  { ceiling: 60_000_000, rate: 0.2 },
  { ceiling: 100_000_000, rate: 0.3 },
  { ceiling: Number.MAX_SAFE_INTEGER, rate: 0.35 },
];

export function computePit2026(grossVnd: number, insuranceVnd = 0, dependents = 0): PitCalculationResult {
  const taxable = Math.max(0, grossVnd - insuranceVnd - PERSONAL_DEDUCTION - dependents * DEPENDENT_DEDUCTION);
  let tax = 0;
  let prev = 0;
  for (const b of PIT_BRACKETS) {
    if (taxable <= prev) break;
    tax += (Math.min(taxable, b.ceiling) - prev) * b.rate;
    prev = b.ceiling;
  }
  const pitPayableVnd = Math.round(tax);
  return {
    grossVnd,
    taxableIncomeVnd: taxable,
    pitPayableVnd,
    netIncomeVnd: grossVnd - insuranceVnd - pitPayableVnd,
  };
}

export function estimateCit2026(revenueVnd: number, taxableProfitVnd: number): CitCalculationResult {
  const citRate: 0.15 | 0.17 | 0.2 =
    revenueVnd <= 3_000_000_000 ? 0.15 : revenueVnd <= 50_000_000_000 ? 0.17 : 0.2;
  return {
    revenueVnd,
    taxableProfitVnd,
    citRate,
    citPayableVnd: Math.max(0, Math.round(taxableProfitVnd * citRate)),
  };
}

if (process.argv[1] && process.argv[1].endsWith("vn_tax_calculator.ts")) {
  const gross = Number(process.argv[2] ?? 35_000_000);
  const deps = Number(process.argv[3] ?? 1);
  console.log(JSON.stringify(computePit2026(gross, 0, deps), null, 2));
}
