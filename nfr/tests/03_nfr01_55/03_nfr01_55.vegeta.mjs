// Bài 3 (Vegeta): NFR-PERF-01 Tải bình thường (OP-1, 55 req/s, 60s warmup + 300s measure)
import { runVegetaDemo } from '../_shared/vegeta_runner.mjs';

runVegetaDemo({
  testName: '03_nfr01_55',
  mode: 'const',
  isBaseline: false,
  rate: 55,
  workers: 55,
  maxWorkers: 200,
  warmSec: 60,
  measureSec: 300
});
