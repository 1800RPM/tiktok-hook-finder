import fs from 'node:fs';
import path from 'node:path';
import { generateProvenSlideshow } from '../../../server/src/projects/dbt/ss_proven';
const topics = (process.env.TOPICS || 'talking_stage').split(',');
(async () => {
  const out = await Promise.all(topics.map((topic) => generateProvenSlideshow({ topic, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY! }).catch((e) => ({ error: String(e) }))));
  fs.writeFileSync(path.resolve('../research/tiktok/heather_2026-11/' + (process.env.OUT || 'our_samples.json')), JSON.stringify(out, null, 1));
  console.log('ok');
})();
