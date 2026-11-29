// Bài 2 (Vegeta): Kiểm thử chuẩn (OP-1, 20 req/s, 60s warmup + 300s measure)
import { runVegetaDemo } from '../_shared/vegeta_runner.mjs';

runVegetaDemo({
  testName: '02_bench_20',
  mode: 'const',
  isBaseline: false,
  rate: 20,
  workers: 20,
  maxWorkers: 100,
  warmSec: 60,
  measureSec: 300
});
