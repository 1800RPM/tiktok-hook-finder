import fs from 'node:fs';
import path from 'node:path';
import { generateProvenSlideshow } from '../../../server/src/projects/dbt/ss_proven';
const jobs = (process.env.JOBS || '').split(',').map((j) => j.split(':')) as Array<[string, any]>;
(async () => {
  const out = await Promise.all(jobs.map(([topic, template]) => generateProvenSlideshow({ topic, template, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY! }).catch((e) => ({ error: String(e) }))));
  fs.writeFileSync(path.resolve('../research/tiktok/heather_2026-11/' + (process.env.OUT || 'one.json')), JSON.stringify(out, null, 1));
  console.log('ok');
})();
