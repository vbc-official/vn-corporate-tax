<#
.SYNOPSIS
PowerShell wrapper for Vietnam Corporate Tax 2026 scripts.
#>
[CmdletBinding()]
param(
    [ValidateSet('Calendar', 'Vat', 'Pit', 'Cit')]
    [string]$Task = 'Calendar',
    [string]$InputFile = ''
)

$ErrorActionPreference = 'Stop'
$ScriptsDir = $PSScriptRoot

switch ($Task) {
    'Calendar' {
        $scriptPath = Join-Path $ScriptsDir 'tax-calendar.cjs'
        node $scriptPath
    }
    'Vat' {
        if (-not $InputFile) { throw "Provide -InputFile to invoices CSV." }
        $scriptPath = Join-Path $ScriptsDir 'vat-reconcile.cjs'
        node $scriptPath $InputFile
    }
    'Pit' {
        if (-not $InputFile) { throw "Provide -InputFile to payroll CSV." }
        $scriptPath = Join-Path $ScriptsDir 'pit-payroll-calc.cjs'
        node $scriptPath $InputFile
    }
    'Cit' {
        if (-not $InputFile) { throw "Provide -InputFile to tax-profile JSON." }
        $scriptPath = Join-Path $ScriptsDir 'cit-estimator.cjs'
        node $scriptPath $InputFile
    }
}
