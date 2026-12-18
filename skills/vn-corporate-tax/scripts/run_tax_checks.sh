#!/usr/bin/env bash
set -euo pipefail

SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CMD="${1:-calendar}"
shift || true

case "${CMD}" in
  calendar)
    node "${SCRIPTS_DIR}/tax-calendar.cjs" "$@"
    ;;
  vat)
    node "${SCRIPTS_DIR}/vat-reconcile.cjs" "$@"
    ;;
  pit)
    node "${SCRIPTS_DIR}/pit-payroll-calc.cjs" "$@"
    ;;
  cit)
    node "${SCRIPTS_DIR}/cit-estimator.cjs" "$@"
    ;;
  ingest)
    python3 "${SCRIPTS_DIR}/gdt_einvoice_ingest.py" "$@"
    ;;
  export-xml)
    python3 "${SCRIPTS_DIR}/htkk_xml_exporter.py" "$@"
    ;;
  validate-xml)
    node "${SCRIPTS_DIR}/htkk_xml_validator.cjs" "$@"
    ;;
  tvan)
    node "${SCRIPTS_DIR}/tvan_einvoice_connector.ts" "$@"
    ;;
  *)
    echo "Usage: bash run_tax_checks.sh <calendar|vat|pit|cit|ingest|export-xml|validate-xml|tvan> [args]"
    exit 1
    ;;
esac
