// Bài 5: NFR-PERF-02 Kiểm thử quá tải bậc thang (OP-1, 60 -> 240 req/s, 60s/bậc)
import { runOp1Step } from '../_shared/op1_common.js';

const WARM = __ENV.WARM || '60s';
const STAGE = parseInt(__ENV.STAGE || '60', 10);
const RATES = (__ENV.RATES || '60,70,80,90,100,110,120,130,140,150,160,170,180,190,200,210,220,230,240').split(',').map(Number);

const warmSec = parseInt(WARM, 10);
const scenarios = {
  warm: { executor: 'constant-arrival-rate', rate: 10, timeUnit: '1s', duration: WARM, preAllocatedVUs: 10, maxVUs: 100, tags: { stage: 'warm' } }
};
const thresholds = {};
RATES.forEach((r, idx) => {
  const s = `r${r}`;
  scenarios[s] = {
    executor: 'constant-arrival-rate',
    rate: r,
    timeUnit: '1s',
    duration: `${STAGE}s`,
    startTime: `${warmSec + idx * STAGE}s`,
    preAllocatedVUs: Math.min(r, 200),
    maxVUs: 400,
    tags: { stage: s }
  };
  for (const t of ['T1', 'T2', 'T3']) thresholds[`rt_${t}{stage:${s}}`] = ['max>=0'];
  thresholds[`bad_requests{stage:${s}}`] = ['count>=0'];
  thresholds[`http_reqs{stage:${s}}`] = ['count>=0'];
  thresholds[`dropped_iterations{scenario:${s}}`] = ['count>=0'];
});

export const options = {
  scenarios,
  thresholds,
  discardResponseBodies: true,
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max', 'count']
};

export default function () { runOp1Step(); }
export function handleSummary(data) {
  return { [__ENV.OUT || '/runs/demo/k6_05_nfr02_step.json']: JSON.stringify(data, null, 1) };
}
