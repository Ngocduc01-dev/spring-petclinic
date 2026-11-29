param(
  [ValidateSet('k6', 'vegeta')]
  [string]$Tool = 'k6',
  [ValidateSet('01_baseline', '02_bench_20', '03_nfr01_55', '04_nfr01_110', '05_nfr02_step')]
  [string]$Test = '01_baseline',
  [switch]$Quick,
  [switch]$UpOnly
)

$ErrorActionPreference = 'Stop'
$nfrDir = Split-Path -Parent $PSScriptRoot
Push-Location $nfrDir
try {
  New-Item -ItemType Directory -Force -Path 'runs\demo' | Out-Null

  Write-Host '== Khoi dong stack demo: PetClinic (1 vCPU/1 GiB) + Pushgateway + Prometheus + Grafana =='
  docker compose --profile demo up -d --wait pushgateway prometheus grafana
  docker compose up -d --force-recreate --wait petclinic

  Write-Host '>>> Grafana Dashboard 1 (NFR k6):          http://localhost:3000/d/petclinic-k6-live'
  Write-Host '>>> Grafana Dashboard 2 (HTTP Latency):    http://localhost:3000/d/petclinic-http-latency'
  Write-Host '>>> Grafana Dashboard 3 (Vegeta Live):     http://localhost:3000/d/petclinic-vegeta-live'

  if ($UpOnly) {
    Write-Host 'Stack da san sang. Hay chon bai test de chay.'
    return
  }

  if ($Tool -eq 'k6') {
    Write-Host '>>> k6 Web Dashboard:                      http://localhost:5665'
    $envList = @(
      '-e', 'K6_PROMETHEUS_RW_SERVER_URL=http://prometheus:9090/api/v1/write',
      '-e', 'K6_PROMETHEUS_RW_PUSH_INTERVAL=1s',
      '-e', 'K6_PROMETHEUS_RW_TREND_STATS=p(50),p(95),p(99),avg,max',
      '-e', 'K6_WEB_DASHBOARD=true',
      '-e', 'K6_WEB_DASHBOARD_HOST=0.0.0.0',
      '-e', "K6_WEB_DASHBOARD_EXPORT=/runs/demo/k6_${Test}.html",
      '-e', "OUT=/runs/demo/k6_${Test}.json"
    )
    if ($Quick) {
      if ($Test -eq '05_nfr02_step') {
        $envList += @('-e', 'WARM=10s', '-e', 'STAGE=15', '-e', 'RATES=60,90,110,130,140,150,160')
      } elseif ($Test -eq '01_baseline') {
        $envList += @('-e', 'WARM=15s', '-e', 'DURATION=45s')
      } else {
        $envList += @('-e', 'WARM=15s', '-e', 'DURATION=60s')
      }
    }
    Write-Host "== Chay k6: $Tool / $Test $(if ($Quick) {'(Che do Quick Demo)'} else {'(Thong so chuan)'}) =="
    docker compose run --rm --service-ports @envList k6 run -o experimental-prometheus-rw "/scripts/demo/k6/${Test}.js"
  } else {
    if ($Quick) {
      if ($Test -eq '05_nfr02_step') {
        $env:WARM_SEC = '10'; $env:STAGE_SEC = '15'; $env:RATES = '60,90,110,130,140,150,160'
      } elseif ($Test -eq '01_baseline') {
        $env:WARM_SEC = '15'; $env:DUR_SEC = '45'
      } else {
        $env:WARM_SEC = '15'; $env:DUR_SEC = '60'
      }
    } else {
      Remove-Item Env:WARM_SEC, Env:DUR_SEC, Env:STAGE_SEC, Env:RATES -ErrorAction SilentlyContinue
    }
    Write-Host "== Chay Vegeta: $Test $(if ($Quick) {'(Che do Quick Demo)'} else {'(Thong so chuan)'}) =="
    node ".\tools\demo\vegeta\${Test}.mjs"
  }
} finally {
  Pop-Location
}
