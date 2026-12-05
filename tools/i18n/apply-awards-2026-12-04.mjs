// Part B follow-up — Awards & Recognition dates and copy, Lianjia logo (4 December 2026). Pages: /about and /zh/about.
// Run after apply-team-2026-12-04.mjs. Idempotent.
//   node tools/i18n/apply-awards-2026-12-04.mjs
// Copy is used exactly as supplied: each line starts with its date in both languages.
// The Lianjia logo (data/awards/06-lianjia.jpg) was cropped from the supplied Picture1.png.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const items = c.pages.about.awards.groups.flatMap((g) => g.items);
const find = (re) => items.find((it) => re.test(`${it.image || ''} ${it.title}`)) || (() => { throw new Error('Missing award ' + re); })();
const log = [];

const UPDATES = [
  [/kuaishou/i, {
    text: '2021 — TMSG received the Outstanding Trademark Partner award from Kuaishou.',
    text_zh: '2021年度，品牌环球检索荣获快手授予的“优秀商标合作伙伴”奖项。',
  }],
  [/kingsoft/i, {
    // Title and image description aligned with the new award name (owner approved, 4 Dec 2026).
    title_zh: '金山云卓越知识产权服务机构',
    imageAlt_zh: '金山云授予 TMSG 的卓越知识产权服务机构奖杯',
    text: 'December 2022 — TMSG received the Outstanding Intellectual Property Service Provider award from Kingsoft Cloud.',
    text_zh: '2022年12月，品牌环球检索荣获金山云授予的“卓越知识产权服务机构”奖项。',
  }],
  [/lianjia/i, {
    title: 'Trusted Trademark Service Provider — Lianjia Real Estate',
    title_zh: '链家地产 — 值得信赖的商标服务供应商',
    text: 'TMSG was recognized by Lianjia Real Estate as a Trusted Trademark Service Provider for its trademark services.',
    text_zh: '品牌环球检索荣获链家地产授予的“值得信赖的商标服务供应商”荣誉。',
    image: 'api/award.php?f=06-lianjia.jpg',
    imageAlt: 'Lianjia (链家) logo',
    imageAlt_zh: '链家标志',
  }],
  [/beijing/i, {
    title_zh: '北京市海外知识产权维权援助专家',
    text: 'September 2021 – August 2024 — TMSG founder Tao Wang served as an appointed expert for overseas intellectual property protection assistance in Beijing.',
    text_zh: '2021年9月至2024年8月，品牌环球检索创始人汪涛先生获聘担任北京市海外知识产权维权援助专家。',
  }],
  [/guangzhou/i, {
    title: 'Guangzhou Intellectual Property Exchange Center Expert Pool', // owner kept "Expert Pool" (4 Dec 2026)
    text: 'June 2021 – June 2024 — Tao Wang was selected for the expert pool of the Guangzhou Intellectual Property Exchange Center.', // "expert pool" to match the title (owner, 5 Dec 2026)
    text_zh: '2021年6月至2024年6月，汪涛先生入选广州知识产权交易中心专家库。',
  }],
  [/gba|greater bay/i, {
    title: 'Greater Bay Area International IP Talent Harbor Expert Pool', // owner kept "Talent Harbor" (4 Dec 2026)
    imageAlt: 'Letter of appointment naming Tao Wang to the Greater Bay Area International IP Talent Harbor expert pool',
    text: 'April 21, 2023 – April 21, 2026 — Tao Wang was appointed to the expert pool of the Guangdong–Hong Kong–Macao Greater Bay Area International Intellectual Property Talent Harbor.', // "Talent Harbor" to match the title (owner, 5 Dec 2026)
    text_zh: '2023年4月21日至2026年4月21日，汪涛先生获聘为粤港澳大湾区国际知识产权人才港专家库成员专家。',
  }],
];

if (!fs.existsSync(path.join(ROOT, 'backend/data/awards/06-lianjia.jpg'))) throw new Error('Missing backend/data/awards/06-lianjia.jpg');

for (const [re, fields] of UPDATES) {
  const it = find(re);
  Object.assign(it, fields);
  log.push(`awards · ${it.title}: ${Object.keys(fields).join(', ')}`);
}

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(log.join('\n'));
