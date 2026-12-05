// "TMSG Website — Final IT Handover", 5 December 2026 · Remaining homepage copy corrections (EN + ZH). Idempotent.
//   node tools/i18n/apply-final-copy-2026-12-05.mjs
// Items 1–2 (WHAT WE DO heading + introduction) live in settings and are set here.
// Items 3–4 (HOW WE WORK "Search & clear", WHY CHOOSE TMSG heading) are in frontend/src/pages/Home.jsx.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));

Object.assign(c.settings, {
  // 1 · WHAT WE DO — heading
  tagline: 'Comprehensive Global IP Services',
  tagline_zh: '全球一站式知识产权服务',
  // 2 · WHAT WE DO — introduction (Home.jsx only adds a full stop when the text has none)
  subTagline: 'We provide comprehensive trademark and brand protection services, coordinating with qualified local counsel where required.',
  subTagline_zh: '我们提供全面的商标及品牌保护服务，并根据需要协调各司法辖区具备相应资质的当地律师提供专业支持。',
});

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log('1 · WHAT WE DO heading set (EN + ZH)\n2 · WHAT WE DO introduction set (EN + ZH)');
