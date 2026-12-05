// Applies the 29 November 2026 IT follow-up ("Website update — IT handover") on top of
// apply-revision-2026-11.mjs. Run that script first, then this one. Idempotent.
//   node tools/i18n/apply-revision-2026-11.mjs && node tools/i18n/apply-followup-2026-11-29.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const p = (s) => `<p>${s}</p>`;
const log = [];

// 01 — hero (Part A wording, as given in the follow-up).
c.settings.heroText = 'From international trademark strategy, clearance, and registration to portfolio management, dispute resolution, and online enforcement, we provide a single point of contact and coordinate with local counsel and IP partners as needed.';
c.settings.heroText_zh = '从全球商标布局、检索和注册到资产管理、争议解决及网络维权，我们为客户提供统一的服务窗口，并根据需要协调当地律师及知识产权合作伙伴。';

// Services: [id, changes]. summary/body given as [en, zh]; body:'summary' = use the summary as the detail text.
const U = [
  // 01 — label table
  [149, { title_zh: '商标无效及撤销' }],
  // 02 — priority corrections (already correct: 126 U.S. clearance, 141 name & address changes)
  [142, { summary: ['Corporate reorganizations and asset transactions may involve transferring trademark rights. We review ownership, plan transfers, prepare supporting documents and coordinate recordal of assignments with local agents.',
                    '企业重组及资产交易可能涉及商标权转移。我们核查商标权属、制定转让方案、准备相关文件，并协调当地代理办理转让登记。'], body: 'summary' }],
  [153, { title: 'Domain Name Dispute Resolution', title_zh: '域名争议解决', body: 'summary' }],
  // 03 — new services (Madrid 154 already correct)
  [156, { summary: ['We monitor agreed e-commerce marketplaces, social media, app stores, search engines and websites for potentially infringing listings, imitation apps and impersonating accounts. We verify findings, preserve evidence, coordinate complaints and track outcomes. Coverage and frequency depend on agreed scope; enforcement outcomes cannot be guaranteed.',
                    '我们针对约定的电商平台、社交媒体、应用商店、搜索引擎及网站开展监测，发现潜在侵权商品、仿冒应用及账号，核查线索、留存证据、协调投诉并跟进结果。监测范围和频率以委托约定为准，不保证维权结果。'] }],
  [155, { slug: 'trademark-opposition-proceedings', oldSlugs: ['trademark-opposition-and-cancellation'],
          title: 'Trademark Opposition Proceedings', title_zh: '商标异议申请',
          summary: ['We assess potential grounds for challenging third-party trademark applications, gather evidence and coordinate opposition proceedings with local counsel. Available grounds and deadlines vary by jurisdiction.',
                    '我们评估针对第三方商标申请提出异议的理由，收集证据并协调当地律师办理异议程序。适用理由和期限因司法辖区而异。'], body: 'summary' }],
  // 04 / 05 — replacement summaries; body replaced only where the old (pre-revision) text remained.
  [127, { summary: ['We screen agreed marks and markets for obvious conflicts. This is not comprehensive clearance or legal advice. Confirm scope and fees.', '针对约定商标和市场初步排查明显冲突；不等同于全面检索或法律意见，范围和费用另行确认。'] }],
  [134, { summary: ['We coordinate national, regional and Madrid filings, prosecution and progress reporting.', '协调单一国家、区域及马德里申请、审查和进度反馈。'] }],
  [135, { title: 'Trademark Portfolio Management', title_zh: '商标资产管理', summary: ['We maintain portfolio records, monitor deadlines and coordinate reporting and updates.', '维护商标档案、监控期限并协调报告及更新。'], body: 'ifOld' }],
  [136, { summary: ['We assess objections, identify response options and coordinate responses with local counsel.', '分析审查意见，评估答复方案并协调当地律师答复。'], body: 'ifOld' }],
  [137, { summary: ['We assess refusal grounds, review or appeal options and applicable deadlines.', '评估驳回理由、复审或上诉方案及适用期限。'], body: 'ifOld' }],
  [138, { summary: ['We assess claims, gather evidence and coordinate defense with local counsel.', '评估对方主张、收集证据并协调当地律师答辩。'], body: 'ifOld' }],
  [144, { summary: ['We coordinate renewals, use declarations and other jurisdiction-specific maintenance requirements.', '协调续展、使用声明及各司法辖区的注册维护要求。'], body: 'ifOld' }],
  [145, { summary: ['We coordinate licensing agreement drafting, review and recordal where applicable.', '协调商标许可协议起草、审核及适用情况下的备案。'], body: 'ifOld' }],
  [146, { summary: ['We assess applicable customs recordal and border enforcement options with local professionals.', '与当地专业人士评估适用的海关备案及边境维权方案。'], body: 'ifOld' }],
  [147, { summary: ['We identify suspected infringement, investigate relevant parties and preserve evidence for further action.', '识别潜在侵权、调查相关主体并留存证据。'], body: 'ifOld' }],
  [148, { title: 'Trademark Litigation & Dispute Resolution', title_zh: '商标诉讼与争议解决', summary: ['We coordinate case strategy, evidence, local counsel and settlement negotiations. Qualified counsel handles court representation.', '协调案件策略、证据、当地律师及和解谈判，由具备资格的律师负责诉讼代理。'], body: 'ifOld' }],
  [150, { summary: ['We review portfolio ownership, registration status and potential risks, including pre-IPO trademark risk assessment.', '核查商标资产权属、注册状态及潜在风险，包括上市前商标风险评估。'], body: 'ifOld' }],
  [151, { summary: ['We identify portfolio gaps, ownership discrepancies and abnormal records, and coordinate corrective actions.', '排查商标资产缺漏、权属差异和异常记录，并协调纠正措施。'], body: 'ifOld' }],
  [152, { summary: ['We assist with copyright registration, rights documentation and infringement complaints, including software, games and creative works where applicable.', '协助办理版权登记、权属文件管理及侵权投诉，包括适用情况下的软件、游戏及创意作品。'] }],
];

const backup = JSON.parse(fs.readFileSync(path.join(ROOT, 'backend/data/content.default.before-2026-11-revision.json'), 'utf8'));
const oldBody = (id) => (backup.services.find((s) => s.id === id) || {}).body;

for (const [id, ch] of U) {
  const s = c.services.find((x) => x.id === id);
  if (!s) throw new Error('Service not found: ' + id);
  const before = s.slug;
  for (const k of ['slug', 'oldSlugs', 'title', 'title_zh']) if (ch[k] !== undefined) s[k] = ch[k];
  if (ch.summary) [s.summary, s.summary_zh] = ch.summary;
  const replaceBody = ch.body === 'summary' || (ch.body === 'ifOld' && (s.body === oldBody(id) || s.bodyFromFollowup));
  if (replaceBody) { s.body = p(s.summary); s.body_zh = p(s.summary_zh); if (ch.body === 'ifOld') s.bodyFromFollowup = true; }
  log.push(`${id} ${before}${s.slug !== before ? ' -> ' + s.slug : ''}: ${Object.keys(ch).join(', ')}${replaceBody ? ' (body replaced)' : ''}`);
}

// ---------------------------------------------------------------------------
// Additional detail (2 Dec 2026, at client request). NEW EDITORIAL COPY — not from the guide;
// based on the facts in the original pages, outdated claims removed. Needs management review.
// [id, summary?[en,zh], items[[en,zh]...], note?[en,zh]]
const H = ['What we help with', '服务内容'];
const DETAILS = [
  [132, ['We search official registers and, where useful, marketplace use in the jurisdictions you select, and assess conflicts and registrability before you file or launch. Search scope and fees are agreed in advance; results do not guarantee registration or safe use.',
         '我们在您选定的司法辖区检索官方商标数据库，并视需要调查市场使用情况，在申请或上市前评估冲突风险及可注册性。检索范围和费用事先约定，检索结果不保证注册成功或使用无风险。'],
    [['Identical and similar marks — visual, phonetic and conceptual — for the relevant goods and services', '相关商品或服务上的相同及近似商标（字形、读音及含义）'],
     ['Well-known marks that may conflict with your proposed mark', '可能与拟用商标冲突的驰名商标'],
     ['Distinctiveness concerns and local examination practice', '显著性问题及当地审查实践'],
     ['Searches coordinated with local counsel where local-language or common law searching is needed', '需要当地语言或普通法检索时，协调当地律师开展检索'],
     ['A report by jurisdiction with risk levels and practical next steps, such as filing, adjusting the mark or specification, or seeking consent', '按司法辖区出具报告，列明风险等级及应对建议，如提交申请、调整商标或商品服务、取得同意书等']]],
  [135, null,
    [['A consolidated record of your applications and registrations across jurisdictions', '建立覆盖各司法辖区申请及注册商标的统一档案'],
     ['Tracking renewal, use-declaration and other official deadlines, with reminders', '跟踪续展、使用声明等官方期限并及时提醒'],
     ['Periodic reports on status, ownership and upcoming actions', '定期提供商标状态、权属及待办事项报告'],
     ['Coordinating record updates with local agents after filings, changes or transactions', '在申请、变更或交易后协调当地代理更新记录']]],
  [136, null,
    [['Reviewing the examiner’s objections and the response deadline', '审阅审查意见及答复期限'],
     ['Assessing response options, such as arguments, amendments to goods and services, evidence of use or distinctiveness, or consent', '评估答复方案，包括陈述意见、修改商品服务、提交使用或显著性证据、取得同意书等'],
     ['Coordinating the response with local counsel and reporting the outcome', '协调当地律师提交答复并反馈结果']],
    ['The outcome depends on the examining authority.', '审查结果取决于主管机关。']],
  [137, null,
    [['Analyzing the refusal grounds, such as conflicts with earlier marks or lack of distinctiveness', '分析驳回理由，如与在先商标冲突或缺乏显著性'],
     ['Comparing review, appeal, re-filing and other options and their deadlines', '比较复审、上诉、重新申请等方案及期限'],
     ['Preparing arguments and evidence with local counsel', '与当地律师准备理由及证据'],
     ['Reporting the decision and recommending next steps', '反馈决定结果并提出后续建议']],
    ['Review and appeal procedures and deadlines vary by jurisdiction.', '复审及上诉程序和期限因司法辖区而异。']],
  [138, null,
    [['Reviewing the opposition or cancellation action and the response deadline', '审阅异议或撤销申请及答辩期限'],
     ['Assessing the other party’s grounds and your evidence of earlier rights or use', '评估对方理由及您的在先权利或使用证据'],
     ['Gathering evidence and coordinating the defense with local counsel', '收集证据并协调当地律师答辩'],
     ['Exploring settlement or coexistence where appropriate', '视情况探讨和解或共存方案']],
    ['Available procedures and deadlines vary by jurisdiction.', '适用程序和期限因司法辖区而异。']],
  [144, null,
    [['Monitoring renewal windows and grace periods', '监控续展期限及宽展期'],
     ['Coordinating renewals and declarations or evidence of use where required', '协调办理续展，并在需要时提交使用声明或使用证据'],
     ['Identifying record changes needed before renewal, such as owner name or address', '识别续展前需办理的变更，如权利人名义或地址'],
     ['Updating portfolio records once renewals are completed', '续展完成后更新商标档案']],
    ['Maintenance requirements and deadlines vary by jurisdiction.', '注册维护要求及期限因司法辖区而异。']],
  [145, null,
    [['Structuring the license: exclusive, sole or non-exclusive; territory, goods and services, and term', '设计许可方式：独占、排他或普通许可，以及地域、商品服务和期限'],
     ['Key terms such as fees, quality control, use obligations and maintenance of the registration', '许可费、质量控制、使用义务及注册维护等关键条款'],
     ['Coordinating drafting and review of the agreement with counsel', '协调律师起草及审核许可协议'],
     ['Recordal of the license with trademark offices where applicable', '适用情况下向商标主管机关办理许可备案']]],
  [146, null,
    [['Assessing whether customs recordal is available in your target markets', '评估目标市场是否可办理海关备案'],
     ['Coordinating recordal of your trademark rights with customs through local professionals', '通过当地专业人士协调办理商标权海关备案'],
     ['Preparing product identification guidance for customs officers', '准备供海关识别真伪产品的指引材料'],
     ['Coordinating responses to customs notices of suspected infringing shipments within the applicable deadlines', '在规定期限内协调回复海关关于疑似侵权货物的通知']],
    ['Border measures and procedures vary by jurisdiction.', '边境保护措施及程序因司法辖区而异。']],
  [147, null,
    [['Identifying suspected infringing products, services, sellers or websites', '识别疑似侵权商品、服务、卖家或网站'],
     ['Investigating the parties involved, their scale and sales channels through lawful means, with specialist investigators where appropriate', '通过合法方式调查相关主体、经营规模及销售渠道，必要时委托专业调查人员'],
     ['Preserving evidence such as test purchases, screenshots and records', '留存测试购买、截图及相关记录等证据'],
     ['Recommending next steps, such as warning letters, platform complaints, administrative action or litigation', '提出后续建议，如发送警告函、平台投诉、行政投诉或诉讼']]],
  [148, null,
    [['Assessing the infringement and available remedies with local counsel', '与当地律师评估侵权情况及可获得的救济'],
     ['Organizing evidence and coordinating case strategy across jurisdictions', '整理证据并协调跨司法辖区的案件策略'],
     ['Coordinating settlement negotiations where appropriate', '视情况协调和解谈判'],
     ['Keeping you informed of progress, key decisions and costs', '及时反馈案件进展、关键决定及费用']],
    ['Court representation is provided by qualified counsel in the relevant jurisdiction.', '诉讼代理由相关司法辖区具备执业资格的律师提供。']],
  [150, null,
    [['Verifying ownership, chain of title and registration status', '核查权属、权利链条及注册状态'],
     ['Reviewing the scope, validity and enforceability of the marks', '审查商标的保护范围、有效性及可执行性'],
     ['Identifying risks such as third-party conflicts, pending disputes, security interests or non-use', '识别第三方冲突、未决争议、担保权益或未使用等风险'],
     ['Assessing room to expand use and registration, including pre-IPO review', '评估扩大使用及注册的空间，包括上市前审查']]],
  [151, null,
    [['Reviewing the status of applications and registrations, especially where contact with an agent has been lost', '核查申请及注册状态，尤其是与代理失去联系的案件'],
     ['Identifying missed deadlines, ownership discrepancies and abnormal records', '排查错过的期限、权属差异及异常记录'],
     ['Coordinating corrective actions with local agents, including reinstatement where available', '协调当地代理采取纠正措施，包括在可行时恢复权利'],
     ['Moving matters to reliable local agents where appropriate', '视情况将案件转交可靠的当地代理']]],
  [142, null,
    [['Reviewing ownership across group companies and jurisdictions', '核查集团公司及各司法辖区的商标权属'],
     ['Planning assignments to consolidate marks under the appropriate entity', '规划转让方案，将商标归集至合适主体'],
     ['Preparing and reviewing assignment documents', '准备及审核转让文件'],
     ['Coordinating recordal with local agents and updating portfolio records', '协调当地代理办理转让登记并更新商标档案']],
    ['Changes to an existing owner’s name or address are handled under Trademark Owner Name & Address Changes.', '现有权利人名义或地址变更，请参见“商标权人名义及地址变更”服务。']],
  [153, null,
    [['Investigating the ownership and use of the domain name', '调查域名的注册人及使用情况'],
     ['Assessing options, such as negotiation, acquisition, a complaint under the applicable dispute policy (e.g., UDRP) or court action', '评估应对方案，如谈判、收购、依据适用争议政策（如UDRP）投诉或提起诉讼'],
     ['Coordinating complaints and negotiations with specialists', '协调专业人士办理投诉及谈判'],
     ['Seeking transfer or cancellation where appropriate', '视情况争取域名转移或注销']],
    ['Outcomes depend on the applicable rules and the decision-maker.', '处理结果取决于适用规则及裁决机构。']],
];
for (const [id, summary, items, note] of DETAILS) {
  const s = c.services.find((x) => x.id === id);
  if (summary) [s.summary, s.summary_zh] = summary;
  const build = (i) => p(i ? s.summary_zh : s.summary) + `<h3>${H[i]}</h3><ul>${items.map((it) => `<li>${it[i]}</li>`).join('')}</ul>` + (note ? p(note[i]) : '');
  s.body = build(0); s.body_zh = build(1);
  delete s.bodyFromFollowup;
  log.push(`${id} ${s.slug}: detail expanded`);
}

// Links that pointed at a renamed slug.
const renamed = Object.fromEntries(c.services.flatMap((s) => (s.oldSlugs || []).map((o) => ['/services/' + o, '/services/' + s.slug])));
for (const n of c.settings.clientNeeds || []) if (renamed[n.to]) n.to = renamed[n.to];

// Sanity: every slug unique, nothing lost.
const slugs = c.services.map((s) => s.slug);
if (new Set(slugs).size !== slugs.length) throw new Error('Duplicate slug');
for (const s of backup.services) if (!slugs.includes(s.slug)) throw new Error('Lost original slug ' + s.slug);

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(log.join('\n'));
