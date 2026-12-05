// Merges the Chinese translations in zh.mjs into backend/data/content.default.json (*_zh fields).
// Usage: node tools/i18n/apply-zh.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as zh from './zh.mjs';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));

// Card summary = first sentence of the Chinese body.
const firstSentence = (html) => {
  const t = html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const m = t.match(/^.+?[。！？：](?=\s|$|[^）])/);
  return (m ? m[0] : t).replace(/：$/, '。');
};

const s = c.settings;
for (const k of ['tagline', 'subTagline', 'description', 'heroTitle']) s[k + '_zh'] = zh.settings[k];
s.hq.label_zh = zh.settings.hqLabel;
s.stats.forEach((x, i) => (x.label_zh = zh.settings.stats[i]));

c.categories.forEach((x) => (x.label_zh = zh.categories[x.key]));

for (const [k, v] of Object.entries(zh.pages)) Object.assign(c.pages[k], { title_zh: v.title, body_zh: v.body });

const missing = [];
for (const svc of c.services) {
  const t = zh.services[svc.id];
  if (!t) { missing.push('service ' + svc.id); continue; }
  Object.assign(svc, { title_zh: t[0], summary_zh: firstSentence(t[1]), body_zh: t[1] });
}
for (const p of c.team) {
  const t = zh.team[p.slug];
  if (!t) { missing.push('team ' + p.slug); continue; }
  Object.assign(p, { role_zh: t[0], region_zh: t[1], mapLabel_zh: t[2], bio_zh: t[3] });
}

fs.writeFileSync(FILE, JSON.stringify(c, null, 2));
console.log(missing.length ? 'MISSING: ' + missing.join(', ') : 'All content translated.');
c.services.slice(0, 5).forEach((x) => console.log(' ', x.title_zh, '—', x.summary_zh));
