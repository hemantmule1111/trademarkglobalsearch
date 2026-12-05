// Applies "TMSG | Website implementation guide" (27 Nov 2026) to backend/data/content.default.json.
// Run: node tools/i18n/apply-revision-2026-11.mjs   (idempotent: starts from the pre-revision backup)
//
// Rules followed from the guide:
//  - Part B wins where it differs from Part A.
//  - Every existing service and slug is preserved (services matched by id/slug, not number).
//  - APPROVAL items stay unpublished: metrics hidden (settings.showStats=false), attorney/unconfirmed
//    profiles saved as drafts (draft:true -> not public, visible in admin and with ?preview=1),
//    case studies / network / insights pages exist but are not linked in navigation and are noindex.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../backend/data');
const SRC = path.join(DATA, 'content.default.before-2026-11-revision.json');
const OUT = path.join(DATA, 'content.default.json');
const c = JSON.parse(fs.readFileSync(fs.existsSync(SRC) ? SRC : OUT, 'utf8'));

const p = (...xs) => xs.map((x) => (x.startsWith('<') ? x : `<p>${x}</p>`)).join('');
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

/* ======================= Settings: hero, company, contact, notes ======================= */
const ABOUT_EN = 'Established in 2016 and based in Greenwich, Connecticut, USA, Trademark Global Search, LLC (TMSG) specializes in international trademark protection, brand protection and IP portfolio management. We work with local counsel and IP professionals worldwide to provide practical, efficient and cost-effective support tailored to our clients’ business objectives.';
const ABOUT_ZH = '品牌环球检索有限责任公司（TMSG）成立于2016年，位于美国康涅狄格州格林威治，专注于国际商标保护、品牌保护及知识产权资产管理。我们依托全球当地律师及知识产权专业合作网络，为客户提供符合其商业目标的务实、高效且具有成本优势的服务。';
const QUOTE_EN = 'Our quote lists professional fees, applicable official fees and known third-party costs. We confirm any additional scope and fees with you before proceeding.';
const QUOTE_ZH = '报价列明专业服务费、适用官费及已知第三方费用。新增工作范围和费用将在开展前与您确认。';

const s = c.settings;
delete s.chineseSite; // replaced by the built-in EN | 中文 switch
Object.assign(s, {
  siteName: 'Trademark Global Search, LLC',
  siteName_zh: '品牌环球检索有限责任公司',
  heroTitle: 'Global Trademark and Brand Protection Services',
  heroTitle_zh: '全球商标与品牌保护服务',
  heroEmphasis: 'Brand Protection',
  heroEmphasis_zh: '品牌保护',
  heroText: 'From global trademark strategy, clearance and registration to portfolio management, dispute resolution and online enforcement, we provide a single point of contact and coordinate with local counsel and IP partners as needed.',
  heroText_zh: '从全球商标布局、检索和注册到资产管理、争议解决及网络维权，我们为客户提供统一的服务窗口，并根据需要协调当地律师及知识产权合作伙伴。',
  description: ABOUT_EN,
  description_zh: ABOUT_ZH,
  contactName: 'Tao Wang',
  contactName_zh: '汪涛',
  phone: '+1 917-720-5598',
  email: 'support@trademarkglobalsearch.com',
  emailDirect: 'tao.wang@trademarkglobalsearch.com',
  address: '137 E Elm Street, Greenwich, CT 06830, USA',
  quoteNote: QUOTE_EN,
  quoteNote_zh: QUOTE_ZH,
  legalNote: 'Website information is general in nature and does not constitute legal advice. Where required, legal advice and representation are provided by qualified counsel in the relevant jurisdiction.',
  legalNote_zh: '网站信息仅供一般参考，不构成法律意见。需要时，由相关司法辖区具备执业资格的律师提供法律意见及代理服务。',
  // APPROVAL: metrics stay hidden until management confirms counts and wording.
  showStats: false,
  stats: [
    { value: '2016', label: 'Established', label_zh: '成立年份' },
    { value: '18+', label: 'Years of founder experience', label_zh: '年创始人从业经验' },
    { value: '15,000+', label: 'Trademark matters handled by our founder', label_zh: '件创始人经手商标事务' },
    { value: '400+', label: 'Partner firms', label_zh: '家合作机构' },
  ],
  // Client-need entry points shown above the service grid (B3).
  clientNeeds: [
    { label: 'Where should we file first?', label_zh: '应优先在哪些国家申请商标？', to: '/services/global-trademark-consultancy' },
    { label: 'Can we use and register our brand in the U.S.?', label_zh: '我们的品牌能否在美国使用和注册？', to: '/services/us-trademark-availability-search' },
    { label: 'How do we manage existing trademarks?', label_zh: '如何管理现有全球商标资产？', to: '/services?cat=portfolio' },
    { label: 'What if we receive a refusal or opposition?', label_zh: '收到驳回或异议通知怎么办？', to: '/services?cat=disputes' },
    { label: 'How do we address counterfeit listings or impersonation?', label_zh: '如何处理仿冒商品、账号或应用？', to: '/services/online-brand-monitoring-and-enforcement' },
  ],
});

/* ======================= Categories (B3: six headings) ======================= */
c.categories = [
  { key: 'strategy', label: 'Global Trademark Strategy & Registration', label_zh: '全球商标布局与注册' },
  { key: 'search', label: 'Trademark Search & Risk Assessment', label_zh: '商标检索与风险评估' },
  { key: 'disputes', label: 'Trademark Disputes & Litigation', label_zh: '商标争议解决与诉讼' },
  { key: 'portfolio', label: 'Trademark Portfolio Management', label_zh: '商标资产管理' },
  { key: 'enforcement', label: 'Brand Monitoring & Enforcement', label_zh: '品牌监测与维权' },
  { key: 'copyright', label: 'Copyright & Other IP Services', label_zh: '版权及其他知识产权服务' },
];

/* ======================= Services ======================= */
const byId = Object.fromEntries(c.services.map((x) => [x.id, x]));
const first = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().match(/^.+?[.。](?=\s|$)/)?.[0] || '';

// [id, category, featured, title, title_zh, summary?, summary_zh?, body?, body_zh?, extra?]
// summary/body left undefined keep the existing (already bilingual) text.
const S = (id, category, featured, title, title_zh, summary, summary_zh, body, body_zh, extra = {}) => ({ id, category, featured, title, title_zh, summary, summary_zh, body, body_zh, ...extra });

const ONLINE_EN = p(
  'We monitor agreed e-commerce marketplaces, social media, app stores, search engines and websites for potentially infringing listings, imitation apps and impersonating accounts. We verify findings, preserve evidence, coordinate complaints and track outcomes.',
  '<h3>How it works</h3>',
  '<ol class="flow">'
    + '<li><span class="flow__n">01</span><strong>Monitoring</strong><p>We monitor agreed platforms using agreed keywords and at the agreed frequency to identify suspected counterfeit listings, impersonating accounts, imitation apps and infringing website content.</p></li>'
    + '<li><span class="flow__n">02</span><strong>Verification</strong><p>We review each finding against your rights and the agreed scope before any action is proposed.</p></li>'
    + '<li><span class="flow__n">03</span><strong>Evidence Preservation</strong><p>We record links, screenshots, dates of discovery and available details about the parties involved.</p></li>'
    + '<li><span class="flow__n">04</span><strong>Platform Complaints</strong><p>With your approval, we prepare proof of rights and supporting evidence in line with platform rules and help submit complaints where appropriate.</p></li>'
    + '<li><span class="flow__n">05</span><strong>Reporting</strong><p>We report platform responses, requests for additional information and outcomes, and recommend next steps for unresolved findings.</p></li>'
    + '</ol>',
  '<h3>Platforms</h3>',
  'Platforms may include Amazon, TikTok Shop, Google Play, App Store, Facebook, Instagram, YouTube, LinkedIn, X and independent websites. Coverage and monitoring frequency depend on the agreed scope.',
  'We report platform responses and unresolved findings and recommend further steps. Removal, account suspension and other enforcement outcomes cannot be guaranteed.'
);
const ONLINE_ZH = p(
  '我们针对约定的电商平台、社交媒体、应用商店、搜索引擎及网站开展监测，发现潜在侵权商品、仿冒应用及账号，核查线索、留存证据、协调投诉并跟进结果。',
  '<h3>服务流程</h3>',
  '<ol class="flow">'
    + '<li><span class="flow__n">01</span><strong>监测</strong><p>按照约定的平台、关键词及频率开展监测，发现疑似假冒商品、仿冒账号、仿冒应用及侵权网站内容。</p></li>'
    + '<li><span class="flow__n">02</span><strong>核查</strong><p>在提出任何处置建议前，结合您的权利及约定范围逐一核查线索。</p></li>'
    + '<li><span class="flow__n">03</span><strong>证据留存</strong><p>记录链接、截图、发现日期及相关主体的可获取信息。</p></li>'
    + '<li><span class="flow__n">04</span><strong>平台投诉</strong><p>经您批准后，按照平台规则准备权利证明及证据材料，并在适当情况下协助提交投诉。</p></li>'
    + '<li><span class="flow__n">05</span><strong>结果反馈</strong><p>反馈平台回复、补充材料要求及处理结果，并就未解决的线索提出后续建议。</p></li>'
    + '</ol>',
  '<h3>覆盖平台</h3>',
  '可覆盖Amazon、TikTok Shop、Google Play、App Store、Facebook、Instagram、YouTube、LinkedIn、X及独立网站等。具体监测范围和频率以委托约定为准。',
  '我们反馈平台处理结果及未解决线索，并提出后续建议。下架、封禁等处置结果不作保证。'
);

const plan = [
  /* --- Global Trademark Strategy & Registration --- */
  S(129, 'strategy', true, 'Global Trademark Strategy and Planning', '全球商标布局与规划',
    'We assess your business plans, target markets, applicant structure and existing portfolio. We recommend filing priorities, appropriate goods and services, and direct national, regional or Madrid System filing routes.',
    '我们结合商业计划、目标市场、申请主体及现有商标资产，制定申请优先顺序、商品服务范围及单一国家、区域或马德里申请方案。',
    p('We assess your business plans, target markets, applicant structure and existing portfolio. We recommend filing priorities, appropriate goods and services, and direct national, regional or Madrid System filing routes.',
      'Based on your business plans, target markets, and existing trademark portfolio, we help you decide which countries and regions to prioritize and which marks, goods, and services to cover. We compare direct local filings with the Madrid System and develop a phased filing plan.',
      ul(['Market prioritization', 'Applicant selection', 'Scope of goods and services', 'Direct local filings versus the Madrid System', 'Phased filing plan'])),
    p('我们结合商业计划、目标市场、申请主体及现有商标资产，制定申请优先顺序、商品服务范围及单一国家、区域或马德里申请方案。',
      '根据您的业务规划、目标市场及现有商标资产，我们协助您确定优先布局的国家和地区，以及需要覆盖的商标、商品和服务；比较单一国家直接申请与马德里体系的利弊，并制定分阶段的申请计划。',
      ul(['市场优先顺序', '申请主体选择', '商品及服务范围', '单一国家申请与马德里体系的比较', '分阶段申请计划']))),
  S(134, 'strategy', true, 'Global Trademark Registration', '全球商标注册',
    'We coordinate application preparation, filing and prosecution through national, regional and Madrid System routes, and keep clients informed of progress and deadlines.',
    '我们协调单一国家、区域及马德里商标申请的准备、提交和审查程序，并及时反馈进展及期限。',
    p('We coordinate application preparation, filing and prosecution through national, regional and Madrid System routes, and keep clients informed of progress and deadlines.'),
    p('我们协调单一国家、区域及马德里商标申请的准备、提交和审查程序，并及时反馈进展及期限。')),
  S(154, 'strategy', true, 'Madrid System Filing & Management', '马德里国际商标注册及管理',
    'We assist with international registration strategy, subsequent designations, provisional refusals, renewals and changes, including transformation where applicable.',
    '我们协助制定国际注册策略，办理后期指定、临时驳回答复、续展及变更，以及适用情况下的转化申请。',
    p('We assist with international registration strategy, subsequent designations, provisional refusals, renewals and changes, including transformation where applicable.'),
    p('我们协助制定国际注册策略，办理后期指定、临时驳回答复、续展及变更，以及适用情况下的转化申请。'),
    { slug: 'madrid-system-filing-and-management', image: 'uploads/20201106132636.jpg' }),

  /* --- Trademark Search & Risk Assessment --- */
  S(127, 'search', true, 'Preliminary Trademark Search', '商标初步检索',
    'We screen agreed marks and markets for obvious conflicts. A preliminary search is not a comprehensive clearance search or legal opinion.',
    '我们针对约定商标和市场初步排查明显冲突。初步检索不等同于全面检索或法律意见。',
    p('We screen agreed marks and markets for obvious conflicts. A preliminary search is not a comprehensive clearance search or legal opinion. Contact us to confirm scope and fees.'),
    p('我们针对约定商标和市场初步排查明显冲突。初步检索不等同于全面检索或法律意见，请联系我们确认范围及费用。')),
  S(126, 'search', true, 'U.S. Trademark Clearance & Risk Assessment', '美国商标深度检索与风险评估',
    'We offer preliminary screening, comprehensive USPTO and common law searches, and risk assessment before filing or launching a brand.',
    '我们提供申请或品牌上线前的初步筛查、美国官方数据库及普通法深度检索和风险评估。',
    p('We offer preliminary screening, comprehensive USPTO and common law searches, and risk assessment before filing or launching a brand. Our report identifies potentially conflicting marks, relevant goods and services, market-use findings, risk levels and practical next steps. Search scope and fees are agreed in advance; results do not guarantee registration or safe use.'),
    p('我们提供申请或品牌上线前的初步筛查、美国官方数据库及普通法深度检索和风险评估。报告包括潜在冲突商标、商品服务相关性、市场使用线索、风险等级及应对建议。检索范围和费用事先约定，检索结果不保证注册成功或使用无风险。')),
  S(132, 'search', false, 'Global Trademark Clearance Search', '全球商标检索'),

  /* --- Trademark Disputes & Litigation --- */
  S(136, 'disputes', false, 'Office Action Responses', '审查意见答复'),
  S(137, 'disputes', false, 'Refusal Reviews & Appeals', '驳回复审及上诉'),
  S(138, 'disputes', false, 'Opposition & Cancellation Defense', '异议及撤销答辩'),
  S(155, 'disputes', false, 'Trademark Opposition & Cancellation', '商标异议及撤销',
    'We assess grounds, collect evidence and coordinate offensive and defensive proceedings with local counsel.',
    '我们评估案件理由、收集证据，并协调当地律师提出或答辩异议、撤销及无效程序。',
    p('We assess grounds, collect evidence and coordinate offensive and defensive proceedings with local counsel. Available grounds and procedures vary by jurisdiction.'),
    p('我们评估案件理由、收集证据，并协调当地律师提出或答辩异议、撤销及无效程序。适用理由和程序因司法辖区而异。'),
    { slug: 'trademark-opposition-and-cancellation', image: 'uploads/20201106133122.jpg' }),
  S(139, 'disputes', false, 'Trademark Coexistence Negotiations', '商标共存谈判',
    'In some jurisdictions, obtaining a letter of consent from a holder of earlier rights or reaching a trademark coexistence arrangement may help overcome a registration obstacle.',
    '在部分司法辖区，取得在先权利人的同意书或达成商标共存安排，可能有助于克服注册障碍。',
    p('In some jurisdictions, obtaining a letter of consent from a holder of earlier rights or reaching a trademark coexistence arrangement may help overcome a registration obstacle. We assess whether negotiation is viable, contact rights holders, and assist with negotiations. The legal effect depends on local law and the outcome of the relevant authority’s examination.'),
    p('在部分司法辖区，取得在先权利人的同意书或达成商标共存安排，可能有助于克服注册障碍。我们评估谈判的可行性，联系相关权利人并协助谈判。其法律效力取决于当地法律及主管机关的审查结果。')),
  S(140, 'disputes', false, 'Trademark Coexistence Agreements', '商标共存协议',
    'We help structure coexistence arrangements and coordinate with counsel to draft and review agreements. Acceptance and legal effect vary by jurisdiction.',
    '我们协助设计共存安排，并协调律师起草和审核协议。其接受程度及法律效力因司法辖区而异。',
    p('We help structure coexistence arrangements and coordinate with counsel to draft and review agreements that define how each party may use its marks, the goods or services and territories covered, and other agreed terms. Acceptance and legal effect vary by jurisdiction.'),
    p('我们协助设计共存安排，并协调律师起草和审核协议，明确各方使用商标的方式、所涵盖的商品或服务及地域范围以及其他约定条款。其接受程度及法律效力因司法辖区而异。')),
  S(148, 'disputes', false, 'Trademark Litigation', '商标诉讼'),
  S(149, 'disputes', false, 'Trademark Invalidation & Cancellation', '商标无效与撤销',
    'Depending on local law, a third-party trademark registration may be challenged on grounds such as bad-faith registration, conflict with earlier rights, lack of distinctiveness or non-use.',
    '根据当地法律，可以基于恶意注册、与在先权利冲突、缺乏显著性或连续不使用等理由对第三方注册商标提出挑战。',
    p('Depending on local law, a third-party trademark registration may be challenged on grounds such as bad-faith registration, conflict with earlier rights, lack of distinctiveness, continuous non-use for the statutory period, or other statutory grounds. We help investigate earlier rights, assess the case, gather evidence, develop a strategy, and coordinate proceedings with local counsel.'),
    p('根据当地法律，可以基于恶意注册、与在先权利冲突、缺乏显著性、在法定期间内连续不使用或其他法定理由，对第三方注册商标提出挑战。我们协助调查在先权利、评估案件、收集证据、制定策略，并协调当地律师推进相关程序。')),

  /* --- Trademark Portfolio Management --- */
  S(135, 'portfolio', false, 'Trademark Portfolio & Database Management', '商标资产及数据库管理'),
  S(141, 'portfolio', false, 'Trademark Owner Name & Address Changes', '商标权人名义及地址变更',
    'We coordinate recordal of changes to an existing owner’s name or address, review supporting documents and update portfolio records.',
    '我们协助办理现有权利人名义或地址变更登记，审核证明文件并更新商标档案。',
    p('We coordinate recordal of changes to an existing owner’s name or address, review supporting documents and update portfolio records. This service does not transfer ownership.'),
    p('我们协助办理现有权利人名义或地址变更登记，审核证明文件并更新商标档案。本服务不涉及权利主体转移。')),
  S(142, 'portfolio', false, 'Trademark Assignments', '商标转让',
    'We review ownership, plan transfers, prepare supporting documents and coordinate recordal of assignments with local agents.',
    '我们核查商标权属、制定转让方案、准备相关文件，并协调当地代理办理转让登记。',
    p('Corporate reorganizations, asset transactions, and consolidation of IP within a corporate group may involve transferring trademark applications or registered trademark rights. We help review ownership across jurisdictions, plan assignments, prepare and review legal documents, and coordinate with local agents to complete and record transfers.'),
    p('企业重组、资产交易及集团内部知识产权整合，可能涉及商标申请或注册商标权利的转让。我们协助核查各司法辖区的权属状况、规划转让方案、准备和审核法律文件，并协调当地代理完成转让及登记。')),
  S(144, 'portfolio', false, 'Trademark Renewal & Maintenance', '商标续展与维护'),
  S(145, 'portfolio', false, 'Trademark Licensing', '商标许可'),
  S(150, 'portfolio', false, 'Trademark Due Diligence', '商标尽职调查'),
  S(151, 'portfolio', false, 'Trademark Portfolio Audit & Recovery', '商标资产审查与恢复'),

  /* --- Brand Monitoring & Enforcement --- */
  S(133, 'enforcement', false, 'Trademark Watching', '商标监测',
    'Monitoring third-party trademark applications and marketplace use helps identify potentially bad-faith filings and infringement early.',
    '监测第三方商标申请及市场使用情况，有助于及早发现潜在的恶意抢注和侵权行为。',
    p('Trademark registration is an important part of a company’s brand protection strategy. Monitoring third-party trademark applications and marketplace use helps identify potentially bad-faith filings and infringement early. We offer global trademark monitoring, analysis of findings, risk alerts, and guidance on next steps.'),
    p('商标注册是企业品牌保护策略的重要组成部分。监测第三方商标申请及市场使用情况，有助于及早发现潜在的恶意抢注和侵权行为。我们提供全球商标监测、监测结果分析、风险提示及后续应对建议。')),
  S(147, 'enforcement', false, 'Trademark Infringement Investigation', '商标侵权调查'),
  S(156, 'enforcement', true, 'Online Brand Monitoring & Enforcement', '全球数字平台监测与市场净化',
    'We monitor agreed e-commerce marketplaces, social media, app stores, search engines and websites for potentially infringing listings, imitation apps and impersonating accounts.',
    '我们针对约定的电商平台、社交媒体、应用商店、搜索引擎及网站开展监测，发现潜在侵权商品、仿冒应用及账号。',
    ONLINE_EN, ONLINE_ZH,
    { slug: 'online-brand-monitoring-and-enforcement', image: 'uploads/20201106133838.jpg', ctaLabel: 'Request a Brand Protection Consultation', ctaLabel_zh: '咨询品牌保护服务' }),
  S(146, 'enforcement', false, 'Customs Recordation & Border Enforcement', '海关备案与边境执法'),
  S(153, 'enforcement', false, 'Domain Name Disputes', '域名争议解决',
    'We investigate potentially abusive domain registrations, assess options and coordinate negotiations or complaints under applicable dispute resolution rules, seeking transfer or cancellation where appropriate.',
    '我们调查潜在恶意域名注册，评估应对方案，并协调谈判或依据适用争议规则提出投诉，视情况争取域名转移或注销。',
    p('Cybersquatting, bad-faith registration, and the use of confusingly similar domain names can harm a company’s brand. We help investigate domain name ownership, assess risks, develop a dispute resolution strategy, negotiate, and file domain name complaints. We also coordinate with specialists to pursue legal action under the applicable rules and seek transfer, cancellation, or other appropriate relief.'),
    p('抢注域名、恶意注册以及使用易混淆的近似域名可能损害企业品牌。我们协助调查域名权属、评估风险、制定争议解决策略、开展谈判并提起域名投诉，并协调专业人士依据适用规则采取法律行动，争取域名转移、注销或其他适当救济。')),

  /* --- Copyright & Other IP Services --- */
  S(152, 'copyright', false, 'Copyright Registration & Protection', '版权登记与保护',
    'We assist with copyright registration, rights documentation and infringement complaints, including software, games and creative works where applicable.',
    '我们协助办理版权登记、权属文件管理及侵权投诉，包括适用情况下的软件、游戏及创意作品。',
    null, null),
];

const services = plan.map((x, i) => {
  const old = byId[x.id] || {};
  const out = { ...old, id: x.id };
  if (!old.slug) out.slug = x.slug;
  out.title = x.title;
  out.title_zh = x.title_zh;
  out.category = x.category;
  out.featured = x.featured;
  if (x.summary) { out.summary = x.summary; out.summary_zh = x.summary_zh; }
  if (x.body) { out.body = x.body; out.body_zh = x.body_zh; }
  if (x.id === 152) { // copyright: new lead paragraph + existing explanation
    out.body = p(x.summary) + old.body;
    out.body_zh = p(x.summary_zh) + old.body_zh;
  }
  if (!out.summary) { out.summary = first(out.body); out.summary_zh = first(out.body_zh || ''); }
  if (x.image && !old.image) out.image = x.image;
  if (x.ctaLabel) { out.ctaLabel = x.ctaLabel; out.ctaLabel_zh = x.ctaLabel_zh; }
  out.sort = i;
  return out;
});
const missing = c.services.filter((o) => !services.some((n) => n.id === o.id));
if (missing.length) throw new Error('Services would be lost: ' + missing.map((m) => m.slug).join(', '));
c.services = services;

/* ======================= Pages ======================= */
const aboutOld = c.pages.about;
const aboutRest = (html) => html.replace(/^<p>.*?<\/p>/, ''); // drop the old first paragraph (replaced)
c.pages.about.body = p(ABOUT_EN) + aboutRest(aboutOld.body).replace('We offers', 'We offer');
c.pages.about.body_zh = p(ABOUT_ZH) + aboutRest(aboutOld.body_zh);

// Why us: remove the "no additional funds / no hidden costs" guarantee; use the approved quote wording.
c.pages.why.body = c.pages.why.body.replace(/<p>Our quoted prices include[\s\S]*?<\/p>/, p(QUOTE_EN));
c.pages.why.body_zh = c.pages.why.body_zh.replace(/<p>我们的报价已包含[\s\S]*?<\/p>/, p(QUOTE_ZH));
c.pages.why.body = c.pages.why.body.replace('<strong>Clear and straightforward pricing</strong>', '<strong>Clear pricing</strong>');
c.pages.why.body_zh = c.pages.why.body_zh.replace('<strong>价格清晰明了</strong>', '<strong>报价清晰透明</strong>');

const contactImg = '<p><img src="uploads/Pd1bc3f5e5b534cf98f2c585f36a948a9.png"></p>';
c.pages.contact.body = p('Trademark Global Search, LLC', '137 E Elm Street, Greenwich, CT 06830, USA',
  'Phone: <a href="tel:+19177205598">+1 917-720-5598</a>',
  'General inquiries: <a href="mailto:support@trademarkglobalsearch.com">support@trademarkglobalsearch.com</a>',
  'Direct: <a href="mailto:tao.wang@trademarkglobalsearch.com">tao.wang@trademarkglobalsearch.com</a>') + contactImg;
c.pages.contact.body_zh = p('品牌环球检索有限责任公司（Trademark Global Search, LLC）', '地址：137 E Elm Street, Greenwich, CT 06830, USA',
  '电话：<a href="tel:+19177205598">+1 917-720-5598</a>',
  '一般咨询：<a href="mailto:support@trademarkglobalsearch.com">support@trademarkglobalsearch.com</a>',
  '直接联系：<a href="mailto:tao.wang@trademarkglobalsearch.com">tao.wang@trademarkglobalsearch.com</a>') + contactImg;

// B9 staging-only pages (not in navigation, noindex). Anonymized; APPROVAL required before release.
const card = (t, d) => `<div class="info-card"><h3>${t}</h3><p>${d}</p></div>`;
c.pages.cases = {
  draft: true,
  title: 'Case Studies', title_zh: '案例',
  body: p('Selected matters, summarized without client names or confidential terms.')
    + `<div class="info-grid">${card('Automotive', 'Coordinated trademark disputes and settlement negotiations across more than 20 countries for an automotive manufacturer.')}${card('Technology', 'Coordinated international trademark registrations and addressed trademark barriers ahead of an IPO.')}${card('Consumer products', 'Coordinated actions against allegedly bad-faith registrations in multiple overseas markets.')}</div>`,
  body_zh: p('精选案例摘要，不含客户名称及保密条款。')
    + `<div class="info-grid">${card('汽车行业', '为汽车企业协调20多个国家的商标争议及和解谈判。')}${card('科技行业', '协调全球商标注册及上市前商标法律障碍处理。')}${card('消费品行业', '协调多个海外市场的恶意抢注争议处理。')}</div>`,
};
c.pages.network = {
  draft: true,
  title: 'Global Network', title_zh: '全球合作网络',
  body: p('We coordinate with local law firms and IP agencies across North America, Europe, Asia-Pacific, Latin America, the Middle East and Africa.')
    + '<h2>Awards &amp; Recognition</h2>'
    + `<div class="info-grid">${card('Lianjia', 'Trusted Trademark Service Provider')}${card('Kuaishou', 'Outstanding Trademark Partner')}${card('Kingsoft Cloud', 'Outstanding IP Service Provider')}</div>`
    + p('<em>Award wording, dates and permissions to be verified before publication.</em>'),
  body_zh: p('我们与北美、欧洲、亚太、拉丁美洲、中东及非洲的当地律师事务所和知识产权代理机构合作，协调跨境案件。')
    + '<h2>荣誉与认可</h2>'
    + `<div class="info-grid">${card('链家', '可信赖商标服务商')}${card('快手', '优秀商标合作伙伴')}${card('金山云', '优秀知识产权服务商')}</div>`
    + p('<em>奖项名称、日期及使用许可待核实后发布。</em>'),
};
c.pages.insights = {
  draft: true,
  title: 'Insights', title_zh: '专业文章',
  body: p('Articles in preparation. Each will show its original and updated dates after legal review.')
    + ul(['Madrid System vs. direct national filings', 'Filing a U.S. trademark application', 'Avoiding trademark infringement in the U.S.', 'Online IP complaints: how platform takedowns work']),
  body_zh: p('文章筹备中，经法律审核后发布，并标注原始及更新日期。')
    + ul(['马德里体系与单一国家申请的比较', '如何申请美国商标', '如何避免在美国构成商标侵权', '网络知识产权投诉：平台下架流程']),
};

/* ======================= Team (A3, B7, B8) ======================= */
const team = c.team.map((m) => ({ ...m, group: 'partner', featured: false, draft: false }));
const tao = team.find((m) => m.slug === 'tao-wang');
Object.assign(tao, {
  group: 'team', featured: true,
  name_zh: '汪涛',
  role: 'Founder & Principal Consultant', role_zh: '创始人兼首席顾问',
  homeBlurb: 'Tao Wang advises on global trademark strategy and coordinates key matters.',
  homeBlurb_zh: '汪涛负责全球商标策略咨询并统筹重点案件。',
  expertise: 'International trademark strategy, protection, dispute resolution and settlement negotiations.',
  expertise_zh: '国际商标布局与保护、争议解决及和解谈判。',
  bio: p('Tao Wang founded TMSG in 2016. Before founding the company, he worked at GE Global Patent Operation and led the overseas business department of an established Chinese IP services firm for ten years. He specializes in international trademark strategy, protection, dispute resolution and settlement negotiations. He holds an LL.M. in Economic Law from Renmin University of China and a Bachelor of Laws from Beijing International Studies University.'),
  bio_zh: p('汪涛于2016年创立TMSG。此前曾任职于GE全球专利业务部门，并在中国一家知名知识产权服务机构担任海外业务部门负责人十年。他专注于国际商标布局、保护、争议解决及和解谈判，拥有中国人民大学经济法硕士及北京第二外国语学院法学学士学位。'),
});

const person = (id, slug, name, role, role_zh, image, expertise, expertise_zh, bio, bio_zh, extra = {}) => ({
  id, slug, name, role, role_zh, image, expertise, expertise_zh,
  bio: p(bio), bio_zh: p(bio_zh), group: 'team', featured: false, draft: false, region: '', region_zh: '', coords: null, ...extra,
});
const newTeam = [
  person(900, 'susie-huang', 'Susie Huang', 'Head of IP Operations', '知识产权运营负责人', 'uploads/team/susie-huang.png',
    'More than 10 years in legal operations management, cross-functional IP team leadership, IP asset and process optimization, and digital IP operations and workflow improvement.',
    '10年以上法律运营管理经验；跨部门知识产权团队管理；知识产权资产及流程优化；数字化运营与流程改进。',
    'Susie has more than 10 years of experience in legal operations and IP services. She leads cross-functional IP teams and oversees daily operations, project delivery, and workflow management. She monitors and maintains the company’s IP records and uses IP management systems, specialist databases, and digital tools to improve workflows and operational efficiency. Her experience in team leadership, project coordination, and IP operations supports the company’s delivery of IP services.',
    '知识产权运营负责人。拥有10年以上法律运营及知识产权服务经验，负责跨部门团队管理、日常运营、项目执行、知识产权档案及数字化流程优化。',
    { featured: true, homeBlurb: 'Susie Huang oversees IP project operations and coordinates cross-border case workflows.', homeBlurb_zh: 'Susie Huang负责知识产权项目运营，统筹跨境案件流程。' }),
  person(901, 'lixian-lu', 'Lixian Lu', 'Trademark Specialist', '商标专员', 'uploads/team/lixian-lu.jpg',
    'Six or more years in the IP industry, global trademark and patent services, end-to-end project and case management, and coordination between clients and legal teams.',
    '6年以上知识产权行业经验；全球商标及专利服务；项目及案件全流程管理；客户与法律团队之间的沟通协调。',
    'Lixian previously worked at Ernst & Young in Guangzhou. She has six years of IP industry experience and manages trademark, patent, and other IP projects from start to finish. She tracks progress, coordinates with internal and specialist teams, and provides timely and accurate updates to clients. She also assists the Operations Director with project planning, resource coordination, and daily operations, translating client needs into project tasks and supporting the legal team throughout each matter.',
    '商标专员。曾任职于安永广州办公室，负责商标、专利及其他知识产权项目的进度跟踪、团队协调和客户沟通，协助运营负责人进行项目管理。'),
  person(904, 'wei-wan', 'Wei Wan', 'Process Assistant', '流程助理', 'uploads/team/wei-wan.jpg',
    'Trademark case management, coordination with agents and procedural support, case and deadline tracking, and trademark searches and analysis.',
    '商标案件管理；代理机构协调及程序支持；案件及期限跟踪；商标检索与分析。',
    'Wei joined the team in 2019 and specializes in procedural support for trademark matters. She coordinates with domestic and overseas agents, tracks case progress, maintains case records, and monitors statutory and internal deadlines, including issuing reminders. She also conducts trademark searches and analysis and provides ongoing support with case workflows and deadlines.',
    '流程助理。2019年加入团队，负责商标案件流程、国内外代理协调、档案维护、期限监控及商标检索分析。'),
  // B8: published at client request (29 Nov 2026) with all five supplied portraits.
  person(902, 'ronger-su', 'Ronger Su', 'Trademark Specialist', '商标专员', 'uploads/team/ronger-su.png',
    'Legal research and analysis, trademark searches and IP support, case tracking and coordination, and legal document preparation.',
    '法律研究与分析；商标检索及知识产权支持；案件跟踪与协调；法律文件准备。',
    'Ronger graduated from East China University of Political Science and Law and joined the team in 2026. She holds a legal professional qualification certificate and has practical experience in law firms and corporate legal departments. Her work includes legal research, case analysis, trademark searches and analysis, tracking IP matters, and assisting with legal documents for trademark, patent, and other IP matters.',
    '商标专员。毕业于华东政法大学，持有法律职业资格证书，具有律所及企业法务实践经验，负责商标检索、法律分析、案件跟进及文件支持。',
    { draft: false }),
  person(903, 'shishi-wu', 'Shishi Wu', 'Trademark Specialist', '商标专员', 'uploads/team/shishi-wu.jpg',
    'IP law, trademark case tracking and management, trademark searches and legal analysis, and IP service and client support.',
    '知识产权法；商标案件跟踪与管理；商标检索及法律分析；知识产权服务及客户支持。',
    'Shishi graduated from Southwest University of Political Science and Law with a major in intellectual property. She joined the team in 2026 and supports trademark case management and legal analysis. She assists with trademark applications, searches, and case tracking, with an emphasis on accurate analysis and consistent case handling procedures.',
    '商标专员。毕业于西南政法大学知识产权专业，负责商标案件跟进、申请、检索及法律分析支持。',
    { draft: false }),
  // B7/B8: attorney profile draft (APPROVAL) -> Local Counsel & IP Partners, draft.
  person(905, 'zhou-yaling', 'Zhou Yaling', 'Attorney', '律师', 'uploads/team/zhou-yaling.jpg',
    'Cross-border IP protection, anti-counterfeiting, trademark strategy and dispute resolution.',
    '跨境知识产权保护、打假维权、商标布局及争议解决。',
    'Zhou Yaling focuses on cross-border IP protection, anti-counterfeiting, trademark strategy and dispute resolution. She holds an LL.M. from the University of Connecticut School of Law and a Bachelor of Laws from China University of Political Science and Law.',
    '周亚玲律师专注于跨境知识产权保护、打假维权、商标布局及争议解决，拥有康涅狄格大学法学院法学硕士及中国政法大学法学学士学位。',
    { group: 'partner', draft: true, name_zh: '周亚玲' }),
];

const order = ['tao-wang', 'susie-huang', 'lixian-lu', 'wei-wan', 'ronger-su', 'shishi-wu', 'felipe-rubio', 'zhou-yaling'];
const all = [...team, ...newTeam.filter((n) => !team.some((m) => m.slug === n.slug))];
all.sort((a, b) => {
  const ia = order.indexOf(a.slug), ib = order.indexOf(b.slug);
  return (ia < 0 ? 100 + a.sort : ia) - (ib < 0 ? 100 + b.sort : ib);
});
all.forEach((m, i) => (m.sort = i));
c.team = all;

fs.writeFileSync(OUT, JSON.stringify(c, null, 2));
console.log('Services:', services.length, '| new:', services.filter((x) => !byId[x.id]).map((x) => x.slug).join(', '));
console.log('Categories:', c.categories.map((x) => x.key + '=' + services.filter((s) => s.category === x.key).length).join(' '));
console.log('Team public:', all.filter((m) => !m.draft).map((m) => `${m.name}(${m.group})`).join(', '));
console.log('Team drafts:', all.filter((m) => m.draft).map((m) => m.name).join(', '));
console.log('Draft pages:', Object.entries(c.pages).filter(([, v]) => v.draft).map(([k]) => k).join(', '));
