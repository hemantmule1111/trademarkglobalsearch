// "Additional team update" — TMSG IT handover supplement, 4 December 2026, plus the Part A follow-up.
// Run after apply-additions-2026-12-02.mjs. Idempotent.
//   node tools/i18n/apply-team-2026-12-04.mjs
// Portrait crops (4:5 head-and-shoulders, matching the other team cards) are in upload/team/:
//   zhou-yaling-portrait.jpg   less white space above the head, face enlarged
//   marinos-cleanthous.jpg     cropped from the full-body photo (original: upload/20210204131647.jpg)
//   xinyu-zhang.jpg            supplied portrait, cropped only (appearance unchanged)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const log = [];
const person = (slug) => c.team.find((m) => m.slug === slug) || (() => { throw new Error('Missing team member ' + slug); })();

// ---------- 1 · Global Trademark Strategy and Planning: only the first intro paragraph + five bullets ----------
{
  const s = c.services.find((x) => x.slug === 'global-trademark-consultancy');
  const before = s.body + s.body_zh;
  s.body = s.body.replace(/<p>Based on your business plans[\s\S]*?<\/p>/g, '');
  s.body_zh = s.body_zh.replace(/<p>根据您的业务规划[\s\S]*?<\/p>/g, '');
  const count = (h, tag) => (h.match(new RegExp(`<${tag}>`, 'g')) || []).length;
  if (count(s.body, 'p') !== 1 || count(s.body, 'li') !== 5 || count(s.body_zh, 'p') !== 1 || count(s.body_zh, 'li') !== 5) throw new Error('global-trademark-consultancy: expected 1 paragraph + 5 bullets per language');
  if (!s.body.startsWith('<p>We assess your business plans')) throw new Error('global-trademark-consultancy: kept paragraph missing');
  log.push('1 · global-trademark-consultancy: ' + (before !== s.body + s.body_zh ? 'repeated paragraph removed' : 'already clean (1 paragraph + 5 bullets, EN + ZH)'));
}

// ---------- 2 · Portraits aligned with the other team photographs ----------
person('zhou-yaling').image = 'uploads/team/zhou-yaling-portrait.jpg';
person('marinos-cleanthous').image = 'uploads/team/marinos-cleanthous.jpg';
log.push('2 · portraits: Zhou Yaling enlarged/repositioned, Marinos Cleanthous cropped to head and shoulders');

// ---------- 3 · Xinyu Zhang under TMSG Team / 公司团队, next to Zhou Yaling ----------
{
  const zhou = person('zhou-yaling');
  const fields = {
    slug: 'xinyu-zhang',
    name: 'Xinyu Zhang, Ph.D.',
    name_zh: '张新宇博士',
    role: 'U.S. Patent Agent',
    role_zh: '美国专利代理人',
    image: 'uploads/team/xinyu-zhang.jpg',
    expertise: 'Intellectual property, artificial intelligence, machine learning, bioinformatics and computational biology.',
    expertise_zh: '知识产权；人工智能；机器学习；生物信息学；计算生物学。',
    bio: [
      '<p>USPTO registration no. 83,930</p>',
      '<p>Dr. Xinyu Zhang is a U.S. registered patent agent and former research scientist at Yale University. His professional expertise spans intellectual property, artificial intelligence, machine learning, bioinformatics and computational biology.</p>',
      '<p>With his interdisciplinary background in science, technology and intellectual property, Dr. Zhang brings technical expertise to patent protection and intellectual property matters, particularly in emerging technology fields.</p>',
      '<p>He holds a Ph.D. in Bioinformatics from Tsinghua University, a master’s degree in Biology from the Chinese Academy of Sciences, and a bachelor’s degree in Biochemistry from Shandong University.</p>',
    ].join(''),
    bio_zh: [
      '<p>美国专利商标局注册号：83,930</p>',
      '<p>张新宇博士为美国注册专利代理人，曾任耶鲁大学研究科学家，专业领域涵盖知识产权、人工智能、机器学习、生物信息学及计算生物学。</p>',
      '<p>凭借其在科学技术与知识产权领域的跨学科专业背景，张博士在专利保护及知识产权事务方面具备专业技术优势，尤其是在新兴技术领域。</p>',
      '<p>张博士拥有清华大学生物信息学博士学位、中国科学院生物学硕士学位及山东大学生物化学学士学位。</p>',
    ].join(''),
    group: 'team',
    featured: false,
    draft: false,
    region: 'United States',
    region_zh: '美国',
    coords: null,
    sort: (zhou.sort ?? 0) + 1,
  };
  let x = c.team.find((m) => m.slug === 'xinyu-zhang');
  const isNew = !x;
  if (isNew) {
    x = { id: Math.max(...c.team.map((m) => m.id)) + 1 };
    c.team.splice(c.team.indexOf(zhou) + 1, 0, x);
  }
  Object.assign(x, fields);
  // Never also list the profile under Local Counsel & IP Partners.
  const dupes = c.team.filter((m) => m !== x && /xinyu/i.test(m.slug + ' ' + m.name));
  if (dupes.length) throw new Error('Duplicate Xinyu Zhang profile: ' + dupes.map((m) => m.slug).join(', '));
  log.push(`3 · xinyu-zhang: ${isNew ? 'added' : 'updated'} under TMSG Team after Zhou Yaling (id ${x.id}, sort ${x.sort}, United States pin)`);
}

// ---------- Part B · publish Awards & Recognition (owner instruction, 4 Dec 2026: publish without admin login) ----------
// Turns on "Name the awards" by default, so the named awards and images (Guangzhou certificate redacted) show on
// /about and /zh/about straight after upload. It can still be switched off in Admin > Site settings.
c.settings.showNamedAwards = true;
log.push('B · awards: "Name the awards" switched on by default (named awards + images public)');

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(log.join('\n'));
