import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://petclinic:8080';

const urls = [
  '/',
  '/owners/find',
  '/owners?lastName=',
  '/owners?lastName=Davis',
  '/owners/1',
  '/owners/6',
  '/vets.html',
  '/vets',
];

export const options = {
  scenarios: {
    warmup: {
      executor: 'constant-vus', vus: 1, duration: '30s',
      tags: { phase: 'warmup' },
    },
    measure: {
      executor: 'constant-vus', vus: 1, duration: '60s', startTime: '30s',
      tags: { phase: 'measure' },
    },
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  thresholds: Object.fromEntries(
    urls.map((u) => [`http_req_duration{phase:measure,name:${u}}`, ['max>=0']])
  ),
};

export default function () {
  for (const u of urls) {
    const r = http.get(BASE + u, { tags: { name: u } });
    check(r, { 'status 200': (x) => x.status === 200 });
  }
  sleep(1);
}
