// "Additional website changes" — TMSG IT action list, 2 December 2026. Run after apply-final-2026-12-02.mjs:
//   node tools/i18n/apply-revision-2026-11.mjs && node tools/i18n/apply-followup-2026-11-29.mjs && node tools/i18n/apply-final-2026-12-02.mjs && node tools/i18n/apply-additions-2026-12-02.mjs
// Idempotent. Item numbers below match the action list.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const log = [];
const svc = (slug) => c.services.find((s) => s.slug === slug) || (() => { throw new Error('Missing service ' + slug); })();
const person = (slug) => c.team.find((m) => m.slug === slug) || (() => { throw new Error('Missing team member ' + slug); })();

// ---------- 1 · Team location pins: Susie Huang and Zhou Yaling → United States ----------
for (const slug of ['susie-huang', 'zhou-yaling']) {
  const m = person(slug);
  m.region = 'United States';
  m.region_zh = '美国';
  log.push(`1 · ${slug}: region United States / 美国`);
}

// ---------- 1 (new) · Move Zhou Yaling and Xinyu Zhang to TMSG Team / 公司团队 (US pin kept) ----------
// Listed straight after the existing TMSG Team members. Xinyu Zhang has no profile in the content yet:
// add it here once the name, title and bio (EN + ZH) are supplied.
{
  const teamSorts = c.team.filter((m) => m.group === 'team' && m.slug !== 'zhou-yaling').map((m) => m.sort ?? 0);
  const z = person('zhou-yaling');
  z.group = 'team';
  z.sort = Math.max(...teamSorts) + 1;
  log.push('1 · zhou-yaling: moved to TMSG Team (United States pin kept)');
  if (!c.team.some((m) => /xinyu/i.test(m.slug || m.name))) log.push('1 · xinyu-zhang: NOT FOUND — profile details needed before it can be moved to TMSG Team');
}

// ---------- 2 · Copyright Registration & Protection: replace the full description ----------
{
  const s = svc('copyright-protection');
  const en = [
    'We assist businesses and creators with copyright registration, ownership documentation and copyright protection for eligible software, games, audiovisual works, artwork and other creative works.',
    'We coordinate supporting materials, infringement investigations and online complaints based on applicable jurisdiction and platform requirements.',
  ];
  const zh = [
    '我们协助企业及创作者就符合条件的软件、游戏、视听作品、美术作品及其他创意作品办理版权登记、权属文件管理及版权保护。',
    '我们根据适用司法辖区及平台要求协调证明材料、侵权调查及网络投诉。',
  ];
  s.body = en.map((x) => `<p>${x}</p>`).join('');
  s.body_zh = zh.map((x) => `<p>${x}</p>`).join('');
  s.summary = en[0];
  s.summary_zh = zh[0];
  for (const k of ['details', 'details_zh', 'sections', 'sections_zh']) delete s[k];
  log.push('2 · copyright-protection: description replaced (EN + ZH)');
}

// ---------- 3 · Global Trademark Strategy and Planning: delete the repeated second intro paragraph ----------
{
  const s = svc('global-trademark-consultancy');
  const before = [s.body, s.body_zh];
  s.body = s.body.replace(/<p>Based on your business plans[\s\S]*?<\/p>/, '');
  s.body_zh = s.body_zh.replace(/<p>根据您的业务规划[\s\S]*?<\/p>/, '');
  const bullets = (h) => (h.match(/<li>/g) || []).length;
  if (bullets(s.body) !== 5 || bullets(s.body_zh) !== 5) throw new Error('Expected 5 service bullets in each language');
  if ((s.body.match(/<p>/g) || []).length !== 1 || (s.body_zh.match(/<p>/g) || []).length !== 1) throw new Error('Expected exactly one intro paragraph');
  log.push('3 · global-trademark-consultancy: ' + (before[0] !== s.body || before[1] !== s.body_zh ? 'duplicate intro removed (EN + ZH)' : 'already clean'));
}

// ---------- 4 · Correct only if old copy remains ----------
const CURRENT = {
  'trademark-renewal-and-maintenance': [
    'We monitor renewal and maintenance deadlines and coordinate filings, use declarations and supporting evidence where required. Requirements vary by jurisdiction; we help clients identify upcoming obligations and prepare necessary materials in advance.',
    '我们监控续展及维护期限，协调续展、使用声明及必要证据的提交。各司法辖区要求不同，我们协助客户识别即将到期的义务并提前准备所需材料。'],
  'trademark-licensing-service': [
    'We assist with trademark licensing arrangements, including coordinating agreement drafting and review, defining covered marks, goods, territories and permitted use, and arranging recordal where applicable. Local counsel advises on local legal requirements.',
    '我们协助商标许可安排，包括协调许可协议起草及审核，明确许可商标、商品服务、地域及使用范围，并在适用情况下办理备案。当地律师就当地法律要求提供意见。'],
  'trademark-infringement-investigation': [
    'We investigate suspected trademark infringement, identify relevant parties and channels, collect available evidence and assess practical next steps with local professionals. Investigations may support warning letters, platform complaints, negotiations or legal proceedings.',
    '我们调查涉嫌商标侵权的行为，识别相关主体及渠道，收集可获得的证据，并与当地专业人士评估后续措施。调查可为警告函、平台投诉、谈判或法律程序提供支持。'],
};
for (const [slug, [en, zh]] of Object.entries(CURRENT)) {
  const s = svc(slug);
  const ok = s.body === `<p>${en}</p>` && s.body_zh === `<p>${zh}</p>`;
  if (!ok) { s.body = `<p>${en}</p>`; s.body_zh = `<p>${zh}</p>`; }
  log.push(`4 · ${slug}: ${ok ? 'already current, no change' : 'old copy replaced'}`);
}

// ================= Part B · Awards & Recognition and Insights =================

// ---------- B1 · Awards & Recognition (About page): company and founder recognition shown separately ----------
// Images live in data/awards/ (never served directly) and are streamed by api/award.php only while
// "Name the awards" (settings.showNamedAwards) is ticked, i.e. after public use is cleared.
// 02-guangzhou-expert.jpg is the redacted copy (certificate no., QR code and seal number covered);
// the original is kept for internal use in private-backup/awards-original/ and is never packaged.
const img = (f) => `api/award.php?f=${f}`;
{
  const aw = c.pages.about.awards;
  for (const k of ['intro', 'intro_zh', 'items']) delete aw[k];
  aw.groups = [
    {
      key: 'company', title: 'Company recognition', title_zh: '公司荣誉',
      items: [
        { title: 'Outstanding Trademark Partner — Kuaishou', title_zh: '快手优秀商标合作伙伴',
          text: 'TMSG received recognition from Kuaishou as an outstanding trademark partner.',
          text_zh: 'TMSG 获得快手授予的优秀商标合作伙伴荣誉。',
          image: img('04-kuaishou.jpg'), imageAlt: 'Kuaishou Outstanding Trademark Partner award plaque presented to Trademark Global Search, LLC', imageAlt_zh: '快手授予品牌环球检索有限责任公司的优秀商标合作伙伴奖牌' },
        { title: 'Outstanding IP Service Provider — Kingsoft Cloud', title_zh: '金山云优秀知识产权服务商',
          text: 'TMSG received recognition from Kingsoft Cloud as an outstanding intellectual property service provider.',
          text_zh: 'TMSG 获得金山云授予的优秀知识产权服务商荣誉。',
          image: img('05-kingsoft-cloud.jpg'), imageAlt: 'Kingsoft Cloud outstanding IP service provider trophy for TMSG', imageAlt_zh: '金山云授予 TMSG 的优秀知识产权服务机构奖杯' },
        { title: 'Trusted Trademark Service Provider — Lianjia', title_zh: '链家可信赖商标服务商',
          text: 'Company records identify TMSG as a recipient of Lianjia’s trusted trademark service provider recognition.',
          text_zh: '公司资料记载，TMSG 获得链家授予的可信赖商标服务商荣誉。' }, // no image located: text-only card
      ],
    },
    {
      key: 'founder', title: 'Founder’s professional recognition', title_zh: '创始人专业荣誉',
      note: 'These are past individual appointments of TMSG founder Tao Wang. They are listed for reference and do not indicate current membership.',
      note_zh: '以上为 TMSG 创始人汪涛先生过往获得的个人聘任，仅供参考，不代表目前仍为相关专家库成员。',
      items: [
        { title: 'Expert for Overseas IP Protection Assistance (Beijing)', title_zh: '北京海外知识产权保护援助专家',
          text: 'TMSG founder Tao Wang received an appointment as an expert for overseas IP protection assistance in Beijing.',
          text_zh: '汪涛先生曾获聘为北京海外知识产权保护援助专家。',
          image: img('01-beijing-expert.jpg'), imageAlt: 'Letter of appointment naming Tao Wang as a Beijing overseas IP protection assistance expert', imageAlt_zh: '聘请汪涛为北京市海外知识产权维权援助专家的聘书' },
        { title: 'Guangzhou Intellectual Property Exchange Center Expert Pool', title_zh: '广州知识产权交易中心专家库入库专家',
          text: 'Tao Wang was selected for the expert pool of the Guangzhou Intellectual Property Exchange Center.',
          text_zh: '汪涛先生曾入选广州知识产权交易中心专家库。',
          image: img('02-guangzhou-expert.jpg'), imageAlt: 'Guangzhou IP Exchange Center expert database certificate for Tao Wang (identifiers redacted)', imageAlt_zh: '广州知识产权交易中心颁发给汪涛的入库专家荣誉证书（编号已遮盖）' },
        { title: 'Greater Bay Area International IP Talent Harbor Expert Pool', title_zh: '粤港澳大湾区国际知识产权人才港专家库专家',
          text: 'Tao Wang received an appointment to the expert pool of the Guangdong–Hong Kong–Macao Greater Bay Area International IP Talent Harbor.',
          text_zh: '汪涛先生曾获聘为粤港澳大湾区国际知识产权人才港专家库专家。',
          image: img('03-gba-expert.jpg'), imageAlt: 'Letter of appointment naming Tao Wang to the Greater Bay Area International IP Talent Harbor expert pool', imageAlt_zh: '聘请汪涛担任粤港澳大湾区国际知识产权人才港专家库成员专家的聘书' },
      ],
    },
  ];
  for (const g of aw.groups) for (const it of g.items) if (it.image) {
    const f = it.image.split('=')[1];
    if (!fs.existsSync(path.join(ROOT, 'backend/data/awards', f))) throw new Error('Missing award image ' + f);
  }
  log.push('B1 · about: awards split into company (3) and founder (3) recognition; 5 images, Lianjia text-only');
}

// ---------- B2 · Insights: summaries, full articles, detail routes /insights/<slug> ----------
{
  const ins = c.pages.insights;
  const TODAY = '2026-12-02'; // staging date; set to the actual launch date at release
  const body = (sections) => sections.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join('');
  const prev = Object.fromEntries(ins.articles.map((a) => [a.service, a]));
  const A = [
    {
      slug: 'madrid-vs-direct-filings', service: 'madrid-system-filing-and-management',
      title: 'Madrid System or Direct National Filings: Which Route Should You Choose?',
      title_zh: '马德里国际商标注册与单一国家申请：如何选择？',
      text: 'A global trademark filing strategy should reflect target markets, ownership, budgets and long-term management needs. Madrid System filings and direct national or regional applications can complement each other.',
      text_zh: '全球商标布局需要结合目标市场、权利主体、预算以及长期管理需求。马德里国际注册与单一国家或区域申请并非相互排斥，合理组合往往更适合企业的实际业务。',
      body: body([
        ['1. Understanding the two filing routes', 'The Madrid System enables eligible applicants with a basic application or registration to seek protection in designated members through their office of origin. WIPO administers international registration, but designated offices determine protection under their own laws. Direct filings are made with the relevant national office; regional systems, such as the EU trademark system, offer another option. Protection ultimately depends on the applicable jurisdiction.'],
        ['2. Madrid advantages and limitations', 'Centralized filing, subsequent designation, renewal and certain recordals can simplify management across multiple member markets. Fees vary by designation, class and scope, and local refusals or oppositions may require local counsel and additional expense. During the first five years, international registration depends on the basic mark. Loss of that basic right may affect the international registration; transformation may be available subject to strict deadlines and additional costs.'],
        ['3. When direct filing may be preferable', 'Direct filing may be preferable when a target market is outside the Madrid System, the applicant lacks eligibility, the basic mark faces significant risk, or local examination practice calls for a tailored filing strategy. Independent filings in key markets can also reduce exposure to loss of the basic mark. They generally require separate management of local procedures, fees and deadlines.'],
        ['4. Building a combined filing strategy', 'Start by prioritizing markets according to sales, manufacturing, financing, licensing and expansion plans. Confirm the applicant, mark, goods and services, and earlier rights. Compare expected official fees, professional fees, examination risks and maintenance costs. A company might file directly in key markets and use Madrid designations elsewhere, adding markets as its business expands. Track applicable priority deadlines separately rather than delaying all filings until the entire plan is finalized.'],
        ['5. How TMSG can help', 'TMSG assists with global filing strategies, route and cost comparisons, local agent coordination, international registration, examination responses and ongoing portfolio management. We recommend defining protection scope and budgets before filing and periodically reviewing portfolios as business needs evolve.'],
      ]),
      body_zh: body([
        ['一、两种申请途径的基本区别', '马德里体系允许符合资格的申请人通过原属局提交国际申请，并指定希望获得保护的成员。申请人通常需要在原属局拥有基础申请或注册。世界知识产权组织（WIPO）办理国际注册的形式审查及登记，各指定成员仍依据当地法律决定是否给予保护。单一国家申请则直接向目标国家主管机关提交；欧盟等区域制度也可作为独立选择。不同途径最终获得的保护均受相关司法辖区法律约束。'],
        ['二、马德里体系的优势与限制', '当同一商标需要覆盖多个成员市场时，集中申请、后期指定、续展及部分变更手续有助于减少重复管理工作。不过，官费因指定成员、类别和申请范围而异；如发生临时驳回、异议或其他当地程序，仍可能需要当地律师并产生额外费用。国际注册最初五年依赖基础商标，基础权利失效可能影响国际注册。符合条件时可考虑转化，但存在严格期限及新增费用。'],
        ['三、何时考虑直接申请', '如果目标市场不属于马德里体系、企业无法满足国际申请资格、基础商标存在较大争议风险，或者需要针对当地审查实践调整申请方案，直接申请可能更加合适。对于重要市场，独立申请也可以降低基础商标失效所造成的连带影响。直接申请通常需要逐一管理当地程序、费用和期限，因此应提前建立统一台账。'],
        ['四、如何制定组合申请方案', '建议先根据实际销售、生产、融资、授权和未来扩张计划确定优先国家；核查申请主体、商标图样、商品服务及在先权利；再比较两种途径的预计官费、代理费、审查风险和维护成本。举例而言，企业可以对核心市场采用直接申请，对其他符合条件的成员市场采用马德里指定，并根据业务发展开展后期指定。涉及优先权时，应单独核算适用期限，不应等待全部市场方案确定后才行动。'],
        ['五、TMSG 如何协助', 'TMSG 可协助企业制定全球商标布局方案，比较申请途径及费用，协调当地代理、国际注册、审查意见答复和后续资产管理。我们建议在正式申请前明确保护范围和预算，并根据业务变化定期复核全球商标组合。'],
      ]),
      references: ['https://www.wipo.int/en/web/madrid-system/faq', 'https://www.wipo.int/publications/en/details.jsp?id=4707&plang=EN'],
    },
    {
      slug: 'us-trademark-clearance', service: 'us-trademark-availability-search',
      title: 'Trademark Clearance and Risk Assessment Before Entering the U.S. Market',
      title_zh: '品牌进入美国市场前的商标检索与风险评估',
      text: 'U.S. trademark protection involves both registrability and commercial-use risk. Businesses should consider clearance before committing to a brand name, launch, packaging or advertising.',
      text_zh: '美国商标保护不仅涉及注册可行性，也涉及商业使用风险。企业应在品牌命名、产品上市、包装制作及广告投入前开展与业务范围相匹配的检索。',
      body: body([
        ['1. Why exact-match searches are insufficient', 'Likelihood-of-confusion analysis extends beyond identical names. Appearance, sound, meaning, overall commercial impression and the relationship between goods and services can matter. Goods and services in different Nice classes may still be related; software and associated online services, for example, may overlap commercially.'],
        ['2. Federal records and common-law searches', 'USPTO database searches should cover earlier registrations and applications, considering spelling variants, word order, pronunciation and related goods or services. Actual U.S. use can create unregistered rights, so agreed searches may also cover websites, marketplaces, social media, app stores, business names and other market sources. A market reference should be evaluated for the nature, timing, geography and scope of use rather than automatically treated as proof of priority.'],
        ['3. Registration risk versus use risk', 'Filing or obtaining a registration does not establish that every commercial use is risk-free. Earlier unregistered rights, overlapping sales channels and how the brand is actually presented may influence later disputes. Conversely, a search hit does not automatically require abandoning a mark; the overall marks, rights, actual use and alternatives should be evaluated. Qualified counsel should advise on specific infringement questions.'],
        ['4. From screening to actionable reporting', 'A staged process can begin with screening for obvious conflicts, followed by comprehensive searches for shortlisted marks and evaluation of key risks in light of market plans. A useful report identifies search scope, principal conflicts, related goods or services, market-use leads, risk levels and recommendations such as revising a name, narrowing scope or investigating further. Database coverage, update timing and evidence availability limit any search.'],
        ['5. Integrating clearance into business decisions', 'Businesses entering U.S. e-commerce, software, automotive or consumer markets should consider clearance before substantial investment in packaging, inventory, advertising and distribution. TMSG coordinates preliminary screening, comprehensive searches, common-law searches and risk assessment to support filing and brand-use decisions. No search guarantees registration or absence of infringement.'],
      ]),
      body_zh: body([
        ['一、为什么简单查重不够', '美国商标审查及争议处理中，混淆可能性分析并不限于名称是否完全相同。标志的外观、发音、含义和整体商业印象，以及商品服务的相关性，均可能影响判断。不同尼斯类别的商品服务也可能相关。例如，软件与相关在线服务可能存在市场联系，不能仅依据类别不同排除风险。'],
        ['二、官方检索与普通法检索', 'USPTO 数据库检索应覆盖在先注册及申请，结合拼写变体、词序、发音和相关商品服务进行分析。美国实际使用可能形成未注册商标权利，因此还应按委托范围排查网站、电商平台、社交媒体、应用商店、企业名称及其他市场使用信息。发现未注册标识时，应进一步核实使用性质、时间、地域和商品服务，不应仅凭网页出现就认定存在优先权。'],
        ['三、区分注册风险与使用风险', '商标能够申请或取得注册，并不代表其在所有商业场景下均无侵权风险。在先未注册权利、销售渠道重叠、品牌实际展示方式等可能影响后续争议。反之，某项官方检索结果也不一定意味着必须放弃品牌，应结合标志整体、权利范围、实际使用及可选方案进一步分析。涉及具体侵权法律判断时，应由具备相应资格的律师提供意见。'],
        ['四、从候选名称筛选到报告交付', '建议采用分阶段方式：首先进行初步筛查，排除明显冲突；其次对重点候选名称开展全面检索；最后结合市场计划评估关键风险。报告应列明检索范围、主要冲突、相关商品服务、市场使用线索、风险等级和建议，例如调整名称、缩小项目范围或进一步调查。检索存在数据库覆盖、信息更新时间和可获得证据等限制，应在决策时一并考虑。'],
        ['五、将检索纳入商业决策', '对于拟在美国开展电商、软件、汽车、消费品等业务的企业，建议在大量投入包装、库存、广告和渠道建设前完成重点风险核查。TMSG 可提供初步筛查、深度检索、普通法检索及风险评估协调服务，协助客户制定更稳妥的申请和品牌使用策略。检索不能保证注册成功或不存在侵权。'],
      ]),
      references: ['https://www.uspto.gov/trademarks/search/comprehensive-clearance-search-similar-trademarks', 'https://www.uspto.gov/trademarks/search/likelihood-confusion'],
    },
    {
      slug: 'online-brand-infringement', service: 'online-brand-monitoring-and-enforcement',
      title: 'Responding to Online Brand Infringement: A Practical Guide',
      title_zh: '全球网络品牌侵权监测与维权实务',
      text: 'After a brand enters international markets, counterfeit goods, impersonating accounts, copied apps and infringing websites can undermine consumer trust and commercial interests. Effective protection combines monitoring, evidence verification, appropriate complaints and follow-up.',
      text_zh: '品牌进入国际市场后，假冒商品、仿冒账号、盗版应用及侵权网站可能影响消费者信任和商业利益。有效保护应结合持续监测、证据核查、适当投诉及后续跟进。',
      body: body([
        ['1. Define monitoring scope and priorities', 'Build monitoring rules using brand names, logos, product characteristics and priority markets. Marketplaces, social media, app stores, search engines and independent websites present different risks; set monitoring frequency accordingly. Suspected counterfeit sales, fraudulent redirection, impersonating accounts and malicious imitation apps may merit priority review.'],
        ['2. Verify leads and preserve evidence', 'Record full URLs, screenshots, discovery dates, seller or account details and relevant evidence of rights. Where appropriate, document prices, sales territories and transaction information. Distinguish suspected counterfeits from lawful resale, commentary and other potentially legitimate uses. Avoid asserting infringement before reviewing the facts.'],
        ['3. Select the appropriate complaint channel', 'Platforms use different reporting processes. Select trademark, copyright or other applicable channels according to the conduct, and verify territorial scope, ownership and authorization. The U.S. DMCA notice-and-takedown process concerns copyright infringement, not trademark disputes generally. Complaints should accurately identify rights and the specific material at issue; complex cases may require local legal advice.'],
        ['4. Follow up and assess escalation', 'A complaint does not guarantee removal. A platform may request more evidence, reject a report or receive an appeal. Track outcomes and reasons, then assess additional evidence, resubmission or other lawful routes. Persistent, high-value or complex cross-border matters may warrant consideration of warning letters, domain disputes, customs measures or litigation, subject to costs and enforceability.'],
        ['5. Build an ongoing protection program', 'Maintain a central record of leads and evidence, and regularly review new findings, verification results, complaint status and repeat activity. Use those results to refine monitoring rules. TMSG assists with multi-platform monitoring, verification, evidence preservation, complaints and follow-up, connecting online enforcement with trademark portfolio management. Scope, frequency, fees and enforcement routes are agreed with clients; successful removal cannot be guaranteed.'],
      ]),
      body_zh: body([
        ['一、建立监测范围与优先级', '根据品牌名称、商标图样、产品特征及重点市场建立关键词和监测规则。电商平台、社交媒体、应用商店、搜索引擎和独立网站的风险类型有所不同，应结合实际渠道确定监测频率。对假冒销售、诈骗引流、仿冒官方账号及恶意应用等可能造成较大损害的线索，可优先核查。'],
        ['二、核查线索与保存证据', '发现疑似侵权内容后，应记录完整链接、页面截图、发现日期、销售主体及可获得的账号信息，并保存相关权利证明。必要时记录商品价格、销售区域及交易信息。注意区分真正的假冒商品、合法转售、评论性使用和其他可能存在合法依据的情形。未经核查不宜直接认定侵权。'],
        ['三、选择合适的投诉渠道', '各平台通常有不同的知识产权投诉程序，权利人应根据侵权类型选择商标、版权或其他适用渠道，并核查地域、权属和授权文件。美国 DMCA 通知下架程序主要针对版权侵权，而非所有商标争议。投诉应准确陈述权利基础和具体侵权内容，避免超出权利范围；涉及复杂争议时，建议先征求当地律师意见。'],
        ['四、跟进处置并评估升级措施', '提交投诉不代表一定下架。平台可能要求补充证据、拒绝投诉或收到对方申诉。应记录处理状态和反馈原因，评估是否补充资料、重新提交或通过其他合法渠道处理。对持续侵权、高价值损失或跨境复杂案件，可进一步考虑警告函、域名争议程序、海关保护或诉讼，并评估成本及可执行性。'],
        ['五、建立长期品牌保护机制', '建议建立统一的侵权线索及证据台账，定期统计新增线索、核查结果、投诉状态和重复侵权情况，并根据结果优化关键词与监测范围。TMSG 可协助开展多平台监测、线索核查、证据留存、投诉及结果跟进，将市场净化与商标资产管理相结合。具体范围、频率、费用及处置路径根据客户需求约定，不保证所有投诉均能成功。'],
      ]),
      references: ['https://www.copyright.gov/512/', 'https://www.copyright.gov/dmca-directory/'],
    },
  ];
  const OLD = { 'madrid-system-filing-and-management': 'madrid-or-national-filings', 'us-trademark-availability-search': 'before-launching-in-the-us', 'online-brand-monitoring-and-enforcement': 'responding-to-online-infringement' };
  ins.articles = A.map((a) => {
    const p = prev[a.service] || {};
    const svcItem = svc(a.service);
    return {
      ...a,
      oldSlugs: [OLD[a.service]],
      date: p.date || TODAY,
      author: 'TMSG editorial team', author_zh: 'TMSG 编辑团队',
      disclaimer: 'This article provides general information and is not legal advice for a specific matter.',
      disclaimer_zh: '本文为一般性信息，不构成针对具体案件的法律意见。',
      serviceLabel: p.serviceLabel || svcItem.title, serviceLabel_zh: p.serviceLabel_zh || svcItem.title_zh,
    };
  });
  log.push('B2 · insights: 3 full articles (EN + ZH) at /insights/<slug>, listing summaries updated');
}

// ---------- checks ----------
const json = JSON.stringify(c);
if (/author.{0,2}s right/i.test(json)) throw new Error('Obsolete copyright paragraph still present');
if (/Based on your business plans|根据您的业务规划/.test(json)) throw new Error('Duplicate strategy intro still present');

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(log.join('\n'));
