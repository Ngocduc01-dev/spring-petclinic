// Bài 5 (Vegeta): NFR-PERF-02 Bậc thang (OP-1, 60 -> 240 req/s, mỗi bậc 60s)
import { runVegetaDemo } from '../_shared/vegeta_runner.mjs';

runVegetaDemo({
  testName: '05_nfr02_step',
  mode: 'step',
  isBaseline: false,
  rates: [60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240],
  stageSec: 60,
  warmSec: 60
});
