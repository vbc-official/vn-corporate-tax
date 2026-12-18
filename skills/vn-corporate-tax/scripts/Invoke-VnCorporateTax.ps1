<#
.SYNOPSIS
PowerShell wrapper for Vietnam Corporate Tax 2026 & HTKK/eTax XML scripts.
#>
[CmdletBinding()]
param(
    [ValidateSet('Calendar', 'Vat', 'Pit', 'Cit', 'Ingest', 'ExportXml', 'ValidateXml', 'Tvan')]
    [string]$Task = 'Calendar',
    [string]$InputFile = '',
    [string]$ProfileFile = '',
    [string]$OutputFile = '',
    [string]$Form = '01/GTGT',
    [string]$Period = 'Q4/2026'
)

$ErrorActionPreference = 'Stop'
$ScriptsDir = $PSScriptRoot

switch ($Task) {
    'Calendar' {
        $scriptPath = Join-Path $ScriptsDir 'tax-calendar.cjs'
        node $scriptPath
    }
    'Vat' {
        if (-not $InputFile) { throw "Provide -InputFile to invoices CSV/JSON." }
        $scriptPath = Join-Path $ScriptsDir 'vat-reconcile.cjs'
        node $scriptPath --invoices $InputFile
    }
    'Pit' {
        if (-not $InputFile) { throw "Provide -InputFile to payroll CSV/JSON." }
        $scriptPath = Join-Path $ScriptsDir 'pit-payroll-calc.cjs'
        node $scriptPath --payroll $InputFile
    }
    'Cit' {
        if (-not $InputFile) { throw "Provide -InputFile to tax-profile JSON." }
        $scriptPath = Join-Path $ScriptsDir 'cit-estimator.cjs'
        node $scriptPath --help
    }
    'Ingest' {
        if (-not $InputFile -or -not $ProfileFile) { throw "Provide -InputFile (XML/ZIP) and -ProfileFile." }
        $scriptPath = Join-Path $ScriptsDir 'gdt_einvoice_ingest.py'
        python $scriptPath --input $InputFile --profile $ProfileFile
    }
    'ExportXml' {
        if (-not $ProfileFile -or -not $OutputFile) { throw "Provide -ProfileFile and -OutputFile." }
        $scriptPath = Join-Path $ScriptsDir 'htkk_xml_exporter.py'
        python $scriptPath --form $Form --profile $ProfileFile --period $Period --invoices $InputFile --output $OutputFile
    }
    'ValidateXml' {
        if (-not $InputFile) { throw "Provide -InputFile to XML declaration." }
        $scriptPath = Join-Path $ScriptsDir 'htkk_xml_validator.cjs'
        node $scriptPath --xml $InputFile
    }
    'Tvan' {
        $scriptPath = Join-Path $ScriptsDir 'tvan_einvoice_connector.ts'
        node $scriptPath --action sync-invoices --provider sinvoice --mode mock
    }
}
