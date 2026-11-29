// Bài 1 (Vegeta): Đo nền tương đương 1 worker tuần tự (10 req/s, 1 worker, 60s warmup + 120s measure)
import { runVegetaDemo } from '../_shared/vegeta_runner.mjs';

runVegetaDemo({
  testName: '01_baseline',
  mode: 'const',
  isBaseline: true,
  rate: 10,
  workers: 1,
  maxWorkers: 1,
  warmSec: 60,
  measureSec: 120
});
