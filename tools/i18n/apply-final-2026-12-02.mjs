// "Final content & release handover" (2 December 2026). Run after the earlier two scripts:
//   node tools/i18n/apply-revision-2026-11.mjs && node tools/i18n/apply-followup-2026-11-29.mjs && node tools/i18n/apply-final-2026-12-02.mjs
// Idempotent. Supersedes conflicting earlier copy (task IDs from the 2 Dec staging handback in comments).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const p = (s) => `<p>${s}</p>`;
const log = [];
const firstEn = (s) => s.split(/(?<=\.)\s+(?=[A-Z])/)[0];
const firstZh = (s) => (s.match(/^[^。]*。/) || [s])[0];

// ---------- 02–05 · Services (tasks 15–16): full body = supplied copy; card = its first sentence ----------
const SVC = [
  [127, null, null,
    'We screen proposed trademarks in agreed markets to identify obvious identical or similar earlier marks. The results help prioritize candidate names and determine whether a more comprehensive search is appropriate. Search coverage, databases and fees are agreed before work begins. A preliminary search does not establish availability or guarantee registration or safe use.',
    '我们针对拟使用商标在约定市场开展初步筛查，识别明显相同或近似的在先商标，协助筛选候选名称并判断是否需要进一步全面检索。检索范围、数据库及费用在委托前确认。初步检索不等同于全面风险评估，也不保证注册成功或使用无风险。'],
  [132, null, '全球商标深度检索',
    'We coordinate trademark clearance searches in target jurisdictions before filing or launching a brand. Searches cover relevant official trademark records and, where agreed and available, other market-use sources. We review potentially conflicting marks, relevant goods and services, and local registration and use risks with local professionals where needed. Findings support filing strategies, alternative names or adjustments to the scope of protection. Search limitations and fees are agreed in advance; results are not a guarantee.',
    '我们在商标申请或品牌上线前协调目标司法辖区的商标深度检索。检索覆盖相关官方商标档案，并在约定且可获得的情况下检索其他市场使用信息。我们分析潜在冲突商标、相关商品服务及当地注册和使用风险，必要时协调当地专业人士。检索结果用于制定申请策略、筛选替代名称或调整保护范围。检索限制及费用事先确认，不保证结果。'],
  [134, null, null,
    'We coordinate national, regional and Madrid System trademark filings based on target markets, ownership and business priorities. Our team assists with goods and services descriptions, filing documents, local requirements, prosecution and registration reporting. We track progress and advise on subsequent maintenance requirements with local professionals.',
    '我们根据目标市场、权属安排及业务重点协调单一国家、区域及马德里国际商标申请，协助拟定商品服务项目、准备申请文件、核查当地要求、跟进审查及注册，并与当地专业人士协调后续维护事项。'],
  [136, null, '商标审查意见答复',
    'We review examination reports and provisional refusals, identify the grounds and applicable deadlines, assess response options and coordinate evidence and submissions with qualified local counsel. We explain potential amendments, arguments and costs before proceeding.',
    '我们审查商标审查意见及临时驳回通知，明确理由和期限，评估答复方案，并协调具备资格的当地律师准备证据及答复文件。在办理前说明可能的修改、抗辩方案及费用。'],
  [137, null, '商标驳回复审及上诉',
    'We assess refusal decisions, applicable review or appeal procedures, deadlines and available evidence. Working with qualified local counsel, we develop a response strategy and coordinate submissions and case progress. We explain the available options and risks; outcomes depend on the facts and applicable law.',
    '我们评估驳回决定、适用复审或上诉程序、期限及可用证据，并与具备资格的当地律师制定应对策略，协调提交文件及案件进展。我们说明可选方案及风险，结果取决于具体事实及适用法律。'],
  [138, null, '商标异议及撤销答辩',
    'We assist applicants and owners facing third-party opposition, cancellation or invalidation proceedings. We assess the claims, identify procedural deadlines, coordinate defense evidence and submissions, and explore settlement options with local counsel. This defensive service is separate from filing an opposition against a third-party application.',
    '我们协助商标申请人及权利人应对第三方异议、撤销或无效程序，评估对方主张、明确程序期限、协调答辩证据及文件，并与当地律师探讨和解方案。本服务与主动针对第三方商标申请提出异议的服务相区分。'],
  [148, 'Trademark Litigation & Dispute Resolution', '商标诉讼及争议解决',
    'We coordinate complex international trademark disputes, including infringement matters, administrative and court proceedings, and settlement negotiations. Our team assists with case assessment, evidence organization, strategy coordination, progress reporting and budget management. Qualified local attorneys provide jurisdiction-specific legal advice and court representation.',
    '我们协调复杂跨国商标争议，包括侵权案件、行政及司法程序和和解谈判，协助案件评估、证据整理、策略协调、进度汇报及预算管理。由具备当地执业资格的律师提供当地法律意见及诉讼代理。'],
  [135, 'Trademark Portfolio Management', '商标资产管理',
    'We maintain centralized records of trademark applications and registrations, track case status and deadlines, and coordinate renewals, ownership changes and other maintenance work. Regular reporting helps clients review protection coverage, prioritize actions and manage international portfolios efficiently.',
    '我们集中管理商标申请及注册档案，跟进案件状态及期限，协调续展、权属变更及其他维护工作，并通过定期报告协助客户审查保护范围、确定工作重点及高效管理全球商标资产。'],
  [144, null, '商标续展及维护',
    'We monitor renewal and maintenance deadlines and coordinate filings, use declarations and supporting evidence where required. Requirements vary by jurisdiction; we help clients identify upcoming obligations and prepare necessary materials in advance.',
    '我们监控续展及维护期限，协调续展、使用声明及必要证据的提交。各司法辖区要求不同，我们协助客户识别即将到期的义务并提前准备所需材料。'],
  [145, null, null,
    'We assist with trademark licensing arrangements, including coordinating agreement drafting and review, defining covered marks, goods, territories and permitted use, and arranging recordal where applicable. Local counsel advises on local legal requirements.',
    '我们协助商标许可安排，包括协调许可协议起草及审核，明确许可商标、商品服务、地域及使用范围，并在适用情况下办理备案。当地律师就当地法律要求提供意见。'],
  [150, null, null,
    'We review trademark portfolios in connection with business transactions, licensing, financing and pre-IPO risk assessment. Our work includes checking ownership, status, scope of protection and potential disputes, identifying gaps and recommending corrective steps.',
    '我们针对商业交易、许可、融资及上市前风险评估开展商标资产核查，包括权属、状态、保护范围和潜在争议，识别缺漏并提出纠正建议。'],
  [151, null, '商标资产审计及权利恢复',
    'We identify missing records, ownership inconsistencies, missed deadlines and abnormal application or registration statuses. We verify records with local professionals and assess corrective or recovery options where legally available. Recovery is not guaranteed.',
    '我们排查档案缺漏、权属不一致、期限遗漏及申请或注册异常状态，与当地专业人士核实档案，并在法律允许的情况下评估纠正或恢复方案。不保证权利恢复结果。'],
  [146, null, '海关备案与边境执法',
    'We assess customs protection options and coordinate recordal of eligible intellectual property rights, supporting documents and border enforcement measures against suspected counterfeit goods. Procedures and availability vary by jurisdiction.',
    '我们评估海关保护方案，协调符合条件的知识产权备案、证明文件准备及针对涉嫌假冒商品的边境执法措施。具体程序及适用条件因司法辖区而异。'],
  [147, null, null,
    'We investigate suspected trademark infringement, identify relevant parties and channels, collect available evidence and assess practical next steps with local professionals. Investigations may support warning letters, platform complaints, negotiations or legal proceedings.',
    '我们调查涉嫌商标侵权的行为，识别相关主体及渠道，收集可获得的证据，并与当地专业人士评估后续措施。调查可为警告函、平台投诉、谈判或法律程序提供支持。'],
  [152, null, null,
    'We assist businesses and creators with copyright registration, ownership documentation and copyright protection for eligible software, games, audiovisual works, artwork and other creative works. We coordinate supporting materials, infringement investigations and online complaints based on applicable jurisdiction and platform requirements.',
    '我们协助企业及创作者就符合条件的软件、游戏、视听作品、美术作品及其他创意作品办理版权登记、权属文件管理及版权保护，并根据适用司法辖区及平台要求协调证明材料、侵权调查及网络投诉。'],
];
for (const [id, title, titleZh, en, zh] of SVC) {
  const s = c.services.find((x) => x.id === id);
  if (!s) throw new Error('Service not found: ' + id);
  if (title) s.title = title;
  if (titleZh) s.title_zh = titleZh;
  s.body = p(en); s.body_zh = p(zh);
  s.summary = firstEn(en); s.summary_zh = firstZh(zh);
  delete s.bodyFromFollowup;
  log.push(`service ${id} ${s.slug}: body + card replaced`);
}

// ---------- 06 · Company facts, figures, contact, recognition (tasks 18, 20) ----------
const st = c.settings;
st.showStats = true;
st.stats = [
  { value: '2016', value_zh: '2016年', label: 'Established', label_zh: '成立' },
  { value: '18+', value_zh: '18年以上', label: 'Years of founder experience', label_zh: '创始人从业经验' },
  { value: '15,000+', value_zh: '15,000余件', label: 'Overseas trademark matters handled by our founder', label_zh: '创始人累计处理海外商标事务' },
  { value: '1,000+', value_zh: '1,000余件', label: 'Overseas trademark dispute cases handled by our founder', label_zh: '创始人累计处理海外商标争议案件' },
  { value: '400+', value_zh: '400余家', label: 'Global partner law firms and IP agencies', label_zh: '全球合作律所及知识产权代理机构' },
];
st.address = '137 E Elm Street, Greenwich, CT 06830, USA';
st.phone = '+1 917-720-5598';
st.email = 'support@trademarkglobalsearch.com';
st.emailDirect = 'tao.wang@trademarkglobalsearch.com';
st.searchIndexing = st.searchIndexing === true; // staging stays noindex until ticked in Admin at production release
st.showNamedAwards = st.showNamedAwards === true; // named awards stay private until attribution is cleared
st.privacyNote = 'We use the details you submit in this form (name, contact details, company, service of interest and message), together with your IP address for spam prevention, only to respond to your inquiry. Submissions are stored in our website’s inquiry system and sent to our team at support@trademarkglobalsearch.com.';
st.privacyNote_zh = '您通过本表单提交的信息（姓名、联系方式、公司、咨询服务及留言）以及用于防范垃圾信息的IP地址，仅用于回复您的咨询。提交内容将保存在本网站的咨询管理系统中，并发送至我们的团队邮箱 support@trademarkglobalsearch.com。';

// The approved About paragraph is the page lead (settings.description); the body adds the organization fact.
const about = c.pages.about;
about.body = p('Trademark Global Search, LLC was organized in Wyoming on March 6, 2016 and is based in Greenwich, Connecticut, USA.');
about.body_zh = p('品牌环球检索有限责任公司于2016年3月6日在美国怀俄明州设立，位于美国康涅狄格州格林威治。');
about.awards = {
  title: 'Awards & Recognition', title_zh: '荣誉与认可',
  intro: 'Our company materials record recognition for trademark and intellectual property services, including the Trusted Trademark Service Provider award from Lianjia, Outstanding Trademark Partner award from Kuaishou and Outstanding IP Service Provider award from Kingsoft Cloud.',
  intro_zh: '公司资料记载的知识产权服务荣誉包括链家可信赖商标服务商、快手优秀商标合作伙伴及金山云优秀知识产权服务商。',
  items: [
    { title: 'Trusted Trademark Service Provider', title_zh: '可信赖商标服务商', by: 'Lianjia', by_zh: '链家' },
    { title: 'Outstanding Trademark Partner', title_zh: '优秀商标合作伙伴', by: 'Kuaishou', by_zh: '快手' },
    { title: 'Outstanding IP Service Provider', title_zh: '优秀知识产权服务商', by: 'Kingsoft Cloud', by_zh: '金山云' },
  ],
  generic: { title: 'Recognition for trademark and IP services', title_zh: '商标及知识产权服务荣誉' },
};
log.push('settings: 5 figures published, contact confirmed, privacy note; about: approved copy + organization fact + awards');

// ---------- 07 · Team (tasks 28, 30, 31, 32) ----------
const REMOVE = ['felipe-rubio'];
const EXCLUDED_NAMES = ['Qin Cui', 'Xinying Duan', 'Yating He', 'Mi Zhou', 'Qiling Lu', 'Felipe Rubio'];
c.team = c.team.filter((m) => !REMOVE.includes(m.slug) && !EXCLUDED_NAMES.includes(m.name));
const wei = c.team.find((m) => m.slug === 'wei-wan');
wei.name = 'Wei Wan';
wei.role = 'IP Procedures Assistant';
wei.role_zh = '知识产权流程助理';
wei.bio_zh = wei.bio_zh.replace(/^<p>(知识产权)?流程助理。/, '<p>知识产权流程助理。');
for (const slug of ['susie-huang', 'lixian-lu']) {
  const m = c.team.find((x) => x.slug === slug);
  if (/(19|20)\d\d/.test(m.bio + m.bio_zh)) throw new Error('Disputed date still in bio: ' + slug);
}
const zhou = c.team.find((m) => m.slug === 'zhou-yaling');
Object.assign(zhou, {
  draft: false, group: 'partner', name: 'Zhou Yaling', name_zh: '周亚玲', role: 'Attorney', role_zh: '律师',
  expertise: 'Cross-border intellectual property protection, trademark strategy, anti-counterfeiting and dispute resolution.',
  expertise_zh: '跨境知识产权保护；商标布局；打假维权；争议解决。',
  bio: p('Zhou focuses on cross-border intellectual property protection, trademark strategy, anti-counterfeiting and dispute resolution. Her experience includes assisting international businesses with IP matters in China and Chinese businesses with overseas IP protection. She holds an LL.M. from the University of Connecticut School of Law and a Bachelor of Laws from China University of Political Science and Law.'),
  bio_zh: p('周律师专注于跨境知识产权保护、商标布局、打假维权及争议解决，具有协助国际企业处理中国知识产权事务及协助中国企业开展海外知识产权保护的经验。拥有康涅狄格大学法学院法学硕士及中国政法大学法学学士学位。'),
});
const drafts = c.team.filter((m) => m.draft).map((m) => m.slug);
log.push(`team: removed ${REMOVE.join(', ')}; Wei Wan retitled; Zhou Yaling published (partner); remaining drafts: ${drafts.length ? drafts.join(', ') : 'none'}`);

// ---------- 08–10 · Case studies, Global network, Insights (task 33) ----------
c.pages.cases = {
  title: 'Case Studies', title_zh: '经典案例',
  lead: 'Selected matters, summarized without client names, marks or confidential terms.',
  lead_zh: '部分案例摘要，不披露客户名称、商标或保密条款。',
  summary: 'Anonymized examples of international trademark disputes, portfolios and risk reviews coordinated by TMSG.',
  summary_zh: 'TMSG协调处理的跨国商标争议、全球商标布局及风险评估匿名案例。',
  body: '', body_zh: '',
  items: [
    { icon: 'car', title: 'Cross-border automotive trademark disputes', title_zh: '汽车行业跨国商标争议',
      text: 'An automotive manufacturer faced trademark disputes across more than 20 countries. TMSG coordinated local proceedings and settlement negotiations, helping secure trademark protection in the markets sought.',
      text_zh: '某汽车企业在20多个国家面临商标争议。TMSG协调当地程序及和解谈判，协助客户在目标市场获得商标保护。' },
    { icon: 'cloud', title: 'International technology portfolio', title_zh: '科技企业全球商标布局',
      text: 'A software and cloud-services business required trademark protection across major international markets. TMSG coordinated more than 300 trademark registrations and addressed U.S. trademark obstacles before the client’s IPO.',
      text_zh: '某软件及云服务企业需要在多个主要市场获得商标保护。TMSG协调300余件商标注册，并协助解决客户上市前的美国商标障碍。' },
    { icon: 'shield', title: 'Pre-IPO brand risk assessment', title_zh: '上市前品牌风险评估',
      text: 'A digital platform required a review of overseas trademark risks ahead of listing. TMSG identified potential conflicts, assisted with mitigation and later coordinated a worldwide filing strategy.',
      text_zh: '某数字平台在上市前需要开展海外商标风险排查。TMSG识别潜在冲突、协助降低风险，并在后续协调全球申请策略。' },
    { icon: 'bag', title: 'Bad-faith registration challenges', title_zh: '海外恶意抢注维权',
      text: 'A consumer-products group faced unauthorized trademark registrations by distributors in multiple markets. TMSG coordinated challenges with local professionals, helping remove registration obstacles.',
      text_zh: '某消费品集团在多个市场面临经销商未经授权的商标注册。TMSG协调当地专业人士提出挑战，协助消除注册障碍。' },
    { icon: 'shield', title: 'Defending trademark rights', title_zh: '商标权利答辩',
      text: 'A fashion business faced infringement and cancellation proceedings in Italy. TMSG coordinated the defense and helped preserve the client’s trademark registration.',
      text_zh: '某时尚企业在意大利面临侵权及撤销程序。TMSG协调答辩，协助维持客户商标注册。' },
  ],
  note: 'Past results do not guarantee future outcomes.', note_zh: '过往结果不代表未来结果。',
  cta: 'Contact our team to discuss a similar matter.', cta_zh: '如有类似事务，欢迎联系我们。',
};
c.pages.network = {
  title: 'Global Network', title_zh: '全球合作网络',
  heading: 'A global network. One coordinated point of contact.', heading_zh: '全球合作网络，统一服务窗口。',
  summary: 'TMSG coordinates with more than 400 law firms and IP agencies worldwide through one central point of contact.',
  summary_zh: 'TMSG与全球400余家律师事务所及知识产权代理机构合作，通过统一服务窗口协调跨境事务。',
  body: p('TMSG maintains long-term cooperation with more than 400 law firms and intellectual property agencies worldwide. We coordinate local filing requirements, trademark prosecution, portfolio maintenance and dispute resolution across jurisdictions, helping clients manage communication, deadlines and costs through one central point of contact.'),
  body_zh: p('TMSG与全球400余家律师事务所及知识产权代理机构保持长期合作。我们协调各司法辖区的申请要求、商标审查、资产维护及争议解决，协助客户通过统一服务窗口管理沟通、期限及费用。'),
  regions: [
    { label: 'North America', label_zh: '北美' }, { label: 'Europe', label_zh: '欧洲' }, { label: 'Asia-Pacific', label_zh: '亚太' },
    { label: 'Latin America', label_zh: '拉丁美洲' }, { label: 'Middle East', label_zh: '中东' }, { label: 'Africa', label_zh: '非洲' },
  ],
  note: 'Partner firms are independent local law firms and IP agencies; they are not TMSG offices or employees.',
  note_zh: '合作机构均为独立的当地律师事务所及知识产权代理机构，并非TMSG的分支机构或员工。',
  cta: 'Contact our team to discuss your target markets and trademark protection needs.',
  cta_zh: '联系我们，了解目标市场及商标保护方案。',
};
const TODAY = '2026-12-02';
c.pages.insights = {
  title: 'Insights', title_zh: '专业文章',
  lead: 'General information, not legal advice', lead_zh: '一般信息，不构成法律意见',
  summary: 'Short articles on international filing routes, U.S. trademark searches and responding to online brand infringement.',
  summary_zh: '关于国际申请途径、美国商标检索及网络品牌侵权应对的专业短文。',
  body: '', body_zh: '',
  articles: [
    { slug: 'madrid-or-national-filings', date: TODAY,
      title: 'Madrid System or direct national filings?', title_zh: '马德里体系还是单一国家申请？',
      text: 'A global filing plan should reflect the target markets, the owner of the mark and the scope of goods and services. International registration through the Madrid System and direct national or regional applications are alternative routes that may be combined. Compare eligibility, local examination requirements, fees and portfolio maintenance before choosing a route. A centralized filing route does not eliminate local examination or guarantee protection in each designated jurisdiction.',
      text_zh: '全球申请方案应结合目标市场、商标权利主体及商品服务范围。马德里国际注册与单一国家或区域申请是可以组合使用的途径。选择前应比较申请资格、当地审查要求、费用及资产维护方式。集中申请并不意味着无需当地审查，也不保证在各指定司法辖区获得保护。',
      service: 'madrid-system-filing-and-management', serviceLabel: 'Madrid System Filing & Management', serviceLabel_zh: '马德里国际商标注册及管理' },
    { slug: 'before-launching-in-the-us', date: TODAY,
      title: 'Before launching a brand in the United States', title_zh: '品牌进入美国市场前的商标检索',
      text: 'An exact-match search alone may overlook similar marks and earlier unregistered market use. A more comprehensive review can examine USPTO records, similarities in appearance and sound, related goods or services and relevant market-use sources. The findings can help a business decide whether to proceed, adjust its proposed name or seek further advice. Search results are not a guarantee of registration or non-infringement.',
      text_zh: '仅检索完全相同的商标可能遗漏近似商标及在先未注册的市场使用。较全面的检索可分析美国官方商标记录、外观及发音近似程度、商品服务相关性及市场使用信息，协助企业决定继续使用、调整拟用名称或进一步咨询。检索结果不保证注册成功或不构成侵权。',
      service: 'us-trademark-availability-search', serviceLabel: 'U.S. Trademark Clearance & Risk Assessment', serviceLabel_zh: '美国商标深度检索与风险评估' },
    { slug: 'responding-to-online-infringement', date: TODAY,
      title: 'Responding to online brand infringement', title_zh: '网络品牌侵权应对',
      text: 'When suspected infringement is identified, record the relevant links, screenshots, dates and available information about the parties involved. Review the applicable rights and platform requirements before submitting a complaint. Monitor the platform response, preserve relevant evidence and evaluate further action if the issue remains unresolved.',
      text_zh: '发现疑似侵权时，应记录相关链接、截图、日期及可获得的主体信息。在提交投诉前核查相关权利及平台要求，并持续跟进平台回复、保存证据，视未解决情况评估进一步措施。',
      service: 'online-brand-monitoring-and-enforcement', serviceLabel: 'Online Brand Monitoring & Enforcement', serviceLabel_zh: '全球数字平台监测与市场净化' },
  ],
  note: 'General information, not legal advice. For advice on a specific matter, contact our team.',
  note_zh: '一般信息，不构成法律意见。如需针对具体事务的意见，请联系我们。',
};
for (const a of c.pages.insights.articles) if (!c.services.some((s) => s.slug === a.service)) throw new Error('Broken article link ' + a.service);
log.push('pages: case-studies, global-network, insights published');

// ---------- checks ----------
const json = JSON.stringify(c);
if (/trademarksearchglobal\.com/i.test(json)) throw new Error('Old email domain still present');
for (const n of EXCLUDED_NAMES) if (json.includes(n)) throw new Error('Excluded person still present: ' + n);
if (/Est\.? Elm/.test(json)) throw new Error('Old address still present');

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(log.join('\n'));
