// Part C · Team directory — 13 Local Counsel & IP Partners (4 December 2026). Pages: /team and /zh/team.
// Run after apply-awards-2026-12-04.mjs. Idempotent: existing profiles (matched by slug) are updated, never duplicated.
//   node tools/i18n/apply-partners-2026-12-04.mjs
//
// Source: 中英对照 - Names and brief backgrounds of attorneys.docx (supplied by management). Biographies reproduce the
// supplied text. Country pin = partner coverage (not necessarily residence or bar admission).
// Portraits: the 13 supplied originals, cropped to 4:5, in upload/team/partners/<slug>.jpg. Leticia Salomoni's original
// was a grayscale circle: its transparent corners are filled with the photo's own grey background.
// The five AI-edited portraits must NOT be used unless the individuals confirm likeness and approve publication.
// Titles (role) are taken only from what each supplied biography states; confirm before release.
// Osmel Aroche must never be published (no card, no profile, no placeholder) — enforced below.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, 'backend/data/content.default.json');
const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const log = [];

// Supplied plain text → profile HTML. A line ending in ":" / "：" is a section heading. A section whose lines are all
// short (education, languages, memberships) becomes a list; a section with any long line stays as paragraphs (prose).
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function toHtml(text) {
  const lines = text.split('\n').map((l) => l.trim().replace(/^-\s*/, '')).filter(Boolean);
  const sections = [{ heading: null, lines: [] }];
  for (const l of lines) {
    if (/^[^.。:：]{1,40}[:：]$/.test(l)) sections.push({ heading: l, lines: [] });
    else sections[sections.length - 1].lines.push(l);
  }
  return sections.map(({ heading, lines: ls }) => {
    let out = heading ? `<p><strong>${esc(heading)}</strong></p>` : '';
    if (heading && ls.length && ls.every((l) => l.length <= 160)) out += '<ul>' + ls.map((l) => `<li>${esc(l)}</li>`).join('') + '</ul>';
    else out += ls.map((l) => `<p>${esc(l)}</p>`).join('');
    return out;
  }).join('');
}

const P = [
  {
    slug: 'leticia-salomoni', name: 'Leticia Salomoni', name_zh: '莱蒂西亚·萨洛莫尼',
    role: 'IP Attorney', role_zh: '知识产权律师',
    region: 'Paraguay', region_zh: '巴拉圭', coords: [-57.58, -25.26],
    bio: `Leticia was born in 1970 in Paraguay. She obtained the degree of Notary Public and Political Science in 2001, as well as her degree of Law at the University of the North. She began the practice as an investment expert in 1992 in ProParaguay (now Rediex). She joined an intellectual property law firm in 2000 and subsequently established the FERSA law firm with Sergio Fernández in May 2006. Leticia specializes in Intellectual Property Law. She speaks Spanish, English and French.`,
    bio_zh: `莱蒂西亚 (Leticia) 于1970年出生于巴拉圭。她于2001年获得公证师和政治学学位，以及北方大学法学学位。她于1992年开始在ProParaguay（现为Rediex）担任投资专家。2000年加入一家知识产权律师事务所，随后于2006年5月与塞尔吉奥·费尔南德斯（Sergio Fernández）共同创立了FERSA律师事务所。莱蒂西亚专注于知识产权法，她精通西班牙语、英语和法语。`,
  },
  {
    slug: 'edwin-molino', name: 'Edwin Molino', name_zh: '埃德温·莫利诺',
    role: 'Managing Partner', role_zh: '管理合伙人',
    region: 'Panama', region_zh: '巴拿马', coords: [-79.52, 8.98],
    bio: `Edwin Molino obtained his degree in Law and Political Science from the University of Panama in 1991; In 1995 he completed postgraduate studies as a specialist in Procedural Law and in 1997 received a Master's degree in Procedural Law, both from the University of Panama.
Edwin works as Managing Partner of Jimenez, Molino y Moreno law firm and with his extensive experience advises the clients in the management of the portfolio of intellectual property rights at the regional level. He leads the International and Litigation Department.
He was a professor of Procedural Law at the University of Panama for more than a decade.
Edwin is a member of the NATIONAL COLLEGE OF LAWYERS OF PANAMA, in which he served as Secretary of Continuing Education.
He was president of the PANAMANIAN ASSOCIATION OF INTELLECTUAL PROPERTY LAW (APADEPI).
He was Substitute Magistrate of the Third Superior Court of Justice.
He was an integral part of the Drafting Commission of the Industrial Property Law of Panama and its regulations, and participated as a speaker in seminars and academic programs for its dissemination.
Edwin, as president of APADEPI, advised the Panamanian government in the negotiation of the Free Trade Agreement with the United States of America and has served as an expert on Intellectual Property in International Courts.
Edwin also belongs to various International Associations in which he actively participates and in which he has served with great success, being president of the Anti-Piracy and Intellectual Property Practice Committees in Latin America of the American Intellectual Property Law Association (AIPLA); He was president of the Panamanian group of the International Association for the Protection of Intellectual Property (AIPPI) and Panamanian Delegate to the Inter-American Association of Intellectual Property (ASIPI).
He has been a member of the INTERNATIONAL TRADEMARK ASSOCIATION since 1993, and since then has been selected in various committees, and is currently a member of the prestigious Anti-Piracy Committee.
He is the author of various articles in the area of Intellectual Property and Procedural Law, and has been a speaker at various national and international conferences and congresses.
Edwin is considered one of the benchmarks for Intellectual Property in Panama, according to various international publications, such as WTR Global Leaders, Chambers, Managing IP, Legal 500, Leaders League, WTR 1000, among others, in which he has been for years, and continuously and constantly, among the highest positions at the level of Panamanian professionals in the area.`,
    bio_zh: `埃德温·莫利诺（Edwin Molino）于1991年获得巴拿马大学的法学和政治学学位；1995年，他完成了诉讼法领域的研究生课程，成为诉讼法专家，1997年获得巴拿马大学诉讼法硕士学位。
埃德温现任Jimenez, Molino y Moreno律师事务所的管理合伙人，凭借其丰富的经验，为客户在区域层面管理知识产权组合提供咨询。他主管国际和诉讼部门。
他曾在巴拿马大学担任诉讼法教授十余年。
埃德温是巴拿马国家律师协会的成员，曾担任该协会继续教育秘书。他还曾担任巴拿马知识产权法协会（APADEPI）的主席。
他曾任巴拿马第三高级法院的代理法官。他是巴拿马工业产权法及其相关法规的起草委员会成员，并作为演讲者参与了该法的研讨会和学术推广活动。
作为APADEPI主席，埃德温曾为巴拿马政府就与美国的自由贸易协定谈判提供咨询，并在国际法庭上担任知识产权专家。
埃德温还活跃于多个国际协会，并在其中取得了巨大的成就，曾任美国知识产权法协会（AIPLA）拉丁美洲反盗版和知识产权实践委员会主席；他还曾担任国际知识产权保护协会（AIPPI）巴拿马分会主席及美洲知识产权协会（ASIPI）巴拿马代表。
自1993年以来，他一直是国际商标协会（INTA）的成员，并被选入多个委员会，目前是该协会备受推崇的反盗版委员会的成员。
他撰写了多篇关于知识产权和诉讼法的文章，并多次在国内外会议和研讨会上发表演讲。
根据多家国际出版物的评估，如WTR Global Leaders、Chambers、Managing IP、Legal 500、Leaders League、WTR 1000等，埃德温多年一直是巴拿马知识产权领域的标杆人物，持续在巴拿马专业人士中位列前茅。`,
  },
  {
    slug: 'antonio-martinez-montesinos', name: 'Antonio Martínez Montesinos', name_zh: '安东尼奥·马丁内斯·蒙特西诺斯',
    role: 'IP Attorney', role_zh: '知识产权律师',
    region: 'Ecuador', region_zh: '厄瓜多尔', coords: [-78.47, -0.18],
    bio: `Dr. Antonio Martínez Montesinos bases his professional practice in the area of Intellectual Property, Competition Law and Corporate Law, advising some of the most important companies in the country in these areas, as well as several foreign companies.
Part of his professional practice is also directed to litigation in the areas indicated above. He has been a university professor of Intellectual Property.
In the corporate field, he collaborates with foreign and national companies, supporting them from their creation and in their development. His support to both national and foreign companies has helped them to develop their businesses in the country, safely and in compliance with the Law.
His practice has also extended to the branches of Insurance and Contractual Law.
Education:
University of Cuenca, Doctor of Jurisprudence.
University of Azuay, specialist in University Education.
Private Technical University of Loja, specialist in Business Law.
Private Technical University of Loja, Master's Degree in Business Law.
Languages:
Spanish
English`,
    bio_zh: `安东尼奥·马丁内斯·蒙特西诺斯博士（Dr. Antonio Martínez Montesinos）的职业生涯主要集中在知识产权、竞争法和公司法领域，为国内一些重要的公司以及多家外国公司提供咨询服务。
他的职业生涯还涉及上述领域的诉讼。他曾担任知识产权领域的大学教授。
在公司法领域，他与国内外公司合作，为企业从创立到发展提供支持。他为国内外公司提供支持，帮助他们在该国安全合规地发展业务。
他的执业范围还延伸至保险法和合同法领域。
教育背景：
昆卡大学，法学博士。
阿苏艾大学，大学教育专家。
洛哈私立技术大学，商法专家。
洛哈私立技术大学，商法硕士学位。
语言：
西班牙语
英语`,
  },
  {
    slug: 'andres-marquez-acosta', name: 'Andrés Márquez Acosta', name_zh: '安德烈斯·马克斯·阿科斯塔',
    role: 'IP Attorney', role_zh: '知识产权律师',
    region: 'Colombia', region_zh: '哥伦比亚', coords: [-74.07, 4.71],
    bio: `Experience:
Attorney with extensive experience in managing corporate intellectual property portfolios; valuations and transactions of intellectual property assets; professional with extensive skills in negotiations, agreements and litigation in various areas of intellectual property and market law.
Andrés is an expert in valuations and transactions of intellectual property assets, providing the clients with a strategic and insightful approach in the management of their intangible assets. His vast knowledge and experience allow for the maximization of the value of intellectual assets in commercial agreements and corporate transactions.
Education:
Specialization in Valuation of intellectual assets from the Universidad Externado de Colombia
Specialization in Industrial Property, Copyright and New Technologies from the Universidad Externado de Colombia
Lawyer from the Universidad Pontificia Bolivariana
Academic and Teaching Activities:
University professor at EAFIT, Universidad de Medellín, Universidad Autónoma, Inst. Universitaria Salazar y Herrera in the areas of Intellectual Property and markets
Lecturer on Intellectual Property and market law
Member of ASIPI, ACPI`,
    bio_zh: `工作经历：
安德烈斯（Andrés）是一名在管理企业知识产权组合方面具有丰富经验的律师，擅长知识产权资产的估值与交易。他在谈判、协议和各类知识产权及市场法领域的诉讼中具备广泛的专业技能。作为知识产权资产估值与交易方面的专家，他为客户在管理无形资产方面提供战略性和洞察力的建议。他的丰富知识和经验使他能够在商业协议和企业交易中最大化知识产权资产的价值。
教育背景：
哥伦比亚外部大学知识资产评估专业
哥伦比亚外部大学工业产权、版权和新技术专业
玻利瓦尔教皇大学律师
学术及教学活动：
在EAFIT大学、麦德林大学、自治大学和萨拉查·耶雷拉大学学院教授知识产权和市场法课程
知识产权和市场法讲师
ASIPI（美洲知识产权协会）和ACPI（哥伦比亚知识产权协会）成员`,
  },
  {
    slug: 'carlos-corrales', name: 'Carlos Corrales', name_zh: '卡洛斯·科拉莱斯',
    role: 'IP Attorney', role_zh: '知识产权律师',
    region: 'Costa Rica', region_zh: '哥斯达黎加', coords: [-84.09, 9.93],
    bio: `Expertise:
Carlos Corrales began working in Intellectual Property in Corrales & Associates since 1993 as a paralegal. In 1997 he obtained his law degree at the University of Costa Rica. In 1998 he earned his master’s degree, LL.M. Intellectual Property in the prestigious Franklin Pierce School of Law, University of New Hampshire, USA.
In 1999 he worked as advisor to the Ministry of Foreign Trade, working in the negotiations of the Free Trade Agreement with Chile, FTAA and bilateral investment treaties with Switzerland and South Korea. In 2000 he joined again Corrales & Associates and since then has been in private practice with emphasis on Intellectual Property and Corporate Law. In 2013 founded Core IP, Ltda, as a boutique IP firm, advising not only clients but local firms in IP as well.
He has also worked as a professor in the master’s program in Intellectual Property from UNED and other universities. Carlos is co-founder of the Association of Intellectual Property Professionals in Costa Rica APPICR, been its President between 2010-2012. He is currently active in APPICR and other associations such as INTA, ASIPI and APRAM.
Qualifications:
JD University of Costa Rica and Notary Public
LL.M. in Intellectual Property, Franklin Pierce School of Law, University of New Hampshire.
Languages:
Spanish, English, French and Italian`,
    bio_zh: `专业背景：
卡洛斯·科拉雷斯（Carlos Corrales）自1993年开始在Corrales & Associates从事知识产权工作，担任法律助理。1997年，他在哥斯达黎加大学获得法学学位。1998年，他在美国新罕布什尔大学富兰克林·皮尔斯法学院获得知识产权法硕士学位（LL.M.）。
1999年，他担任哥斯达黎加外贸部顾问，参与智利自由贸易协定、FTAA以及与瑞士和韩国的双边投资条约谈判。2000年，他重返Corrales & Associates，自此开始专注于知识产权和公司法的私人执业。2013年，他创立了Core IP, Ltda，一家专注于知识产权的精品律所，不仅为客户提供咨询，还为当地公司提供知识产权方面的建议。
他还曾在UNED等大学的知识产权硕士课程中担任教授。卡洛斯是哥斯达黎加知识产权专业人士协会（APPICR）的联合创始人，并于2010-2012年担任该协会的主席。他目前活跃于APPICR及其他组织，如INTA（国际商标协会）、ASIPI（美洲知识产权协会）和APRAM（知识产权律师协会）。
资质：
哥斯达黎加大学法学博士及公证师
美国新罕布什尔大学富兰克林·皮尔斯法学院知识产权法硕士（LL.M.）
语言：
西班牙语、英语、法语和意大利语`,
  },
  {
    slug: 'arturo-zacapa', name: 'Arturo Zacapa', name_zh: '阿图罗·萨卡帕',
    role: 'Managing Partner', role_zh: '管理合伙人',
    region: 'Honduras', region_zh: '洪都拉斯', coords: [-87.19, 14.07],
    bio: `Arturo is the Managing Partner of Dentons in Honduras. With over 17 years of experience in the legal industry, he is a key figure in the region for intellectual property legal services, a recognized corporate attorney in cross-border M&A transactions, and a strategist focused on advising multinationals in Honduras. Arturo has an outstanding network of contacts that extends both nationally and internationally.
Prior to the combination with Dentons, Arturo served as Co-Managing Partner and Head of the Intellectual Property practice at his family firm, Gustavo Zacapa y Asociados, where he and his team positioned the firm as a leader in the field.
Arturo is also an expert in foreign direct investment in Honduras. He currently represents more than 40 multinational companies from various industries and sectors as a Director in Honduras, providing comprehensive legal advice on all areas of their operations and on how to conduct their business in Honduras.
Dentons provides comprehensive assistance to its clients, going beyond legal matters to encompass a wide range of services such as public relations with the government and private companies, strategic consulting, employee relocation, payroll and tax management, financing, and practically everything they need to know about Honduras.
Education:
Universidad Tecnológica Centroamericana, 2011, Law Degree`,
    bio_zh: `阿图罗（Arturo）是Dentons律所在洪都拉斯的管理合伙人，拥有超过17年的法律行业经验。他是该地区知识产权法律服务的关键人物，也是跨境并购交易中备受认可的公司律师，专注于为跨国公司在洪都拉斯提供战略咨询。阿图罗拥有出色的国内外广泛人脉网络。
在与Dentons合并之前，阿图罗曾担任家族律所Gustavo Zacapa y Asociados的联合管理合伙人兼知识产权部门主管，他和团队将该事务所打造成了该领域的领导者。
阿图罗还是洪都拉斯外商直接投资的专家，目前代表来自多个行业和领域的40多家跨国公司，担任其在洪都拉斯的董事，为其业务运营的各个方面提供全面法律建议，并指导它们如何在洪都拉斯开展业务。
Dentons为客户提供全面的协助，涵盖的不仅仅是法律事务，还包括公共关系、战略咨询、员工迁移、薪资和税务管理、融资等几乎所有与洪都拉斯相关的服务。
教育背景：
2011年，中美洲理工大学法学学位`,
  },
  {
    slug: 'gabriela-bodden', name: 'Gabriela Bodden', name_zh: '加布里埃拉·博登',
    role: 'Joint Managing Partner', role_zh: '联合管理合伙人',
    region: 'Nicaragua', region_zh: '尼加拉瓜', coords: [-86.25, 12.13],
    bio: `Expertise:
Gabriela has 25 years of expertise in the intellectual property field. She is a recognized expert in international intellectual property law in the Caribbean and Latin America.
She is the Joint Managing Partner at Eproint.
Gabriela is consistently ranked as a top lawyer by Chambers and Partners, Legal 500, WTR 1000 and MIP Stars, amongst others: “Bodden has a particularly strong track record in clearance searches and trade mark prosecution, as well as advising on IP matters related to medical cannabis´´ (Legal500) ´´; “Department co-head Gabriela Bodden is highly experienced assisting local and international clients with a range of IP matters. Clients enthuse: “She is incredibly hard-working and really understands and adapts to the needs of the client. She also has in-depth knowledge of other jurisdictions.” Another source observes that “she is clear in her evaluations and very effective.” (Chambers and Partners); “Bodden brings incredible international expertise to the practice and is brilliant at getting things done in the Caribbean and other locales. ´´ (WTR 1000).
Gabriela’s expertise focuses exclusively on the highly specialized area of intellectual property law, cannabis law, trademark law, patent matters amongst other areas. She counsels clients in the selection and registration process of IP rights and their enforcement (on piracy and anti-counterfeiting strategies, handling complex opposition actions, lawsuits in various countries), securing their success by providing easy to understand legal guidance so that they can focus their full potential, adding a significant competitive advantage to clients’ portfolios.
Her passion for research has motivated her to have authored numerous articles on intellectual property law that have been published in the international guild.
She is currently the appointed President of the AIPPI CA-Caribbean Regional Group.
Qualifications:
LLM in Intellectual Property Law
Candidate for a Master’s Degree in Intellectual Property and Tech Law by the International University of Valencia, Spain.
Candidate to a Diploma in Medical Legal Cannabis, Phytosanitary and Business Aspects of Cannabis by the University of El Rosario, Colombia.
Course on Patents and Utility Models of the Patent and Trademark Office and the Patents Center of the University of Barcelona, Barcelona, Spain.
Bachelors of Law with an emphasis in Business Management (ULACIT)
Licentiate degree in Law (ULACIT)
Attorney at Law / Notary Public
Languages:
English / Spanish (full proficiency)`,
    bio_zh: `专业背景：
加布里埃拉（Gabriela）在知识产权领域拥有25年的经验，是加勒比地区和拉丁美洲国际知识产权法的公认专家。她是Eproint的联合管理合伙人。
加布里埃拉在多个知名法律排名中常年位列顶尖律师，如Chambers and Partners、Legal 500、WTR 1000和MIP Stars等。Legal500称她“在清算检索和商标诉讼方面有着特别强的业绩，并在与医用大麻相关的知识产权事务上提供咨询”；Chambers and Partners表示：“部门联合主管加布里埃拉·博登（Gabriela Bodden）在协助本地和国际客户处理各种知识产权事务方面经验丰富。客户称赞道：‘她非常勤奋，真正了解并适应客户的需求，同时对其他司法管辖区也有深入了解。’还有客户指出，‘她在评估中非常清晰且能给出非常有效的解决途径。’”；WTR 1000则称赞她“为该业务带来了令人难以置信的国际专业知识，并且在加勒比地区及其他地区出色地完成任务”。
加布里埃拉的专长集中在高度专业化的知识产权法领域，包括大麻法、商标法、专利事务等。她为客户提供有关知识产权权利选择和注册过程的咨询，并在执行这些权利时（如打击盗版和反假冒策略、处理复杂的异议案件、跨国诉讼）为客户提供简单易懂的法律指导，帮助客户全力发挥潜力，为客户的知识产权组合增添显著的竞争优势。
她对研究的热情促使她撰写了许多关于知识产权法的文章，并在国际协会中发表。她目前是国际知识产权保护协会（AIPPI）中美洲-加勒比地区小组的现任主席。
资质：
知识产权法法学硕士
西班牙瓦伦西亚国际大学知识产权与科技法硕士学位候选人。
哥伦比亚埃尔罗萨里奥大学医用大麻、大麻植物检疫和商业方面文凭候选人。
西班牙巴塞罗那专利商标局和巴塞罗那大学专利中心的专利和实用新型课程。
法学学士（主修商业管理） (ULACIT)
法学学士学位（ULACIT）
律师 / 公证员
语言：
英语 / 西班牙语 (熟练掌握)`,
  },
  {
    slug: 'edy-portal', name: 'Edy Portal', name_zh: '艾迪 波多',
    role: 'Partner', role_zh: '合伙人',
    region: 'El Salvador', region_zh: '萨尔瓦多', coords: [-89.19, 13.69],
    bio: `Expertise:
Practice Head Edy Guadalupe Portal is a partner at Eproint and has more than 25 years of experience in Intellectual Property. Since 1995, she has been recognized as the Salvadoran voice of Intellectual Property protection for always informing the IP community about changes to IP law and international treaties.
During her career, Mrs. Portal has helped numerous international law firms and in-house counsel with all facets of their IP matters in El Salvador and Central America. Her extensive practice includes work in trademarks, patents, industrial designs, utility models, copyrights, unfair competition, foreign investment, regulatory law/health registrations, licensing, franchising, appellations of origin, geographical indications, IP litigation, fashion law, new technologies, data privacy, cybersecurity, domain names, entertainment law, advertisement law, trade secrets, valuation of intangibles, and IP due diligence. She is also recognized for the great anti-piracy and anti-counterfeiting results she has delivered for her clients. She also helps coordinate Latin America Intellectual Property Protection for the firm.
Edy is a member of the most important worldwide intellectual property associations and organizations. She collaborates as a faculty member of INTA´s course on International Trademark Law and Practice during that group’s annual meeting. She additionally is a Founding Board Member and past President of the Salvadoran Association of Intellectual Property (ASPI), serves on the Technical Committee of Trademark Attorneys at the Salvadoran Trademark and Patent Office, and represents Eproint on the IP Committee of the American Chamber of Commerce (AMCHAM). She has been the Salvadoran National Delegate for the Inter-American Association of Intellectual Property (ASIPI) for several terms and was elected the first President of the AIPPI regional group for Central America and the Caribbean.
Edy is consistently recognized in prestigious legal directories and publications such as Chambers and Partners Global and Latin America, which has ranked her in its Band 1 since 2011. She also appears in Legal 500, IP Stars, Who´s Who Legal, and WTR 1000.
According to Chambers, Edy is considered “a renowned lawyer in the IP field” by market sources, who describe her as “highly responsive and reliable with very clear expertise in IP cases.” They add: She does whatever is necessary for her clients.
Qualifications:
University of California, Berkeley- School of Law, Master of Laws (LL.M), with a specialization in Intellectual Property and Technology plus Business Law.
Franklin Pierce Center for Intellectual Property, University of New Hampshire, Intellectual Property Summer Institute (IPSI).
Yale University, Managing Program for Lawyers (MPL), New Haven, Connecticut.
International Arbitration Course organized by ASIPI, WIPO, and Bogotá Chamber of Commerce. Cartagena, Colombia.
Florida International University, X Course in International Commerce Negotiation. IP Rights: From Negotiation to Implementation. Miami, Florida.
Universidad Dr. José Matías Delgado, J.D. Law, El Salvador.
Languages:
Spanish, English, and knowledge of French`,
    bio_zh: `专业知识：
Eproint的合伙人Edy Portal是知识产权领域的负责人，拥有超过25年的知识产权经验。自1995年以来，她因不断向知识产权社区传达关于知识产权法和国际条约变化的信息而被公认为萨尔瓦多知识产权保护的代言人。
在其职业生涯中，Portal女士曾帮助众多国际律师事务所和内部法律顾问处理萨尔瓦多和中美洲知识产权事务的各个方面。她的广泛的工作经历包括商标、专利、工业设计、实用新型、版权、不正当竞争、外国投资、监管法/健康登记、许可、特许经营、原产地名称、地理标志、知识产权诉讼、时尚法、新技术、数据隐私、网络安全、域名、娱乐法、广告法、商业秘密、无形资产估值和知识产权尽职调查。她还因其为客户提供的出色反盗版和反假冒成果而受到认可。她还帮助公司协调拉丁美洲知识产权保护。
Edy是全球最重要的知识产权协会和组织的成员。她在该组织的年度会议上担任INTA国际商标法和实践课程的教员。她还是萨尔瓦多知识产权协会(ASPI)的创始董事会成员和前任主席，在萨尔瓦多商标和专利局的商标律师技术委员会任职，并代表Eproint参加美国商会(AMCHAM)的知识产权委员会。她曾多次担任美洲知识产权协会(ASIPI)的萨尔瓦多国家代表，并当选为AIPPI中美洲和加勒比地区区域小组的首任主席。
Edy在多个知名法律目录和出版物中获得持续认可，如《钱伯斯全球》和《钱伯斯拉丁美洲》，自2011年以来她一直位列其Band 1。此外，她还出现在《Legal 500》、《IP Stars》、《Who's Who Legal》和《WTR 1000》名单中。根据《钱伯斯》的报道，市场消息来源认为Edy是“知识产权领域的知名律师”，并形容她“反应迅速且可靠，对知识产权案件有非常明确的专长”。他们补充道：“她会为客户尽一切努力。”
资质：
加州大学伯克利分校法学院，法学硕士(LL.M)，主修知识产权和技术以及商法。
新罕布什尔大学富兰克林皮尔斯知识产权中心、知识产权暑期学院（IPSI）。
耶鲁大学，律师管理课程(MPL)，康涅狄格州纽黑文。
由ASIPI、WIPO和波哥大商会组织的国际仲裁课程，哥伦比亚卡塔赫纳。
佛罗里达国际大学，国际商务谈判第十课程。知识产权：从谈判到实施。佛罗里达州迈阿密。
萨尔瓦多José Matías Delgado大学，法学博士（J.D.）。
语言：
西班牙语、英语和法语`,
  },
  {
    slug: 'juan-sebastian-soto', name: 'Juan Sebastián Soto L.', name_zh: '胡安·塞巴斯蒂安·索托 L.',
    role: 'Founding Partner', role_zh: '创始合伙人',
    region: 'Guatemala', region_zh: '危地马拉', coords: [-90.51, 14.63],
    bio: `Juan Sebastián Soto is a founding partner of A.D. Sosa & Soto.  Since the Firm’s inception, Mr. Soto has been responsible for building and strengthening its international strategic alliances.
Mr. Soto heads the Intellectual Property department and has vast experience in international business transactions, particularly international joint ventures, distributions, purchases, and franchise agreements.   Mr. Soto’s shrewd competence in the international field has placed him in the best position to render expert counsel for negotiating complex transnational contracts.  He has also been responsible for setting-up international teams to provide one-stop solutions for clients needing regional advice. As an experienced trained mediator, Mr. Soto has participated in significant mediation and negotiation proceedings, achieving successful outcomes for clients, thereby avoiding litigation.
Mr. Soto’s Intellectual Property team has created legal structures for local and foreign companies to protect trade secrets, trademarks, patents, industrial designs, copyrights, and other intangible assets. Mr. Soto’s accumulated experience and depth of substantive knowledge is paired with his procedural expertise.  Mr. Soto works closely with the firm’s litigation team to enforce intellectual property rights, obtain judicial actions to seize illegal products, and raid illegal sites.  He has also structured legal teams with attorneys in other practice areas, like taxation; where legal teams have been essential to validate the value of intangible assets for the proper calculation of royalties and the execution of use license agreements.
After years of attending international conventions and fostering international relationships, Mr. Soto has cultivated a powerful network of intellectual property experts to manage and protect intangible asset portfolios throughout the Central and South American region, Mexico, the Caribbean, and the United States.  Mr. Soto is also well-versed in the field of technology, which further bolsters his expertise in intellectual property.
Mr. Soto is acting President of the Guatemalan Chapter of the ICC’s Commission on Intellectual Property and IP Ambassador for Guatemala.  He has participated in worldwide discussions on overall strategies and methods to procure the most effective protection of intangible assets for companies doing business all over the world.
For the past eight years, Mr. Soto has served as President of the Risks Committee of Grupo Educativo del Valle, an educational institution that oversees the general strategy of two of the country’s most important educational institutions.  His experience as President has augmented Mr. Soto’s ability to provide compliance solutions for his clients and protect them from financial, legal, and taxation risks, in collaboration with other team members.
Expertise:
Intellectual Property law
International business and corporate transactions
Negotiation and Mediation Proceedings
Franchise and distribution agreements
Technology and e-commerce
Education:
Attorney and Notary Public, magna cum laude, Universidad Francisco Marroquin, Guatemala (2000)
LL.M., International Law, Georgetown University Law Center, Washington DC (2002)`,
    bio_zh: `Juan Sebastián Soto是 AD Sosa & Soto的创始合伙人。自公司成立以来，索托先生一直负责建立和加强其国际战略联盟。
索托先生是知识产权部门的负责人，在国际商业交易方面拥有丰富的经验，尤其是国际合资、分销、采购和特许经营协议。索托先生在国际领域的精明能力使他能够为复杂的跨国合同谈判提供专业建议。他还负责组建国际团队，为需要区域建议的客户提供一站式解决方案。作为一名经验丰富的训练有素的调解员，索托先生参与了重要的调解和谈判程序，为客户取得了成功的结果，从而避免了诉讼。
索托先生的知识产权团队为本地和外国公司创建了法律结构，以保护商业机密、商标、专利、工业设计、版权和其他无形资产。索托先生积累的经验和深厚的实质性知识与其程序专业知识相得益彰。索托先生与公司的诉讼团队密切合作，以执行知识产权、采取司法行动没收非法产品并突击搜查非法场所。他还与其他执业领域（如税务）的律师组建了法律团队；在这些领域，法律团队对于验证无形资产的价值、正确计算版税和执行使用许可协议至关重要。
多年来，索托先生参加国际会议并建立国际关系，建立了强大的知识产权专家网络，管理和保护中美洲和南美洲地区、墨西哥、加勒比地区和美国的无形资产组合。索托先生还精通技术领域，这进一步增强了他在知识产权方面的专业知识。
索托先生是国际商会知识产权委员会危地马拉分会代理主席兼危地马拉知识产权大使。他曾参与全球讨论，探讨如何为在世界各地开展业务的公司提供最有效的无形资产保护的总体战略和方法。
过去八年来，索托先生一直担任Grupo Educativo del Valle风险委员会主席，该机构负责监督该国两所最重要教育机构的总体战略。担任主席的经验增强了索托先生与其他团队成员合作为客户提供合规解决方案并保护他们免受财务、法律和税收风险的能力。
专业知识：
知识产权法
国际商业和公司交易
谈判和调解程序
特许经营和分销协议
科技与电子商务
教育背景：
危地马拉弗朗西斯科·马罗昆大学，律师和公证人（2000年）
法学硕士，国际法，乔治城大学法学院，华盛顿特区 (2002)`,
  },
  {
    slug: 'enrique-cheang', name: 'Enrique Cheang', name_zh: '张恩里克',
    role: 'Lawyer & Industrial Property Agent', role_zh: '律师、工业产权代理人',
    region: 'Venezuela', region_zh: '委内瑞拉', coords: [-66.90, 10.48],
    bio: `Education:
Lawyer. Universidad Santa María, Caracas, Venezuela (1992)
Postgraduate in Management and Organizational Development – Universidad Central de Venezuela (1993)
Industrial Property Agent (1993)
Arbitrator for Conflict Resolution, by the Supreme Court of Justice of the State of Florida, United States of America (2001)
Specialist in Intellectual Property. Universidad Metropolitana, Caracas, Venezuela (2003)
Specialist in Criminal Law. Universidad Santa María, Caracas, Venezuela (2007)
Practice Areas:
Trademarks, Patents, Litigation, Arbitration, Anti-Piracy, Domain Names, Regulatory Law.
Teaching Work:
Guest Ad-honorem Professor of the Intellectual Property Postgraduate Program, Universidad de Los Andes, Venezuela.
Languages:
Spanish/English
Memberships:
Ilustre Colegio de Abogados de Caracas
Venezuelan College of Industrial Property Agents
Arbitrator for Conflict Resolution designated by the Inter-American Association of Intellectual Property (ASIPI).
International Trademark Association (INTA)
Inter-American Association of Intellectual Property (ASIPI)
Licensing Executives Society (LES)
Colombian Association of Intellectual Property (ACPI).`,
    bio_zh: `教育背景：
-律师。委内瑞拉加拉加斯圣玛丽亚大学（1992年）
-委内瑞拉中央大学管理与组织发展研究生（1993年）
-工业产权代理人（1993）
-美利坚合众国佛罗里达州最高法院冲突解决仲裁员（2001年）
-知识产权专家。委内瑞拉加拉加斯大都会大学（2003年）
-刑法专家。委内瑞拉加拉加斯圣玛丽亚大学（2007年）
执业领域：
商标、专利、诉讼、仲裁、反盗版、域名、监管法律。
教学工作：
委内瑞拉安第斯大学知识产权研究生项目客座荣誉教授。
语言：
西班牙语/英语
会员资格：
加拉加斯律师协会
委内瑞拉工业产权经纪人学院
美洲知识产权协会（ASIPI）指定的冲突解决仲裁员。
国际商标协会（INTA）
美洲知识产权协会（ASIPI）
许可贸易工作者协会 (LES)
哥伦比亚知识产权协会（ACPI）。`,
  },
  {
    slug: 'gonzalo-fernandez-secco', name: 'Gonzalo Fernández Secco', name_zh: '贡萨洛·费尔南德斯·赛科',
    role: 'Founding Partner', role_zh: '创始合伙人',
    region: 'Uruguay', region_zh: '乌拉圭', coords: [-56.16, -34.90],
    bio: `Gonzalo Fernández Secco is the founding partner of Fernández Secco & Asociados and currently works in the Intellectual Property Department.
He is an Industrial Property Agent, Public Accountant and Bachelor in Administration from the School of Economics and Administration of the University of the Oriental Republic of Uruguay (Retired 07/06/2017).
In his teaching career he was assistant professor of Accounting II and Technical and Tax Legislation at the School of Economics and Administration of the Universidad de la República Oriental del Uruguay.
He is a member of the American Intellectual Property Law Association (AIPLA), the European Communities Trade Mark Association (ECTA), the International Trademark Association (INTA), the Interamerican Association of Industrial Property (ASIPI), the Brazilian Association of Intellectual Property (ABPI), the Association Internationale pour la Protection de la Propriéte Intellectuelle (AIPPI), MARQUES and the Fédération Internationale Des Conseils en Propriété Intellectuelle (FICPI). He is also a member of the Uruguayan Association of Industrial Property Agents (AUDAPI), China Trademark Association (CTA) and observer at the Asian Patent Attorneys Association (APAA) (The American Intellectual Property Law Association).
Languages:
Spanish, English, Portuguese.`,
    // The supplied Chinese text starts mid-sentence ("Asociados的创始合伙人…"); the opening words are restored from the
    // English sentence so the paragraph reads correctly.
    bio_zh: `贡萨洛·费尔南德斯·赛科（Gonzalo Fernández Secco）是Fernández Secco & Asociados的创始合伙人，目前在知识产权部门工作。
他是一名工业产权代理人、公共会计师，拥有乌拉圭东岸共和国大学经济与管理学院的管理学学士学位（2017年7月6日退休）。
在他的教学生涯中，他曾担任乌拉圭东方共和国大学经济与管理学院会计II和技术与税收立法的助理教授。
他是美国知识产权法协会(AIPLA)、欧洲共同体商标协会(ECTA)、国际商标协会(INTA)、美洲工业产权协会(ASIPI)、巴西知识产权协会(ABPI)、国际保护知识产权协会Intellectuelle (AIPPI)、MARQUES和Fédération Internationale Des Conseils en所有权Intellectuelle （FICPI）会员。他还是乌拉圭工业产权代理人协会（AUDAPI）、中华商标协会（CTA）会员以及亚洲专利代理人协会（APAA）（美国知识产权法协会）观察员。
语言：
西班牙语、英语、葡萄牙语。`,
  },
  {
    slug: 'rodrigo-sammut', name: 'Rodrigo Sammut', name_zh: '罗德里格·萨穆特',
    role: 'Patent & Trademark Attorney', role_zh: '专利商标律师',
    region: 'Chile', region_zh: '智利', coords: [-70.67, -33.45],
    bio: `Professional Experience:
Experience in international markets
Experience in domain names procedures (UDRP) both in terms of drafting and monitoring complaints and responses to complaints, as in the analysis and resolution of such proceedings.
Attend International conferences on a regular basis.
Lecturer at UNIACC (Art and Communication University in Santiago, Chile)
Education:
Registered Patent and Trademark Attorney, Spain (2011)
International MBA, IEDE Business School, Madrid and Santiago de Chile (2008)
Recognition Bachelor of Laws in Spain , Universidad de Sevilla (2010)
Master in Laws, Industrial Property, Université Paris Panthéon-Assas (2005)
Law and Political Science Degree in France, Université de Nantes (2004)
Student Exchange for 1 year, University of Montréal, Canada (2003)
Practice Areas:
Domain name
Trademark
Patent
International department
Languages:
Spanish, French, English, German and Chinese (beginner level)`,
    bio_zh: `专业经验：
国际市场经验
拥有域名程序（UDRP）方面的经验，包括起草和监控投诉及对投诉的回应，以及对此类程序的分析和解决。
定期参加国际会议。
UNIACC（智利圣地亚哥艺术与传播大学）讲师
教育背景：
西班牙注册专利商标律师（2011年）
马德里和智利圣地亚哥IEDE商学院国际MBA（2008年）
西班牙塞维利亚大学法学学士学位(2010)
巴黎先贤祠-阿萨斯大学工业产权法学硕士（2005年）
法国南特大学法学与政治学学位（2004年）
加拿大蒙特利尔大学学生交流1年（2003年）
执业领域：
域名
商标
专利
国际部
语言：
西班牙语、法语、英语、德语和中文（初级）`,
  },
  {
    slug: 'joaquin-fernando-escobar-cabezas', name: 'Joaquín Fernando Escobar Cabezas', name_zh: '华金·费尔南多·埃斯科瓦尔·卡贝萨斯',
    role: 'Founding Partner', role_zh: '创始合伙人',
    region: 'Bolivia', region_zh: '玻利维亚', coords: [-68.15, -16.50],
    bio: `Born in La Paz, Bolivia, on June 9, 1989.
Education:
Degree in legal sciences of the University of Bolivia Aquino, with a major in Corporate Law and Intellectual Property.
Practice Areas:
Business Law, Corporate Law, Civil Law, Customs Law, Commercial Law and Banking.
Joaquin Fernando Escobar Cabezas is partner founder of Escobar & Escobar. He is a lawyer specialized in corporate law and intellectual property more specifically in the Area of litigation.
Memberships:
Is currently a member of the International Trademark Association – INTA, Asociación Interamericana de la Propiedad Intelectual – ASIPI, American Intellectual Property Law Association, The German Association for the Protection of Intellectual Property, Business Development Academy, World Law Alliance, Global IP Attorneys, Martindale-Hubbell, China Intellectual Property – China IP and REGULAFFAIRS.
Languages:
Spanish, English, Italian.`,
    bio_zh: `1989年6月9日出生于玻利维亚拉巴斯。
教育背景：
玻利维亚阿基诺大学法学学位，主修公司法和知识产权。
执业领域：
商业法、公司法、民法、海关法、商法和银行法。
Joaquin Fernando Escobar Cabezas是 Escobar & Escobar的合伙人创始人。作为一名律师，他专攻公司法和知识产权，尤其擅长诉讼领域。
会员资格：
Joaquin目前是以下组织的成员：国际商标协会（INTA）、美洲知识产权协会（ASIPI）、美国知识产权法律协会、德国知识产权保护协会、商业发展学院、世界法律联盟、全球知识产权律师协会、Martindale-Hubbell、中国知识产权协会（China IP）和REGULAFFAIRS。
语言：
西班牙语、英语、意大利语。`,
  },
];

// Osmel Aroche: never published — drop any entry in both languages.
const before = c.team.length;
c.team = c.team.filter((m) => !/aroche/i.test(`${m.slug} ${m.name}`));
if (c.team.length !== before) log.push('Osmel Aroche: existing entry removed');

// New partners are listed after the existing approved partners, in the order supplied.
const partnerSorts = c.team.filter((m) => m.group === 'partner' && !P.some((p) => p.slug === m.slug)).map((m) => m.sort ?? 0);
let sort = Math.max(0, ...partnerSorts) + 1;
let nextId = Math.max(...c.team.map((m) => m.id)) + 1;

for (const p of P) {
  let m = c.team.find((x) => x.slug === p.slug);
  const isNew = !m;
  if (isNew) { m = { id: nextId++ }; c.team.push(m); }
  Object.assign(m, {
    slug: p.slug, name: p.name, name_zh: p.name_zh, role: p.role, role_zh: p.role_zh,
    region: p.region, region_zh: p.region_zh, mapLabel: p.region, mapLabel_zh: p.region_zh, coords: p.coords,
    bio: toHtml(p.bio), bio_zh: toHtml(p.bio_zh),
    group: 'partner', featured: false, draft: false, sort: sort++,
  });
  // Supplied ORIGINAL portraits (from the management Word file), cropped to the 4:5 card frame. The AI-edited
  // alternatives are not used. No file yet → initials placeholder.
  const photo = `uploads/team/partners/${p.slug}.jpg`;
  m.image = fs.existsSync(path.join(ROOT, 'upload/team/partners', `${p.slug}.jpg`)) ? photo : '';
  log.push(`${isNew ? 'added' : 'updated'} ${p.slug} (${p.region}, id ${m.id}, sort ${m.sort})`);
}

// Guards: no duplicates; Zhou Yaling / Xinyu Zhang stay in TMSG Team; US pins kept.
const slugs = c.team.map((m) => m.slug);
const dup = slugs.filter((s, i) => slugs.indexOf(s) !== i);
if (dup.length) throw new Error('Duplicate profiles: ' + dup.join(', '));
for (const s of ['zhou-yaling', 'xinyu-zhang']) if (c.team.find((m) => m.slug === s)?.group !== 'team') throw new Error(s + ' must be in TMSG Team');
for (const s of ['zhou-yaling', 'susie-huang']) if (c.team.find((m) => m.slug === s)?.region !== 'United States') throw new Error(s + ' must keep the US pin');

fs.writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
console.log(log.join('\n'));
