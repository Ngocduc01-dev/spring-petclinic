param(
  [ValidateSet('baseline', 'op1')]
  [string]$Mode = 'baseline',
  [int]$Rate = 110,
  [string]$Warm = '15s',
  [string]$Dur = '60s'
)

$ErrorActionPreference = 'Stop'
$nfrDir = Split-Path -Parent $PSScriptRoot
Push-Location $nfrDir
try {
  New-Item -ItemType Directory -Force -Path 'runs\demo' | Out-Null

  Write-Host '== 1. Khoi dong PetClinic (1 vCPU / 1 GiB) + Prometheus + Grafana =='
  docker compose --profile demo up -d --wait prometheus grafana
  docker compose up -d --force-recreate --wait petclinic

  Write-Host '== 2. Kiem tra Actuator & gioi han container =='
  $health = Invoke-RestMethod 'http://localhost:8080/actuator/health'
  Write-Host ("Actuator: " + ($health | ConvertTo-Json -Compress))
  docker inspect -f 'Container={{.Name}} NanoCpus={{.HostConfig.NanoCpus}} Memory={{.HostConfig.Memory}}' petclinic

  Write-Host ''
  Write-Host '>>> Mo Grafana Live Dashboard tai: http://localhost:3000'
  Write-Host '>>> Mo k6 Web Dashboard tai:      http://localhost:5665'
  Write-Host ''

  $promArgs = @(
    '-e', 'K6_PROMETHEUS_RW_SERVER_URL=http://prometheus:9090/api/v1/write',
    '-e', 'K6_PROMETHEUS_RW_PUSH_INTERVAL=1s',
    '-e', 'K6_PROMETHEUS_RW_TREND_STATS=p(50),p(95),p(99),avg,max',
    '-e', 'K6_WEB_DASHBOARD=true',
    '-e', 'K6_WEB_DASHBOARD_HOST=0.0.0.0'
  )

  if ($Mode -eq 'baseline') {
    Write-Host '== 3. Chay do nen: 1 VU co dinh, 60s lam nong + 120s do =='
    docker compose run --rm --service-ports @promArgs `
      -e K6_WEB_DASHBOARD_EXPORT=/runs/demo/k6_baseline_report.html `
      -e OUT=/runs/demo/baseline_summary.json `
      k6 run -o experimental-prometheus-rw /scripts/baseline.js
    Write-Host '== Xong! Ket qua tai nfr/runs/demo/baseline_summary.json =='
  } else {
    Write-Host "== 3. Chay demo OP-1 tai ${Rate} req/s (${Warm} lam nong + ${Dur} do) =="
    docker compose run --rm --service-ports @promArgs `
      -e K6_WEB_DASHBOARD_EXPORT=/runs/demo/k6_op1_report.html `
      -e MODE=const -e "RATE=$Rate" -e "WARM=$Warm" -e "DURATION=$Dur" `
      -e OUT=/runs/demo/op1_summary.json `
      k6 run -o experimental-prometheus-rw /scripts/op1.js
    Write-Host '== Xong! Ket qua tai nfr/runs/demo/op1_summary.json =='
  }
} finally {
  Pop-Location
}
