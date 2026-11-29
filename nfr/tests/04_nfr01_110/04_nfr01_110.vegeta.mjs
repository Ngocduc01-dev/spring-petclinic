// Bài 4 (Vegeta): NFR-PERF-01 Tải cao điểm (OP-1, 110 req/s, 60s warmup + 300s measure)
import { runVegetaDemo } from '../_shared/vegeta_runner.mjs';

runVegetaDemo({
  testName: '04_nfr01_110',
  mode: 'const',
  isBaseline: false,
  rate: 110,
  workers: 110,
  maxWorkers: 400,
  warmSec: 60,
  measureSec: 300
});
