#!/usr/bin/env python3
"""2026 Vietnam corporate tax calculator suite (PIT 5 brackets, CIT 15/17/20%, VAT 5M cashless rule)."""

import argparse
import json
import sys
from typing import Dict, List, Tuple

PERSONAL_DEDUCTION_2026 = 15_500_000
DEPENDENT_DEDUCTION_2026 = 6_200_000
NON_CASH_VAT_THRESHOLD_VND = 5_000_000

PIT_BRACKETS_2026: List[Tuple[int, float]] = [
    (10_000_000, 0.05),
    (30_000_000, 0.10),
    (60_000_000, 0.20),
    (100_000_000, 0.30),
    (10**15, 0.35),
]


def calc_pit_2026(gross_vnd: int, insurance_vnd: int, dependents: int) -> Dict[str, int]:
    """Compute monthly 2026 PIT under 5-bracket schedule with 15.5M/6.2M deductions."""
    deductions = PERSONAL_DEDUCTION_2026 + dependents * DEPENDENT_DEDUCTION_2026 + insurance_vnd
    taxable = max(0, gross_vnd - deductions)
    tax = 0.0
    prev = 0
    for ceiling, rate in PIT_BRACKETS_2026:
        if taxable <= prev:
            break
        slice_amt = min(taxable, ceiling) - prev
        tax += slice_amt * rate
        prev = ceiling
    return {
        "grossVnd": gross_vnd,
        "taxableIncomeVnd": taxable,
        "pitPayableVnd": round(tax),
        "netIncomeVnd": gross_vnd - insurance_vnd - round(tax),
    }


def estimate_cit_2026(revenue_vnd: int, taxable_profit_vnd: int, sme_exempt_year: int = 0) -> Dict[str, object]:
    """Estimate 2026 CIT rate tier (15% <= 3B, 17% <= 50B, 20% > 50B) and NQ 198/2025/QH15 SME 3-yr exemption."""
    if revenue_vnd <= 3_000_000_000:
        rate = 0.15
    elif revenue_vnd <= 50_000_000_000:
        rate = 0.17
    else:
        rate = 0.20
    exempt = sme_exempt_year in (1, 2, 3)
    payable = 0 if exempt else max(0, round(taxable_profit_vnd * rate))
    return {
        "revenueVnd": revenue_vnd,
        "taxableProfitVnd": taxable_profit_vnd,
        "citRate": rate,
        "sme3YearExemptApplied": exempt,
        "citPayableVnd": payable,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Vietnam 2026 Corporate Tax Suite")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_pit = sub.add_parser("pit", help="Calculate 2026 monthly PIT")
    p_pit.add_argument("--gross", type=int, required=True)
    p_pit.add_argument("--insurance", type=int, default=0)
    p_pit.add_argument("--dependents", type=int, default=0)

    p_cit = sub.add_parser("cit", help="Estimate 2026 CIT")
    p_cit.add_argument("--revenue", type=int, required=True)
    p_cit.add_argument("--profit", type=int, required=True)
    p_cit.add_argument("--sme-year", type=int, default=0)

    args = parser.parse_args()
    if args.cmd == "pit":
        print(json.dumps(calc_pit_2026(args.gross, args.insurance, args.dependents), indent=2))
        return 0
    if args.cmd == "cit":
        print(json.dumps(estimate_cit_2026(args.revenue, args.profit, args.sme_year), indent=2))
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
